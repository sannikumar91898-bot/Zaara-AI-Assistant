/**
 * Zaara scientific papers — Research System upgrade (2026-12-12,
 * SANNI's Autonomous Multi-Agent Research System spec).
 *
 * The Researcher specialist gains two REAL, free, no-key scientific
 * sources:
 * - arXiv API (export.arxiv.org) — search + title/authors/year/
 *   abstract for preprints. No key, no account.
 * - Semantic Scholar Graph API — search + title/authors/year/
 *   citation count/TLDR. Basic use needs no key.
 *
 * Honesty rules, same as everywhere in Zaara:
 * - A citation exists ONLY when the API really returned that paper.
 *   Title, authors, year and link come from the response itself —
 *   never invented, never completed from memory.
 * - If an API fails, times out or rate-limits, it contributes
 *   nothing and the caller says so honestly; she answers from
 *   knowledge labelled as such. No fake paper is ever substituted.
 * - Scientific asks only: isScientificResearchAsk() is phrase-bound
 *   so ordinary talk ("exam paper", "paper par likho") never fires
 *   a paper search, and emotional/simple talk never reaches here
 *   at all (lib/super-brain.ts detection + lib/search.ts gate).
 *
 * No "@/..." imports, so builders/parsers are unit-checked alone
 * with mocked responses. Tavily/Serper web search stays in
 * lib/search.ts (keys SANNI adds himself in Vercel env).
 */

export interface Paper {
  title: string;
  authors: string[];
  year: number | null;
  /** Real link from the API response (arXiv abs page / S2 paper page). */
  url: string;
  /** Abstract (arXiv) or TLDR/abstract (Semantic Scholar), trimmed. */
  summary: string;
  venue: "arXiv" | "Semantic Scholar";
  /** Semantic Scholar citation count, when the API gave one. */
  citationCount?: number;
}

export interface PaperSearchResult {
  papers: Paper[];
  /** Which APIs actually answered (even with zero papers). */
  answered: string[];
  /** Which APIs failed / timed out / rate-limited. */
  failed: string[];
}

/* ------------------------------------------------------------------ */
/* Detection — is this a scientific research ask?                      */
/* ------------------------------------------------------------------ */

/**
 * Scientific-topic words. A topic word ALONE is not an ask ("mujhe
 * exoplanet pasand hai" is talk, not research) — it must come with
 * a research/latest/papers/how-found shape, or an explicit paper
 * ask must be present.
 */
const SCIENCE_TOPICS =
  /exoplanet|transit method|light curve|tess\b|kepler|jwst|telescope|black hole|gravitational|quantum|relativity|dark matter|dark energy|neutrino|particle physics|genome|dna\b|rna\b|protein|vaccine|clinical trial|climate model|neural network|machine learning model|transformer model|antibiotic|fusion energy|superconductor|graphene|crispr|stem cell|antimatter|cosmology|astrophysics|biochemistry|neuroscience|vaccination|pandemic|antiviral/;

const RESEARCH_SHAPE =
  /research|shodh|khoj|latest|taaza|taza|papers?|study|studies|scientists?|vigyanik|evidence|saboot|proof|kaise (dhoondhte|dhoondhta|pata|maloom)|how (do|does|did|are|is)|kya kehti|kya kehta|what does .* say|findings|discovery|khoj hui/;

/** Explicit paper asks — these fire even without a topic word. */
const EXPLICIT_PAPER_ASK =
  /research papers?|scientific papers?|arxiv|semantic scholar|papers? (dikhao|batao|dhoondho|khojo|laao|lao)|shodh patra|latest research|taaza research|research kya kehti|research kya kehta|vigyan kya kehta|science kya kehti/;

/**
 * True only for a genuine scientific research ask: an explicit
 * paper/latest-research ask, or a science topic asked in a research
 * shape. Advice, planning, emotional and general talk stay false —
 * the Wikipedia bug (2026-12-12) must never return through papers.
 */
