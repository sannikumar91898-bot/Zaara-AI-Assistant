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
 * No shell, no file writes, no payments. This file has no "@/..."
 * imports, so it can be type-checked and smoke-tested on its own.
 */

import { webSearch } from "./tools";
import type { WebSearchResult } from "./tools";
import type { DetectedLanguage, ModelCallResult, ModelMessage } from "./orchestrator";

export interface ResearchSource {
  /** Short title / snippet text, from the search result itself. */
  title: string;
  /** Real URL returned by the search tool — never invented. */
  url: string;
  snippet: string;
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

const RESEARCH_SIGNALS = [
  "research",
  "research karke",
  "research karke batao",
  "khoj",
  "khoj karke",
  "search karke",
  "shodh",
  "jaanch",
  "jaankari",
  "pata karo",
  "pata lagao",
  "gehrai se",
  "gehraai se",
  "vistaar se",
  "vistar se",
  "in detail",
  "compare",
  "tulna",
  "versus",
  "vs ",
  "latest news",
  "aaj ki khabar",
  "aaj ki khabrein",
  "current affairs",
  "tell me about",
  "ke baare me batao",
  "ke baare mein batao",
  "ke baare me",
  "ke baare mein",
  "what is the latest",
  "sach kya hai",
  "poori jankari",
  "puri jankari",
  "step by step",
  "kaise hota hai",
  "kaise kaam karta",
  "kab aata hai",
  "kab hota hai",
  "kab se shuru",
];

/**
 * True for questions that deserve multi-hop research with citations:
 * explicit research words, "tell me about X", or a long "why/how"
 * question. Short chat, maths and memory questions stay out — the
 * orchestrator handles those.
 */
export function needsDeepResearch(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  if (RESEARCH_SIGNALS.some((w) => lower.includes(w))) return true;
  const trimmed = (text ?? "").trim();
  if (trimmed.length > 220 && trimmed.includes("?") && /kaise|kyun|kyu|why|how/i.test(trimmed)) {
    return true;
  }
  return false;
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
 * Free Wikipedia search (no key, no signup). DuckDuckGo's Instant
 * Answer API often returns nothing for ordinary questions (e.g.
 * "monsoon kab aata hai") — that used to make research return
 * ok:false and the route silently fell through to an uncited simple
 * answer. This fallback gives real, citable URLs for those questions.
 * Returns ok:false when Wikipedia also has nothing — never invents.
 */
async function wikipediaSearch(query: string): Promise<WebSearchResult> {
  const clean = (query ?? "").trim().slice(0, 200);
  if (!clean) return { ok: false, text: "wikipedia: no query given." };
  const isDevanagari = /[\u0900-\u097F]/.test(clean);
  const host = isDevanagari ? "hi.wikipedia.org" : "en.wikipedia.org";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(clean)}` +
      `&srlimit=3&format=json`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Zaara/1.0" },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, text: `wikipedia: search service answered ${res.status}.` };
    const data = (await res.json()) as {
      query?: { search?: { title?: string; snippet?: string }[] };
    };
    const hits = (data.query?.search ?? []).filter((h) => h.title);
    if (hits.length === 0) return { ok: false, text: "wikipedia: no article found for this query." };
    const lines = hits.slice(0, 3).map((h) => {
      const title = (h.title ?? "").trim();
      const pageUrl = `https://${host}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
      const snippet = (h.snippet ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 200);
      return `- ${title}${snippet ? `: ${snippet}` : ""} (${pageUrl})`;
    });
    return { ok: true, text: lines.join("\n") };
  } catch {
    return { ok: false, text: "wikipedia: the search service could not be reached right now." };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * One search that actually yields sources: try the live web search
 * first; if it returns no usable URL, fall back to Wikipedia (and a
 * "Wikipedia" variant of the query). Returns the combined text and
 * the real sources found — never an invented URL.
 */
async function searchWithSources(
  query: string,
  searchFn: (query: string) => Promise<WebSearchResult>,
): Promise<{ text: string; sources: ResearchSource[] }> {
  const parts: string[] = [];
  const sources = new Map<string, ResearchSource>();
  const primary = await searchFn(query);
  if (primary.ok) {
    parts.push(primary.text.slice(0, 1500));
    for (const s of parseSources(primary.text)) sources.set(s.url, s);
  } else {
    parts.push(`Search for "${query}" failed: ${primary.text.slice(0, 200)}`);
  }
  if (sources.size === 0) {
    const wiki = await wikipediaSearch(query);
    if (wiki.ok) {
      parts.push(wiki.text.slice(0, 1500));
      for (const s of parseSources(wiki.text)) sources.set(s.url, s);
    }
  }
  if (sources.size === 0) {
    const wikiVariant = await wikipediaSearch(`${query} Wikipedia`);
    if (wikiVariant.ok) {
      parts.push(wikiVariant.text.slice(0, 1500));
      for (const s of parseSources(wikiVariant.text)) sources.set(s.url, s);
    }
  }
  return { text: parts.join("\n---\n"), sources: [...sources.values()] };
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
    .map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`)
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
  const numbered = sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join("\n");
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
    `- Keep the answer structured and short: one-line summary first, then short points, then the Sources list.`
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
    // FIX (live failure 2026-12-10): previously this returned ok:false
    // and the route silently fell through to an uncited simple answer.
    // Now it returns ok:true with an HONEST no-source reply, so the
    // user gets the research mode's honest answer — never a fake
    // citation, never a silent uncited fallback.
    const hi =
      opts.detected.code === "hi" ||
      opts.detected.code === "hi-roman" ||
      opts.detected.code === "mr" ||
      opts.detected.code === "ne";
    const honest = hi
      ? `Maine "${question}" par khoj ki, par iske liye koi bharosemand source nahi mila, isliye main iska jawab citation ke saath nahi de sakti. Koi link ya source man se nahi bana rahi hoon — sawal ko thoda alag tareeke se poochho, main phir se khoj karungi.`
      : `I searched for "${question}", but I could not find a reliable source for it, so I cannot answer it with citations. I am not inventing any link or source — please ask it in a slightly different way and I will search again.`;
    return { ok: true, reply: honest, sources: [], hops, queries, detail: "research:no-sources-honest" };
  }

  const finalCall = await opts.callModel(
    [
      { role: "system", content: "You are Zaara, a careful researcher. Cite only real sources given to you." },
      { role: "user", content: finalPrompt(question, opts.detected, notes, sourceList) },
    ],
    [],
  );
  if (!finalCall.ok || !(finalCall.content ?? "").trim()) {
    // Final model call failed, but real sources exist: build a
    // deterministic cited reply from the notes instead of falling
    // through to an uncited answer.
    const firstNote = (notes[0] ?? "").replace(/^Summary:\s*/i, "").slice(0, 600);
    const fallback = ensureCitations(
      firstNote
        ? firstNote
        : "Maine is sawal par khoj ki aur ye sources mile — inhe dekh kar jawab dena chahiye tha, par aakhri jawab ban nahi paya.",
      sourceList,
    );
    return { ok: true, reply: fallback, sources: sourceList, hops, queries, detail: "research:final-fallback" };
  }
  // Enforce citations server-side: even if the model dropped the
  // [1]/[2] markers or the Sources list, the reply leaves here with
  // the real Sources list attached.
  return {
    ok: true,
    reply: ensureCitations(finalCall.content!.trim(), sourceList),
    sources: sourceList,
    hops,
    queries,
  };
}
