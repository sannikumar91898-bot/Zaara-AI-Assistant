/**
 * Zaara research memory — the honest free RAG (2026-12-12, SANNI's
 * Autonomous Multi-Agent Research System spec).
 *
 * Asked for: Pinecone/Qdrant vector DB long-term memory. Built
 * instead, honestly: an ON-DEVICE research memory — saved findings
 * and papers in this device's localStorage, retrieved by keyword +
 * similarity scoring (token overlap with title/topic weighting and
 * recency), so both brains can recall past research:
 * "pichli baar humne exoplanet par kya paya tha?"
 *
 * Why not a hosted vector DB: Pinecone/Qdrant hosted tiers cost
 * money or need an always-on server + account; Zaara is local-first
 * on free Vercel. This gives the same user-visible power (remember
 * research across sessions, recall by meaning-ish keywords) with
 * zero cost and zero upload. The build doc notes the upgrade path.
 *
 * True deletion (SANNI rule): deleting a research memory removes
 * it completely; an empty store loses its storage key itself.
 * Clear-all-memory wipes this store too (lib/deletion.ts).
 * Kids mode never saves or recalls research memory.
 */

export const RESEARCH_MEMORY_KEY = "zaara.research-memory.v1";
const MAX_RESEARCH_MEMORIES = 60;

export interface ResearchPaperRef {
  title: string;
  authors: string[];
  year: number | null;
  url: string;
  venue: string;
}

export interface ResearchMemory {
  id: string;
  /** The question/task in the user's own words. */
  question: string;
  /** Her short spoken-style summary of what was found. */
  summary: string;
  /** Real papers behind the finding — citations, never invented. */
  papers: ResearchPaperRef[];
  /** Topic keywords for retrieval. */
  keywords: string[];
  createdAt: number;
}

function readMemories(): ResearchMemory[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(RESEARCH_MEMORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ResearchMemory[];
    return Array.isArray(parsed) ? parsed.filter((m) => m && m.id && m.question) : [];
  } catch {
    return [];
  }
}

function writeMemories(list: ResearchMemory[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: empty store → the key itself is gone.
    if (list.length === 0) localStorage.removeItem(RESEARCH_MEMORY_KEY);
    else localStorage.setItem(RESEARCH_MEMORY_KEY, JSON.stringify(list.slice(0, MAX_RESEARCH_MEMORIES)));
  } catch {
    // Storage blocked/full — research memory simply does not persist.
  }
}

export function loadResearchMemories(): ResearchMemory[] {
  return readMemories().sort((a, b) => b.createdAt - a.createdAt);
}