export function isScientificResearchAsk(text: string): boolean {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return false;
  // Exam/board/question papers are school talk, never research.
  if (/exam|board|question paper|test paper|sample paper|previous year/.test(lower)) return false;
  if (EXPLICIT_PAPER_ASK.test(lower)) return true;
  return SCIENCE_TOPICS.test(lower) && RESEARCH_SHAPE.test(lower);
}

/**
 * Clean English-ish query for the paper APIs: strip Hinglish filler
 * and research-ask phrases, keep the topic words. The APIs index
 * English titles/abstracts, so "exoplanet kaise dhoondhte hain,
 * latest research kya kehti hai" must become "exoplanet" (plus any
 * other content words), never the full sentence.
 */
const QUERY_FILLER = new Set([
  "kaise", "kaisi", "kaisa", "dhoondhte", "dhoondhta", "dhoondhna",
  "hain", "hai", "ho", "hota", "hoti", "kya", "kehti", "kehta",
  "latest", "taaza", "taza", "research", "shodh", "khoj", "batao",
  "dikhao", "mujhe", "tum", "aap", "mein", "me", "par", "ka", "ki",
  "ke", "ko", "se", "aur", "bhi", "toh", "yeh", "ye", "wo", "woh",
  "papers", "paper", "scientific", "vigyan", "science", "the", "a",
  "an", "is", "are", "how", "what", "does", "do", "did", "about",
  "tell", "please", "find", "show", "give", "on", "of", "in", "to",
]);

export function paperQuery(text: string): string {
  const words = (text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !QUERY_FILLER.has(w));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
    if (out.length >= 6) break;
  }
  return out.join(" ");
}

/* ------------------------------------------------------------------ */
/* arXiv — query builder + Atom parser (pure, unit-checked)            */
/* ------------------------------------------------------------------ */

