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
  "khoj",
  "jaankari",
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
 * for the final cited answer. Returns ok:false (no reply) when no
 * source was found at all — the route then falls back to the normal
 * orchestrator/simple path with an honest reply.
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
    const result = await search(query);
    if (result.ok) {
      notes.push(result.text.slice(0, 1500));
      for (const s of parseSources(result.text)) {
        if (!sources.has(s.url)) sources.set(s.url, s);
      }
    } else {
      notes.push(`Search for "${query}" failed: ${result.text.slice(0, 200)}`);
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
    return { ok: false, sources: sourceList, hops, queries, detail: "research:final-failed" };
  }
  return { ok: true, reply: finalCall.content!.trim(), sources: sourceList, hops, queries };
}