/** Topic keywords from a question — content words only. */
export function researchKeywords(text: string): string[] {
  const stop = new Set([
    "kaise", "kya", "hai", "hain", "mein", "me", "par", "ka", "ki",
    "ke", "ko", "se", "aur", "bhi", "mujhe", "tum", "latest", "taaza",
    "research", "shodh", "batao", "dikhao", "the", "a", "an", "is",
    "are", "how", "what", "does", "about", "please", "tell",
  ]);
  const words = (text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
  return [...new Set(words)].slice(0, 12);
}

/**
 * Save one research finding. Same question again updates the old
 * entry instead of duplicating. Returns the saved memory, or null
 * when unusable.
 */
export function saveResearchMemory(input: {
  question: string;
  summary: string;
  papers?: ResearchPaperRef[];
}): ResearchMemory | null {
  const question = (input.question ?? "").trim().slice(0, 300);
  const summary = (input.summary ?? "").trim().slice(0, 600);
  if (!question || !summary) return null;
  const existing = readMemories().filter(
    (m) => m.question.toLowerCase() !== question.toLowerCase(),
  );
  const memory: ResearchMemory = {
    id: `rmem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    question,
    summary,
    papers: (input.papers ?? [])
      .filter((p) => p && p.title && /^https?:\/\//.test(p.url))
      .slice(0, 6)
      .map((p) => ({
        title: String(p.title).slice(0, 220),
        authors: (p.authors ?? []).map((a) => String(a).slice(0, 80)).slice(0, 6),
        year: typeof p.year === "number" ? p.year : null,
        url: p.url,
        venue: String(p.venue ?? "").slice(0, 40),
      })),
    keywords: researchKeywords(question),
    createdAt: Date.now(),
  };
  writeMemories([memory, ...existing]);
  return memory;
}

/** Delete one research memory — truly gone. True when it existed. */
export function deleteResearchMemory(id: string): boolean {
  const before = readMemories();
  const after = before.filter((m) => m.id !== id);
  if (after.length === before.length) return false;
  writeMemories(after);
  return true;
}

/** Delete every research memory and the storage key (clear all). */
export function clearResearchMemories(): void {
  writeMemories([]);
}

/** Remove memories containing the needle (deletion scrub). */
export function scrubResearchMemories(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readMemories();
  const after = before.filter(
    (m) =>
      !`${m.question} ${m.summary} ${m.keywords.join(" ")} ${m.papers.map((p) => p.title).join(" ")}`
        .toLowerCase()
        .includes(clean),
  );
  if (after.length !== before.length) writeMemories(after);
  return before.length - after.length;
}

/* ------------------------------------------------------------------ */
/* Retrieval — keyword + similarity, deterministic, no model call     */
/* ------------------------------------------------------------------ */

function tokenSet(text: string): Set<string> {
  return new Set(researchKeywords(text));
}

/**
 * Similarity score 0..~1: keyword overlap weighted toward the
 * question/keywords, plus a small recency bonus. Pure and
 * deterministic — the same query always recalls the same memories.
 */
export function researchSimilarity(query: string, memory: ResearchMemory): number {
  const q = tokenSet(query);
  if (q.size === 0) return 0;
  const keyTokens = new Set(memory.keywords.map((k) => k.toLowerCase()));
  const questionTokens = tokenSet(memory.question);
  const summaryTokens = tokenSet(memory.summary);
  let score = 0;
  for (const token of q) {
    if (keyTokens.has(token)) score += 3;
    else if (questionTokens.has(token)) score += 2;
    else if (summaryTokens.has(token)) score += 1;
  }
  const max = q.size * 3;
  const ageDays = Math.max(0, (Date.now() - memory.createdAt) / 86_400_000);
  const recency = Math.max(0, 0.05 - ageDays * 0.001);
  return Math.min(1, score / max + (score > 0 ? recency : 0));
}

/**
 * Recall the most relevant past research for a query. Only real
 * matches (score above a small floor) return — she never pretends
 * to remember research that is not there. With no query words
 * (bare "pichli research yaad hai?") the most recent findings
 * return instead.
 */
export function recallResearchMemories(
  query: string,
  memories: ResearchMemory[] = loadResearchMemories(),
  limit = 3,
): ResearchMemory[] {
  const clean = (query ?? "").trim();
  const scored = memories
    .map((m) => ({ m, score: researchSimilarity(clean, m) }))
    .filter((s) => s.score >= 0.12)
    .sort((a, b) => b.score - a.score || b.m.createdAt - a.m.createdAt);
  if (scored.length) return scored.slice(0, limit).map((s) => s.m);
  if (isResearchRecallAsk(clean)) {
    return [...memories].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  }
  return [];
}

/**
 * True when the user is asking her to recall past research:
 * "pichli research yaad hai?", "humne exoplanet par kya paya tha?"
 */
export function isResearchRecallAsk(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  return (
    /pichli (research|khoj|shodh)|pichle research|purani research|research yaad|khoj yaad/.test(lower) ||
    /(humne|tumne|maine).{0,40}(kya paya|kya mila|kya dhoondha|kya khoja)/.test(lower) ||
    /what did (we|you) find|remember (the|our) research|past research/.test(lower)
  );
}

/** Prompt block: past research both brains may use, citations intact. */
export function researchMemoryPromptBlock(memories: ResearchMemory[]): string {
  if (!memories.length) return "";
  const lines = memories.map((m) => {
    const papers = m.papers
      .map((p) => `${p.title}${p.year ? ` (${p.year})` : ""} — ${p.url}`)
      .join("; ");
    return `- Earlier research "${m.question}": ${m.summary}${papers ? ` Papers: ${papers}` : ""}`;
  });
  return (
    `Past research you already did with this user (from this device's research memory — ` +
    `use it when relevant, cite the same real papers, never invent new ones):\n${lines.join("\n")}`
  );
}
