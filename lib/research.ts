/**
 * Zaara Deep Research — Step 2 (OpenJarvis DeepResearchAgent pattern,
 * re-implemented in TypeScript on Groq).
 *
 * Multi-hop research, max 8 hops, low temperature (0.3 — the route
 * supplies a low-temp model call): search → read real results → judge
 * whether enough is known → search again with a follow-up query →
 * final answer WITH citations. Every citation is a real URL returned
 * by the search tool; when nothing is found, the answer says so
 * honestly instead of inventing a source.
 *
 * Full Advanced build — the search chain now lives in lib/search.ts:
 * Tavily/Serper (optional keys) → DuckDuckGo Instant Answer →
 * DuckDuckGo Lite HTML → Wikipedia OpenSearch with clean keywords.
 * The old single-fallback chain failed live on 2026-12-10 (monsoon
 * question, no citations); see searchWithSources below.
 *
 * No shell, no file writes, no payments. This file has no "@/..."
 * imports, so it can be type-checked and smoke-tested on its own.
 */

import { webSearch } from "./tools";
import type { WebSearchResult } from "./tools";
import { searchWithRealSources, searchStatus, extractKeywords } from "./search";
import { formatPaperCitation, isScientificResearchAsk, papersToNotes, searchPapers } from "./papers";
import type { Paper } from "./papers";
import {
  detectMedicalIntent,
  formatMedicalCitation,
  isMedicalResearchAsk,
  medicalSourcesToNotes,
  polishMedicalReply,
  searchPubMed,
} from "./medical";
import type { MedicalSource } from "./medical";
import type { DetectedLanguage, ModelCallResult, ModelMessage } from "./orchestrator";

export interface ResearchSource {
  /** Short title / snippet text, from the search result itself. */
  title: string;
  /** Real URL returned by the search tool — never invented. */
  url: string;
  snippet: string;
  /** Scientific paper fields (arXiv / Semantic Scholar) — from the API response only. */
  authors?: string[];
  year?: number | null;
  venue?: string;
  /** PubMed journal + PMID (Medical Mode) — from the NCBI response only. */
  journal?: string;
  pmid?: string;
}

/** PubMed article → research source, real fields only. */
export function medicalSourceToResearchSource(source: MedicalSource): ResearchSource {
  return {
    title: source.title.slice(0, 260),
    url: source.url,
    snippet: source.abstract.slice(0, 300),
    authors: source.authors,
    year: source.year,
    venue: source.venue,
    journal: source.journal,
    pmid: source.pmid,
  };
}

/** Paper → research source, real fields only. */
export function paperToSource(paper: Paper): ResearchSource {
  return {
    title: paper.title.slice(0, 220),
    url: paper.url,
    snippet: paper.summary.slice(0, 300),
    authors: paper.authors,
    year: paper.year,
    venue: paper.venue,
  };
}

export interface ResearchResult {
  ok: boolean;
  reply?: string;
  /** Numbered sources, in the order they should be cited [1], [2], ... */
  sources: ResearchSource[];
  /** Search hops actually used (1–8). */
  hops: number;
  /** Queries actually searched, in order. */
  queries: string[];
  detail?: string;
}

export const RESEARCH_MAX_HOPS = 8;

/* ------------------------------------------------------------------ */
/* Routing — is this a research question?                              */
/* ------------------------------------------------------------------ */

/**
 * Explicit research / current-facts signals ONLY. Advice, planning,
 * personal and how-to-build questions must NEVER trigger research —
 * she answers those directly from knowledge (live failure 2026-12-12:
 * SANNI's 257-char Hinglish planning question matched the old
 * "long + kaise" rule, Wikipedia keyword-matched "smartphone", and he
 * got an irrelevant source list instead of a step-by-step plan).
 * Weak signals removed for the same reason: "jaankari", "ke baare me",
 * "tell me about", "compare", "step by step", "in detail", "kaise
 * hota hai", "kab aata hai" — all answerable directly. When in doubt,
 * answer directly first.
 */
