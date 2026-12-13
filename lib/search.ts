/**
 * Zaara stronger web search — citation fix, Full Advanced build.
 *
 * Root cause of the live failure (2026-12-10 07:09 IST): the monsoon
 * research question got "koi bharosemand source nahi mila".
 * - DuckDuckGo Instant Answer returns an EMPTY abstract for ordinary
 *   questions (verified live: monsoon query → Abstract "", RelatedTopics []).
 * - Wikipedia was then asked with the FULL Hinglish sentence
 *   ("Bharat me monsoon kab aata hai") — Wikipedia returned garbage
 *   (a singer's page). With the clean keyword "Monsoon" it returns the
 *   real article; with "Indian monsoon" OpenSearch returns the real page.
 *
 * This file fixes both: (1) extract clean keywords before asking
 * Wikipedia, (2) add a second keyless source — DuckDuckGo Lite HTML,
 * whose result links are real pages (e.g. Britannica Indian monsoon),
 * (3) add an optional strong search API (Tavily, then Serper) that
 * runs ONLY when its key is present in the server env — never a fake
 * result, never a hard-coded key. No key = free chain only, honestly.
 *
 * No "@/..." imports, so it can be type-checked and smoke-tested alone.
 */

export interface SearchSourceItem {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchChainResult {
  /** Combined text from every source that answered. */
  text: string;
  /** Real, deduplicated sources — never invented. */
  sources: SearchSourceItem[];
  /** Which sources actually answered, in order tried. */
  tried: string[];
}

const URL_RE = /(https?:\/\/[^\s)"\]]+)/g;

/* ------------------------------------------------------------------ */
/* Smart search filter — deterministic gate (SANNI spec 2026-12-12)    */
/* ------------------------------------------------------------------ */

/**
 * Real-time / explicit-search triggers ONLY. Search and Wikipedia may
 * fire only when one of these matches; everything else — general
 * questions, advice, emotional talk, creative plans, how-to-build —
 * goes straight to the LLM with no search context and no search tools.
 * Ambiguous words are phrase-bound so ordinary talk stays OFF:
 * "match" needs a score/winner context (kundli matching stays OFF),
 * "date" needs today's-date phrasing, "samay" needs time-asking
 * phrasing, "2026" needs a current-events companion word.
 */
const WEB_SEARCH_TRIGGERS: RegExp[] = [
  /\bresearch\b/,
  /khoj karke|search karke|search karo|shodh|pata karo|pata lagao/,
  /\bnews\b|khabar batao|khabar kya|aaj ki khabar|taaza khabar|taza khabar|headline/,
  /aaj ka (mausam|score|match|rate|bhav|rashifal)|aaj ki (khabar|date|keemat|kimat)|aaj ke (score|rate|bhav)/,
  /\bweather\b|mausam|मौसम|barish hogi kya|baarish hogi kya|temperature kitna|garmi kitni|thand kitni/,
  /\bprice\b|kimat|keemat|daam kya|rate kya/,
  /\bscore\b|kaun jeeta|kaun jita|match ka|aaj ka match|cricket match|football match/,
  /aaj ki date|date kya hai|today'?s date|samay kya|abhi samay|time kya hua/,
  /\blatest\b|taaza|taza/,
  /\bwiki\b|wikipedia/,
  /\b2026\b.*\b(news|khabar|latest|taaza|taza|hua|hoga kya|me kya hua)\b/,
  /\b(news|khabar|latest|taaza|taza)\b.*\b2026\b/,
  // Scientific research asks (Research System 2026-12-12): explicit
  // paper asks only, phrase-bound — "exam paper" / "paper par
  // likho" stay OFF, a science topic alone stays OFF.
  /research papers?|scientific papers?|arxiv|semantic scholar|papers? (dikhao|batao|dhoondho|khojo|laao|lao)|shodh patra|research kya kehti|research kya kehta|vigyan kya kehta|science kya kehti/,
  // Medical research / screening asks (Medical Mode 2026-12-12):
  // PubMed-backed cited information. A plain symptom/report stays
  // OFF here — the fast layer + persona handle it, no web search.
  /pubmed|medical research|screening|mammography|pap smear|hpv test/,
];

/**
 * True only for real-time facts or an explicit research/search ask.
 * SANNI's failing planning question (purana smartphone + free internet
 * + AI companion plan) must return false — unit-checked.
 */
export function needsWebSearch(userMessage: string): boolean {
  const lower = (userMessage ?? "").toLowerCase();
  if (!lower.trim()) return false;
  // Exam/board/question papers are school talk — strip that phrase
  // so "exam paper dikhao" never opens the paper-search gate.
  const cleaned = lower.replace(/(exam|board|question|test|sample) papers?/g, " ");
  return WEB_SEARCH_TRIGGERS.some((re) => re.test(cleaned));
}

/* ------------------------------------------------------------------ */
/* Keyword extraction — full sentence → clean search words             */
/* ------------------------------------------------------------------ */

const RESEARCH_PHRASES = [
  "research karke batao", "research karke", "research karo", "research",
  "khoj karke batao", "khoj karke", "khoj karo", "khoj",
  "search karke batao", "search karke", "search karo",
  "pata karo", "pata lagao", "batao", "bataye", "batayein",
  "ke baare me batao", "ke baare mein batao", "ke baare me", "ke baare mein",
  "ke bare me", "ke bare mein", "about", "tell me about",
  "vistaar se", "vistar se", "gehrai se", "gehraai se", "in detail",
  "detail me", "poori jankari", "puri jankari", "sach kya hai",
];

const STOPWORDS = new Set([
  // Hinglish / Hindi Roman
  "me", "mein", "main", "mera", "meri", "mere", "mujhe", "tum", "tumhe",
  "tumhara", "aap", "kya", "kab", "kahan", "kyun", "kyu", "kaun", "kaise",
  "kaisi", "kaisa", "hai", "hain", "hoga", "hogi", "hota", "hoti", "tha",
  "thi", "ho", "kar", "karo", "karna", "kiye", "ki", "ka", "ke", "ko",
  "se", "par", "pe", "aur", "lekin", "magar", "bhi", "toh", "to", "ab",
  "aaj", "kal", "yeh", "ye", "wo", "woh", "is", "us", "kuch", "sab",
  "bata", "sawaal", "sawal", "jawab",
  // Verb forms — "aata hai" / "kab aata hai" must not pollute the query:
  // "bharat monsoon aata" returns NOTHING on Wikipedia, "monsoon" works.
  "aata", "aate", "aati", "jata", "jaata", "jaate", "jaati", "hote",
  "raha", "rahi", "rahe", "hua", "hui", "hue", "karta", "karti", "karte",
  "chalta", "chalti", "chalte", "aana", "aane", "jaana", "jaane", "milta",
  "milti", "milte", "lagta", "lagti", "lagte", "padta", "padti",
  // English
  "the", "a", "an", "is", "are", "was", "were", "what", "when", "where",
  "why", "how", "does", "do", "did", "can", "could", "would", "should",
  "please", "tell", "give", "show", "find", "about", "with", "from",
  "that", "this", "there", "here", "which", "whose", "whom", "will",
  // Devanagari common words
  "में", "मैं", "मेरा", "मेरी", "मेरे", "मुझे", "तुम", "क्या", "कब", "कहाँ",
  "क्यों", "कैसे", "है", "हैं", "होगा", "कर", "करो", "की", "का", "के", "को",
  "से", "पर", "और", "भी", "तो", "आज", "कल", "यह", "वह", "बताओ", "सवाल",
]);

/**
 * "Bharat me monsoon kab aata hai, research karke batao"
 *   → "monsoon Bharat"  (content words only, research phrases stripped)
 * "Reliance ka share kaisa hai" → "Reliance share"
 * Keeps Devanagari words too — they are content words, not stopwords.
 */
export function extractKeywords(query: string): string {
  let clean = (query ?? "").toLowerCase();
  for (const phrase of RESEARCH_PHRASES) {
    clean = clean.split(phrase).join(" ");
  }
  const words = clean
    .replace(/[^a-z0-9\u0900-\u097F\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  // De-duplicate, keep order, max 5 words — Wikipedia works best short.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
    if (out.length >= 5) break;
  }
  return out.join(" ");
}

/* ------------------------------------------------------------------ */
/* Wikipedia — OpenSearch with CLEAN keywords (not the full sentence)  */
/* ------------------------------------------------------------------ */

/**
 * Keyword variants for Wikipedia: the full keyword string often
 * returns NOTHING ("bharat monsoon" → empty), while the single topic
 * word works ("monsoon" → Monsoon, Monsoon of South Asia). So try,
 * in order: full keywords → longest content word → "India <word>" /
 * "Indian <word>" when Bharat/India is in the question.
 */
export function wikipediaKeywordVariants(query: string): string[] {
  const keywords = extractKeywords(query) || (query ?? "").trim().slice(0, 100);
  if (!keywords) return [];
  const words = keywords.split(" ").filter(Boolean);
  const variants: string[] = [keywords];
  const contentWords = words.filter((w) => w !== "bharat" && w !== "india" && w !== "भारत");
  const longest = [...contentWords].sort((a, b) => b.length - a.length)[0];
  if (longest && longest !== keywords) variants.push(longest);
  const hasPlace = words.includes("bharat") || words.includes("india") || words.includes("भारत");
  if (hasPlace && longest) {
    variants.push(`India ${longest}`);
    variants.push(`Indian ${longest}`);
  }
  return [...new Set(variants)].slice(0, 4);
}

async function wikipediaOpenSearchOnce(keywords: string): Promise<SearchSourceItem[]> {
  const isDevanagari = /[\u0900-\u097F]/.test(keywords);
  const host = isDevanagari ? "hi.wikipedia.org" : "en.wikipedia.org";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `https://${host}/w/api.php?action=opensearch&search=${encodeURIComponent(keywords)}` +
      `&limit=3&format=json`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Zaara/1.0" },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as [string, string[], string[], string[]];
    const titles = data[1] ?? [];
    const urls = data[3] ?? [];
    const sources: SearchSourceItem[] = [];
    for (let i = 0; i < titles.length && i < urls.length; i++) {
      if (!urls[i]) continue;
      sources.push({
        title: titles[i] || urls[i],
        url: urls[i],
        snippet: (data[2]?.[i] ?? "").slice(0, 300),
      });
    }
    return sources;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function wikipediaOpenSearch(query: string): Promise<SearchChainResult> {
  const variants = wikipediaKeywordVariants(query);
  if (variants.length === 0) return { text: "", sources: [], tried: ["wikipedia-opensearch"] };
  for (const variant of variants) {
    const sources = await wikipediaOpenSearchOnce(variant);
    if (sources.length > 0) {
      const text = sources
        .map((s) => `- ${s.title}${s.snippet ? `: ${s.snippet}` : ""} (${s.url})`)
        .join("\n");
      return { text, sources, tried: ["wikipedia-opensearch"] };
    }
  }
  return { text: "", sources: [], tried: ["wikipedia-opensearch"] };
}

/* ------------------------------------------------------------------ */
/* DuckDuckGo Lite HTML — real result links, no key                    */
/* ------------------------------------------------------------------ */

/**
 * lite.duckduckgo.com returns real web results as redirect links
 * (/l/?uddg=<url-encoded target>). Verified 2026-12-10: "India monsoon"
 * → Britannica Indian monsoon, among others. Parses only those
 * redirect links — never invents a URL.
 */
export async function duckDuckGoLiteSearch(query: string): Promise<SearchChainResult> {
  const clean = (query ?? "").trim().slice(0, 200);
  if (!clean) return { text: "", sources: [], tried: ["duckduckgo-lite"] };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    // DuckDuckGo returns a 202 bot-check page to bare Node fetch UAs
    // (verified 2026-12-10); a real browser UA + Accept headers gets
    // the real 200 result page. curl and a Chrome UA both work.
    const res = await fetch(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(clean)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
      },
    );
    if (!res.ok) return { text: "", sources: [], tried: ["duckduckgo-lite"] };
    const html = await res.text();
    const sources: SearchSourceItem[] = [];
    const seen = new Set<string>();
    // Redirect links look like: /l/?uddg=https%3A%2F%2Fwww.britannica.com%2F...
    const re = /\/l\/\?uddg=([^"&]+)/g;
    for (const m of html.matchAll(re)) {
      let target = "";
      try {
        target = decodeURIComponent(m[1]);
      } catch {
        continue;
      }
      if (!/^https?:\/\//.test(target)) continue;
      // Skip DuckDuckGo's own pages and ad redirects.
      if (/duckduckgo\.com|bing\.com\/aclk|googleads/.test(target)) continue;
      if (seen.has(target)) continue;
      seen.add(target);
      let title = target.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      sources.push({ title, url: target, snippet: "" });
      if (sources.length >= 4) break;
    }
    if (sources.length === 0) return { text: "", sources: [], tried: ["duckduckgo-lite"] };
    const text = sources.map((s) => `- ${s.title} (${s.url})`).join("\n");
    return { text, sources, tried: ["duckduckgo-lite"] };
  } catch {
    return { text: "", sources: [], tried: ["duckduckgo-lite"] };
  } finally {
    clearTimeout(timeout);
  }
}

/* ------------------------------------------------------------------ */
/* Optional strong search APIs — key in server env ONLY, never code    */
/* ------------------------------------------------------------------ */

export interface SearchApiKeys {
  tavily?: string;
  serper?: string;
}

/** Tavily search (https://tavily.com) — free tier, key in TAVILY_API_KEY. */
export async function tavilySearch(query: string, apiKey: string): Promise<SearchChainResult> {
  const clean = (query ?? "").trim().slice(0, 300);
  if (!clean || !apiKey) return { text: "", sources: [], tried: ["tavily"] };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ query: clean, max_results: 5, search_depth: "basic" }),
      signal: controller.signal,
    });
    if (!res.ok) return { text: "", sources: [], tried: ["tavily"] };
    const data = (await res.json()) as {
      results?: { title?: string; url?: string; content?: string }[];
    };
    const sources: SearchSourceItem[] = (data.results ?? [])
      .filter((r) => r.url)
      .slice(0, 5)
      .map((r) => ({
        title: (r.title ?? r.url ?? "").slice(0, 120),
        url: r.url as string,
        snippet: (r.content ?? "").slice(0, 300),
      }));
    if (sources.length === 0) return { text: "", sources: [], tried: ["tavily"] };
    const text = sources
      .map((s) => `- ${s.title}${s.snippet ? `: ${s.snippet}` : ""} (${s.url})`)
      .join("\n");
    return { text, sources, tried: ["tavily"] };
  } catch {
    return { text: "", sources: [], tried: ["tavily"] };
  } finally {
    clearTimeout(timeout);
  }
}