/** arXiv API URL: all-fields search, newest first, small page. */
export function arxivSearchUrl(query: string, maxResults = 5): string {
  const q = (query ?? "").trim().slice(0, 200);
  const terms = q.split(/\s+/).filter(Boolean).map((w) => `all:${w}`).join("+AND+");
  return (
    `https://export.arxiv.org/api/query?search_query=${terms || "all:exoplanet"}` +
    `&start=0&max_results=${Math.min(Math.max(maxResults, 1), 10)}` +
    `&sortBy=submittedDate&sortOrder=descending`
  );
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function xmlTag(block: string, tag: string): string {
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(block);
  return m ? decodeXml(m[1]) : "";
}

/**
 * Parse an arXiv Atom feed into papers. Only entries with a real
 * title AND a real arXiv id/link survive — a malformed entry is
 * dropped, never repaired into a fake citation.
 */
export function parseArxivFeed(xml: string, maxPapers = 5): Paper[] {
  const papers: Paper[] = [];
  const entries = (xml ?? "").split(/<entry>/).slice(1);
  for (const raw of entries) {
    const block = raw.split(/<\/entry>/)[0] ?? "";
    const title = xmlTag(block, "title");
    const id = xmlTag(block, "id");
    if (!title || !/^https?:\/\/arxiv\.org\/abs\//.test(id)) continue;
    const authors = [...block.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/g)]
      .map((m) => decodeXml(m[1]))
      .filter(Boolean)
      .slice(0, 6);
    const published = xmlTag(block, "published");
    const yearMatch = /^(\d{4})/.exec(published);
    papers.push({
      title: title.slice(0, 220),
      authors,
      year: yearMatch ? Number(yearMatch[1]) : null,
      url: id.replace(/^http:/, "https:"),
      summary: xmlTag(block, "summary").slice(0, 600),
      venue: "arXiv",
    });
    if (papers.length >= maxPapers) break;
  }
  return papers;
}

/* ------------------------------------------------------------------ */
/* Semantic Scholar — query builder + JSON parser (pure)               */
/* ------------------------------------------------------------------ */

/** Semantic Scholar Graph API search URL (basic use needs no key). */
export function semanticScholarSearchUrl(query: string, limit = 5): string {
  const q = encodeURIComponent((query ?? "").trim().slice(0, 200));
  return (
    `https://api.semanticscholar.org/graph/v1/paper/search?query=${q}` +
    `&limit=${Math.min(Math.max(limit, 1), 10)}` +
    `&fields=title,authors,year,abstract,tldr,citationCount,url,externalIds`
  );
}

interface S2PaperRaw {
  title?: unknown;
  authors?: { name?: unknown }[];
  year?: unknown;
  abstract?: unknown;
  tldr?: { text?: unknown } | null;
  citationCount?: unknown;
  url?: unknown;
  externalIds?: { ArXiv?: unknown; DOI?: unknown } | null;
}

/**
 * Parse a Semantic Scholar search response. Only papers with a real
 * title and a real link (S2 page, arXiv id, or DOI from the
 * response itself) survive.
 */
export function parseSemanticScholar(json: unknown, maxPapers = 5): Paper[] {
  const data = (json as { data?: S2PaperRaw[] } | null)?.data;
  if (!Array.isArray(data)) return [];
  const papers: Paper[] = [];
  for (const raw of data) {
    const title = typeof raw?.title === "string" ? raw.title.trim() : "";
    if (!title) continue;
    let url = typeof raw.url === "string" && /^https?:\/\//.test(raw.url) ? raw.url : "";
    if (!url && typeof raw.externalIds?.ArXiv === "string" && raw.externalIds.ArXiv) {
      url = `https://arxiv.org/abs/${raw.externalIds.ArXiv}`;
    }
    if (!url && typeof raw.externalIds?.DOI === "string" && raw.externalIds.DOI) {
      url = `https://doi.org/${raw.externalIds.DOI}`;
    }
    if (!url) continue;
    const tldr = typeof raw.tldr?.text === "string" ? raw.tldr.text.trim() : "";
    const abstract = typeof raw.abstract === "string" ? raw.abstract.trim() : "";
    papers.push({
      title: title.slice(0, 220),
      authors: (Array.isArray(raw.authors) ? raw.authors : [])
        .map((a) => (typeof a?.name === "string" ? a.name.trim() : ""))
        .filter(Boolean)
        .slice(0, 6),
      year: typeof raw.year === "number" && raw.year > 1500 ? raw.year : null,
      url,
      summary: (tldr || abstract).slice(0, 600),
      venue: "Semantic Scholar",
      ...(typeof raw.citationCount === "number" ? { citationCount: raw.citationCount } : {}),
    });
    if (papers.length >= maxPapers) break;
  }
  return papers;
}

/* ------------------------------------------------------------------ */
/* Citation formatting — real fields only                              */
/* ------------------------------------------------------------------ */

/** "Title — Authors (Year), arXiv — url". Missing fields are omitted, never invented. */
export function formatPaperCitation(paper: Paper): string {
  const authors =
    paper.authors.length === 0
      ? ""
      : paper.authors.length <= 2
        ? paper.authors.join(" & ")
        : `${paper.authors[0]} et al.`;
  const parts = [paper.title];
  if (authors) parts.push(authors);
  if (paper.year) parts.push(`(${paper.year})`);
  parts.push(paper.venue);
  return `${parts.join(" — ")} — ${paper.url}`;
}

/** Notes block the Researcher hands to the writer/Critic. */
export function papersToNotes(papers: Paper[]): string {
  return papers
    .map(
      (p, i) =>
        `[P${i + 1}] ${formatPaperCitation(p)}` +
        (p.citationCount !== undefined ? ` · cited ${p.citationCount} times` : "") +
        (p.summary ? `\n${p.summary}` : ""),
    )
    .join("\n\n");
}

/* ------------------------------------------------------------------ */
/* Live search — both APIs in parallel, honest failure                 */
/* ------------------------------------------------------------------ */

async function fetchWithTimeout(url: string, ms: number, accept: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      headers: { Accept: accept, "User-Agent": "Zaara/1.0 (personal research assistant)" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Search arXiv + Semantic Scholar in parallel for a scientific
 * question. Deduplicates by normalised title (same paper often
 * appears in both). A failed/rate-limited API is reported in
 * `failed` and contributes nothing — never a substituted fake.
 * `fetchFn` is injectable for unit checks; production uses fetch.
 */
export async function searchPapers(
  question: string,
  opts: { maxPapers?: number; fetchFn?: typeof fetch } = {},
): Promise<PaperSearchResult> {
  const query = paperQuery(question);
  const maxPapers = Math.min(Math.max(opts.maxPapers ?? 6, 1), 10);
  if (!query) return { papers: [], answered: [], failed: [] };
  const doFetch = opts.fetchFn ?? fetch;
  const answered: string[] = [];
  const failed: string[] = [];

  const arxivJob = (async (): Promise<Paper[]> => {
    try {
      const res = opts.fetchFn
        ? await doFetch(arxivSearchUrl(query, 5))
        : await fetchWithTimeout(arxivSearchUrl(query, 5), 9000, "application/atom+xml");
      if (!res.ok) throw new Error(`arxiv:${res.status}`);
      const papers = parseArxivFeed(await res.text(), 5);
      answered.push("arXiv");
      return papers;
    } catch {
      failed.push("arXiv");
      return [];
    }
  })();

  const s2Job = (async (): Promise<Paper[]> => {
    try {
      const res = opts.fetchFn
        ? await doFetch(semanticScholarSearchUrl(query, 5))
        : await fetchWithTimeout(semanticScholarSearchUrl(query, 5), 9000, "application/json");
      if (!res.ok) throw new Error(`s2:${res.status}`);
      const papers = parseSemanticScholar(await res.json(), 5);
      answered.push("Semantic Scholar");
      return papers;
    } catch {
      failed.push("Semantic Scholar");
      return [];
    }
  })();

  const [arxivPapers, s2Papers] = await Promise.all([arxivJob, s2Job]);
  const seen = new Set<string>();
  const papers: Paper[] = [];
  // Interleave: newest arXiv first, then most-cited S2 — both kinds
  // of evidence reach the writer, duplicates removed by title.
  for (const p of [...arxivPapers, ...s2Papers]) {
    const key = p.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    papers.push(p);
    if (papers.length >= maxPapers) break;
  }
  return { papers, answered, failed };
}

/* ------------------------------------------------------------------ */
/* Critic — claims must carry real sources                             */
/* ------------------------------------------------------------------ */

/**
 * Deterministic Critic check for research drafts: a claim that
 * cites a source number that does not exist, or a research answer
 * with sources available but NO citation marker at all, is
 * rejected — claims without sources never reach the user. Returns
 * the rejection reason, or null when the draft is clean. Pure.
 */
export function criticRejectsUnsupportedClaims(
  draft: string,
  sourceCount: number,
): string | null {
  const clean = (draft ?? "").trim();
  if (!clean) return "empty draft";
  const markers = [...clean.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  for (const n of markers) {
    if (n < 1 || n > sourceCount) {
      return `claim cites source [${n}] which does not exist (${sourceCount} real sources)`;
    }
  }
  if (sourceCount > 0 && markers.length === 0) {
    // A summary-only short answer may legitimately carry no marker
    // when there is no DETAIL; a full research detail must cite.
    const detail = /DETAIL:\s*([\s\S]*)$/i.exec(clean)?.[1] ?? "";
    const detailWords = detail.split(/\s+/).filter(Boolean).length;
    if (detailWords >= 40) {
      return "research claims without any citation marker";
    }
  }
  return null;
}