const RESEARCH_SIGNALS = [
  "research",
  "khoj karke",
  "search karke",
  "search karo",
  "shodh",
  "pata karo",
  "pata lagao",
  "latest news",
  "latest",
  "aaj ki khabar",
  "aaj ki khabrein",
  "aaj ka score",
  "current affairs",
  "what is the latest",
  "sach kya hai",
  "news batao",
  "khabar batao",
  "price kya hai",
  "daam kya hai",
  "rate kya hai",
];

/**
 * Personal / advice / planning markers: even a long question with
 * these is a direct-answer question, unless the user ALSO explicitly
 * asked for research/latest/current facts above.
 */
const ADVICE_SIGNALS = [
  "mere paas",
  "mujhe",
  "main kaise",
  "kaise kar sakta",
  "kaise kar sakti",
  "kaise banau",
  "kaise banaun",
  "banani hai",
  "banana hai",
  "plan do",
  "plan banao",
  "step-by-step",
  "step by step",
  "bina paise",
  "bina ek rupaya",
  "free me",
  "free mein",
  "salah do",
  "advice",
  "practical plan",
];

/**
 * True ONLY for explicit research requests or clear current-facts
 * needs. Everything else — advice, planning, personal, how-to-build,
 * long "kaise/why/how" questions — is answered directly.
 */
export function needsDeepResearch(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  // A genuine scientific research ask (papers / latest research on
  // a science topic) is deep research by definition — phrase-bound
  // detection in lib/papers.ts, ordinary talk never matches.
  if (isScientificResearchAsk(text)) return true;
  // Medical research ask (Medical Mode 2026-12-12): PubMed-backed
  // deep research. A plain symptom/report/medicine question is
  // NOT deep research — the fast layer answers it with persona
  // safety rules; only research-shaped medical asks land here.
  if (isMedicalResearchAsk(text)) return true;
  const explicit = RESEARCH_SIGNALS.some((w) => lower.includes(w));
  if (!explicit) return false;
  // An explicit "research/latest" ask wins even inside a personal
  // question; a bare current-facts word inside an advice question
  // ("latest phone free me kaise milega, plan do") still answers
  // directly unless research itself was asked for.
  const askedResearch = /research|khoj karke|search karke|search karo|shodh|pata karo|pata lagao/.test(lower);
  if (!askedResearch && ADVICE_SIGNALS.some((w) => lower.includes(w))) return false;
  return true;
}

/**
 * True when a reply is (almost) only a source/URL list with no actual
 * answer — such a reply must never reach the user. The route falls
 * through to a direct answer instead.
 */