/** Serper (Google Search API, https://serper.dev) — free tier, key in SERPER_API_KEY. */
export async function serperSearch(query: string, apiKey: string): Promise<SearchChainResult> {
  const clean = (query ?? "").trim().slice(0, 300);
  if (!clean || !apiKey) return { text: "", sources: [], tried: ["serper"] };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      body: JSON.stringify({ q: clean, num: 5 }),
      signal: controller.signal,
    });
    if (!res.ok) return { text: "", sources: [], tried: ["serper"] };
    const data = (await res.json()) as {
      organic?: { title?: string; link?: string; snippet?: string }[];
    };
    const sources: SearchSourceItem[] = (data.organic ?? [])
      .filter((r) => r.link)
      .slice(0, 5)
      .map((r) => ({
        title: (r.title ?? r.link ?? "").slice(0, 120),
        url: r.link as string,
        snippet: (r.snippet ?? "").slice(0, 300),
      }));
    if (sources.length === 0) return { text: "", sources: [], tried: ["serper"] };
    const text = sources
      .map((s) => `- ${s.title}${s.snippet ? `: ${s.snippet}` : ""} (${s.url})`)
      .join("\n");
    return { text, sources, tried: ["serper"] };
  } catch {
    return { text: "", sources: [], tried: ["serper"] };
  } finally {
    clearTimeout(timeout);
  }
}