export function isSourcesOnlyReply(reply: string): boolean {
  const clean = (reply ?? "").trim();
  if (!clean) return true;
  const withoutUrls = clean
    .replace(/https?:\/\/[^\s)"\]]+/g, " ")
    .replace(/^\s*[-•]?\s*\[\d+\]/gm, " ")
    .replace(/sources:/gi, " ")
    .replace(/[-•—:]/g, " ");
  const words = withoutUrls.split(/\s+/).filter((w) => /[A-Za-z\u0900-\u097F]{2,}/.test(w));
  const urlCount = (clean.match(/https?:\/\//g) ?? []).length;
  // A real answer has sentences; a source list has URLs and titles.
  return urlCount >= 1 && words.length < 40 && !/[.!?।]\s+[A-Z\u0900-\u097F]/.test(withoutUrls);
}

/* ------------------------------------------------------------------ */
/* Parsing search results into real sources                            */
/* ------------------------------------------------------------------ */

const URL_RE = /(https?:\/\/[^\s)"\]]+)/g;

/**
 * Turn webSearch's text ("Summary: ...", "Source: <url>",
 * "- <text> (<url>)") into numbered sources. Only URLs the tool
 * actually returned become sources — nothing is invented here.
 */
export function parseSources(searchText: string, maxSources = 6): ResearchSource[] {
  const out: ResearchSource[] = [];
  const seen = new Set<string>();
  const lines = (searchText ?? "").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    for (const match of trimmed.matchAll(URL_RE)) {
      const url = match[1].replace(/[.,;]+$/, "");
      if (seen.has(url)) continue;
      seen.add(url);
      const snippet = trimmed.replace(URL_RE, "").replace(/^[-•\s]+/, "").replace(/^Summary:\s*/i, "").replace(/^Source:\s*/i, "").trim();
      out.push({
        title: snippet ? snippet.slice(0, 120) : url,
        url,
        snippet: snippet.slice(0, 300),
      });
      if (out.length >= maxSources) return out;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Wikipedia fallback — when DuckDuckGo Instant Answer has nothing     */
/* ------------------------------------------------------------------ */

/**
 * One search that actually yields sources — the Full Advanced
 * citation fix (lib/search.ts). Chain, strongest first:
 * Tavily (if TAVILY_API_KEY) → Serper (if SERPER_API_KEY) →
 * DuckDuckGo Instant Answer → DuckDuckGo Lite HTML (real result
 * links) → Wikipedia OpenSearch with CLEAN keywords (never the full
 * Hinglish sentence — that returned garbage before, e.g. a singer's
 * page for "monsoon kab aata hai").
 *
 * Live failure that drove this fix (2026-12-10 07:09 IST): the
 * monsoon question got "koi bharosemand source nahi mila" because
 * Instant Answer returned an empty abstract and Wikipedia was asked
 * with the full sentence. Now the chain finds real URLs for it.
 * Returns the combined text and the real sources found — never an
 * invented URL. `searchFn` is the injected instant search (tests
 * pass a fake; production passes webSearch).
 */
async function searchWithSources(
  query: string,
  searchFn: (query: string) => Promise<WebSearchResult>,
): Promise<{ text: string; sources: ResearchSource[] }> {
  const chain = await searchWithRealSources(query, {
    keys: {
      tavily: process.env.TAVILY_API_KEY,
      serper: process.env.SERPER_API_KEY,
    },
    instantSearch: searchFn,
  });
  const sources: ResearchSource[] = chain.sources.slice(0, 6).map((s) => ({
    title: s.title.slice(0, 120),
    url: s.url,
    snippet: s.snippet.slice(0, 300),
  }));
  // Keep the plain-text notes the judge/final prompt read, in the
  // same shape as before (search text + parsed sources).
  const text = chain.text || `No search source answered for "${query}".`;
  return { text, sources };
}

/** Exposed for the summary / status page: which search sources are live. */
export function researchSearchStatus(): string {
  return searchStatus({
    tavily: process.env.TAVILY_API_KEY,
    serper: process.env.SERPER_API_KEY,
  });
}

/** Exposed for smoke tests: what clean keywords a question becomes. */
export function researchKeywords(query: string): string {
  return extractKeywords(query);
}

/**
 * Server-side citation enforcement: a deep-research reply must NEVER
 * leave the server without its Sources list. If the model omitted
 * inline [1]/[2] markers or the "Sources:" list, append the real
 * Sources list deterministically (only real URLs from the search).
 * When there are no sources at all, the reply is returned unchanged —
 * the caller handles that case with an honest no-source reply.
 */
export function ensureCitations(reply: string, sources: ResearchSource[]): string {
  const clean = (reply ?? "").trim();
  if (sources.length === 0) return clean;
  const list = sources
    .map((s, i) =>
      s.pmid
        ? `[${i + 1}] ${formatMedicalCitation({
            pmid: s.pmid,
            title: s.title,
            authors: s.authors ?? [],
            journal: s.journal ?? "",
            year: s.year ?? null,
            url: s.url,
            abstract: s.snippet,
            venue: "PubMed",
          })}`
        : s.venue
          ? `[${i + 1}] ${formatPaperCitation({
            title: s.title,
            authors: s.authors ?? [],
            year: s.year ?? null,
            url: s.url,
            summary: s.snippet,
              venue: s.venue as Paper["venue"],
            })}`
          : `[${i + 1}] ${s.title} — ${s.url}`,
    )
    .join("\n");
  const hasInline = /\[\d+\]/.test(clean);
  const hasSourcesList = /sources:/i.test(clean);
  if (hasInline && hasSourcesList) return clean;
  if (hasInline) return `${clean}\n\nSources:\n${list}`;
  return `${clean}\n\nSources:\n${list}`;
}

/* ------------------------------------------------------------------ */
/* The multi-hop loop                                                  */
/* ------------------------------------------------------------------ */

export interface RunResearchOptions {
  question: string;
  detected: DetectedLanguage;
  /** Provider call supplied by the route (low temperature, 0.3). */
  callModel: (messages: ModelMessage[], tools: []) => Promise<ModelCallResult>;
  maxHops?: number;
  /** Search function — defaults to the live web search. Tests inject a fake one; production never passes this. */
  searchFn?: (query: string) => Promise<WebSearchResult>;
}

interface JudgeAnswer {
  enough: boolean;
  nextQuery?: string;
}

/** Read the judge's reply: JSON if possible, plain words otherwise. */
function parseJudge(text: string): JudgeAnswer {
  const clean = (text ?? "").trim();
  try {
    const jsonStart = clean.indexOf("{");
    const jsonEnd = clean.lastIndexOf("}");
    if (jsonStart >= 0 && jsonEnd > jsonStart) {
      const parsed = JSON.parse(clean.slice(jsonStart, jsonEnd + 1)) as {
        enough?: unknown;
        nextQuery?: unknown;
      };
      return {
        enough: parsed.enough === true,
        nextQuery: typeof parsed.nextQuery === "string" ? parsed.nextQuery.slice(0, 200) : undefined,
      };
    }
  } catch {
    // Fall through to the word check below.
  }
  const lower = clean.toLowerCase();
  if (/\benough\b|\bkaafi\b|\bkafi\b|\bpoora\b|\bpoori\b/.test(lower)) {
    return { enough: true };
  }
  return { enough: false };
}

function judgePrompt(question: string, notes: string[], sources: ResearchSource[]): string {
  return (
    `You are judging whether enough is known to answer this question with citations.\n` +
    `Question: ${question}\n\n` +
    `Notes gathered so far:\n${notes.slice(-3).join("\n---\n") || "(none yet)"}\n\n` +
    `Sources so far (${sources.length}): ${sources.map((s) => s.url).join(", ") || "(none)"}\n\n` +
    `Reply ONLY with JSON, no other text: {"enough": true} if the notes can answer the question with real citations, ` +
    `or {"enough": false, "nextQuery": "<one short follow-up search query>"} if one more search would help.`
  );
}

function finalPrompt(
  question: string,
  detected: DetectedLanguage,
  notes: string[],
  sources: ResearchSource[],
): string {
  const numbered = sources
    .map((s, i) =>
      s.pmid
        ? `[${i + 1}] ${formatMedicalCitation({
            pmid: s.pmid,
            title: s.title,
            authors: s.authors ?? [],
            journal: s.journal ?? "",
            year: s.year ?? null,
            url: s.url,
            abstract: s.snippet,
            venue: "PubMed",
          })}`
        : s.venue
          ? `[${i + 1}] ${s.title} — ${(s.authors ?? []).slice(0, 2).join(", ")}${s.year ? ` (${s.year})` : ""}, ${s.venue} — ${s.url}`
          : `[${i + 1}] ${s.title} — ${s.url}`,
    )
    .join("\n");
  const medical = detectMedicalIntent(question).isMedical;
  return (
    `Answer this question with citations, using ONLY the notes and sources below. ` +
    `Reply in the user's language: ${detected.name} (${detected.code}). ` +
    `If the user wrote in Roman letters, reply in Roman letters; if Devanagari, reply in Devanagari.\n\n` +
    `Question: ${question}\n\n` +
    `Notes:\n${notes.join("\n---\n") || "(no notes found)"}\n\n` +
    `Sources:\n${numbered || "(no sources found)"}\n\n` +
    `Rules:\n` +
    `- Put an inline citation like [1] or [2] after every factual claim, using the numbers above.\n` +
    `- End with a "Sources:" list containing ONLY the URLs above, in the same order.\n` +
    `- If the notes do not answer the question, say so honestly in one line and do NOT invent facts, links, or citations.\n` +
    `- Never cite a source that is not in the list above. Never invent a URL.\n` +
    `- Keep the answer structured and short: one-line summary first, then short points, then the Sources list.` +
    (medical
      ? `\n- MEDICAL MODE: health information only. Never diagnose definitively (possible causes only), never prescribe a medicine or dose, drug-interaction information only with confirm-with-doctor/pharmacist. Differential: 2-3 possible conditions as possibilities only, tests/scans to ask the doctor about, standard treatment CATEGORIES with citations, home care diet/rest/precautions. End with a Doctor Visit Card (symptoms + timeline + questions), then a short disclaimer in the user's language: not a doctor, general information only, confirm with a qualified doctor.`
      : ``)
  );
}

/**
 * Run multi-hop research. The route supplies `callModel`; this
 * function only decides the hops, collects real sources, and asks
 * for the final cited answer. Returns ok:false only for an empty
 * question. When no source is found at all it returns ok:true with
 * an HONEST no-source reply (never ok:false — the old ok:false made
 * the route silently fall through to an uncited simple answer).
 */
export async function runDeepResearch(opts: RunResearchOptions): Promise<ResearchResult> {
  const maxHops = Math.min(Math.max(opts.maxHops ?? RESEARCH_MAX_HOPS, 1), RESEARCH_MAX_HOPS);
  const question = (opts.question ?? "").trim().slice(0, 500);
  if (!question) {
    return { ok: false, sources: [], hops: 0, queries: [], detail: "research:empty-question" };
  }

  const sources = new Map<string, ResearchSource>();
  const notes: string[] = [];
  const queries: string[] = [question];
  let hops = 0;
  const search = opts.searchFn ?? webSearch;

  // Scientific research ask (Research System 2026-12-12): the
  // Researcher also reads real papers — arXiv + Semantic Scholar,
  // free, no key. Papers join the same source list with real
  // title/authors/year citations. If both APIs fail, nothing is
  // added and the web chain + honest fallback carry on as before.
  // Medical research ask (Medical Mode 2026-12-12): the Researcher
  // reads real PubMed studies (NCBI E-utilities, free, no key)
  // alongside arXiv/Semantic Scholar. Citations carry title,
  // authors, journal, year and PMID from the API response itself.
  // If PubMed fails, nothing is added and the note says so —
  // no medical citation may be invented.
  const medicalIntent = detectMedicalIntent(question);
  if (medicalIntent.needsResearch) {
    const pubmed = await searchPubMed(question);
    if (pubmed.sources.length) {
      notes.push(`PubMed studies found:\n${medicalSourcesToNotes(pubmed.sources)}`.slice(0, 2500));
      for (const src of pubmed.sources) {
        const rs = medicalSourceToResearchSource(src);
        if (!sources.has(rs.url)) sources.set(rs.url, rs);
      }
    } else if (pubmed.failed.length) {
      notes.push(
        "PubMed note: PubMed did not answer just now — no medical citation may be invented; answer from general knowledge labelled as such.",
      );
    } else {
      notes.push(
        "PubMed note: PubMed answered but found no matching study — no medical citation may be invented.",
      );
    }
  }

  if (isScientificResearchAsk(question)) {
    const paperResult = await searchPapers(question);
    if (paperResult.papers.length) {
      notes.push(`Scientific papers found:\n${papersToNotes(paperResult.papers)}`.slice(0, 2500));
      for (const p of paperResult.papers) {
        const s = paperToSource(p);
        if (!sources.has(s.url)) sources.set(s.url, s);
      }
    } else if (paperResult.failed.length) {
      notes.push(
        `Paper search note: ${paperResult.failed.join(" and ")} did not answer just now — no paper citation may be invented.`,
      );
    }
  }

  for (let hop = 1; hop <= maxHops; hop++) {
    hops = hop;
    const query = queries[hop - 1];
    // searchWithSources tries the live web search, then Wikipedia, so
    // ordinary questions (e.g. monsoon) still get real citable URLs
    // instead of silently failing and falling back to an uncited answer.
    const found = await searchWithSources(query, search);
    notes.push(found.text.slice(0, 1500));
    for (const s of found.sources) {
      if (!sources.has(s.url)) sources.set(s.url, s);
    }

    // After the first hop, ask the model whether one more search helps.
    // Stop early once 3+ real sources exist and the judge says enough.
    if (hop >= 1 && sources.size >= 1) {
      const judge = await opts.callModel(
        [
          { role: "system", content: "You judge research completeness. Reply ONLY with JSON." },
          { role: "user", content: judgePrompt(question, notes, [...sources.values()]) },
        ],
        [],
      );
      if (judge.ok && (judge.content ?? "").trim()) {
        const parsed = parseJudge(judge.content!);
        if (parsed.enough) break;
        if (parsed.nextQuery && parsed.nextQuery.trim() && hop < maxHops) {
          const next = parsed.nextQuery.trim();
          if (!queries.includes(next)) queries.push(next);
          continue;
        }
        if (sources.size >= 3) break;
      }
      // Judge failed or gave nothing useful: one derived follow-up, then stop.
      if (sources.size >= 2) break;
      if (hop < maxHops && !queries.some((q) => q.toLowerCase().includes("details"))) {
        queries.push(`${question} details`);
        continue;
      }
      break;
    }
    if (hop >= maxHops) break;
    // No sources yet and no judge input: try one broader follow-up.
    if (hop < maxHops) queries.push(`${question} information`);
  }

  const sourceList = [...sources.values()].slice(0, 6);
  if (sourceList.length === 0) {
    // No reliable source: fall through (ok:false) so the route answers
    // directly from knowledge. Never a fake citation, and never a
    // dead-end "no source" reply when she can simply answer
    // (routing fix 2026-12-12).
    return { ok: false, sources: [], hops, queries, detail: "research:no-sources" };
  }

  const finalCall = await opts.callModel(
    [
      { role: "system", content: "You are Zaara, a careful researcher. Cite only real sources given to you." },
      { role: "user", content: finalPrompt(question, opts.detected, notes, sourceList) },
    ],
    [],
  );
  if (!finalCall.ok || !(finalCall.content ?? "").trim()) {
    // Final model call failed (quota/provider down). NEVER send the
    // raw search notes as the reply — that is exactly the sources-only
    // Wikipedia list SANNI got on 2026-12-12. Fall through (ok:false)
    // so the route answers directly from knowledge.
    return { ok: false, sources: sourceList, hops, queries, detail: "research:final-failed" };
  }
  if (isSourcesOnlyReply(finalCall.content!)) {
    // Model returned a source list with no actual answer — same rule:
    // never send it; the route answers directly instead.
    return { ok: false, sources: sourceList, hops, queries, detail: "research:sources-only" };
  }
  // Enforce citations server-side: even if the model dropped the
  // [1]/[2] markers or the Sources list, the reply leaves here with
  // the real Sources list attached.
  const cited = ensureCitations(finalCall.content!.trim(), sourceList);
  return {
    ok: true,
    // Medical answers leave with diagnosis guard + disclaimer,
    // deterministically, whatever the model wrote.
    reply: medicalIntent.isMedical
      ? polishMedicalReply(cited, opts.detected.code === "hi" ? "hi" : "en")
      : cited,
    sources: sourceList,
    hops,
    queries,
  };
}