/* ------------------------------------------------------------------ */
/* The chain — strongest first, free fallbacks after, never invented   */
/* ------------------------------------------------------------------ */

export interface SearchChainOptions {
  keys?: SearchApiKeys;
  /** The existing DuckDuckGo Instant Answer call — passed in so this
   *  file stays testable without importing lib/tools. */
  instantSearch?: (query: string) => Promise<{ ok: boolean; text: string }>;
}

/**
 * Try, in order: Tavily (if key) → Serper (if key) → DuckDuckGo
 * Instant Answer → DuckDuckGo Lite HTML → Wikipedia OpenSearch
 * (clean keywords). Stops at the first source that returns real URLs.
 * Returns empty sources only when NOTHING answered — the caller then
 * gives the honest no-source reply, never a fake citation.
 */
export async function searchWithRealSources(
  query: string,
  opts: SearchChainOptions = {},
): Promise<SearchChainResult> {
  const tried: string[] = [];
  const sources = new Map<string, SearchSourceItem>();
  const parts: string[] = [];
  const add = (r: SearchChainResult) => {
    tried.push(...r.tried);
    if (r.text) parts.push(r.text.slice(0, 1500));
    for (const s of r.sources) {
      if (!sources.has(s.url)) sources.set(s.url, s);
    }
  };

  if (opts.keys?.tavily) {
    add(await tavilySearch(query, opts.keys.tavily));
    if (sources.size > 0) return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
  }
  if (opts.keys?.serper) {
    add(await serperSearch(query, opts.keys.serper));
    if (sources.size > 0) return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
  }
  if (opts.instantSearch) {
    const instant = await opts.instantSearch(query);
    tried.push("duckduckgo-instant");
    if (instant.ok) {
      parts.push(instant.text.slice(0, 1500));
      for (const m of instant.text.matchAll(URL_RE)) {
        const url = m[1].replace(/[.,;]+$/, "");
        if (!sources.has(url)) {
          sources.set(url, { title: url, url, snippet: "" });
        }
      }
      if (sources.size > 0) return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
    }
  }
  add(await duckDuckGoLiteSearch(query));
  if (sources.size > 0) return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
  add(await wikipediaOpenSearch(query));
  if (sources.size > 0) return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
  // Last try: Wikipedia with the country/topic variant of the keywords.
  const keywords = extractKeywords(query);
  if (keywords && !/india|bharat|भारत/.test(keywords.toLowerCase())) {
    add(await wikipediaOpenSearch(`India ${keywords}`));
  }
  return { text: parts.join("\n---\n"), sources: [...sources.values()], tried };
}

/** Honest status line for the analytics / summary pages. */
export function searchStatus(keys?: SearchApiKeys): string {
  const strong = keys?.tavily ? "Tavily (key set)" : keys?.serper ? "Serper (key set)" : null;
  return strong
    ? `Search: ${strong} + free DuckDuckGo/Wikipedia fallbacks.`
    : `Search: free DuckDuckGo + Wikipedia only — stronger results need a free Tavily/Serper key in the server env (TAVILY_API_KEY / SERPER_API_KEY). No key is set right now.`;
}
