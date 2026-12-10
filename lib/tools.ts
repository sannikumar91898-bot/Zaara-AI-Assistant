/**
 * Zaara tools — small, safe, server-side-only functions for the
 * orchestrator loop (Step 1, OpenJarvis OrchestratorAgent pattern).
 *
 * Rules, from the Zaara Power Plan:
 * - No shell execution, no file writes/deletes, no payments, no voice
 *   cloning. These tools only compute, recall, or fetch public web
 *   summaries. Nothing here can change anything outside the reply.
 * - No fake results: every tool says clearly when it has no answer, so
 *   the model says so honestly instead of inventing facts or citations.
 * - openPage imports only ./browse (same rule: no "@/..." aliases), so
 *   it can still be type-checked and smoke-tested on its own.
 */

import { fetchPage, type PagePreview } from "./browse";

export interface ToolResult {
  ok: boolean;
  /** Short, plain result text the model can use in its reply. */
  text: string;
}

/* ------------------------------------------------------------------ */
/* calculator — safe arithmetic, no eval() / no Function()             */
/* ------------------------------------------------------------------ */

/**
 * Evaluate a short arithmetic expression with a tiny recursive-descent
 * parser. Allowed: digits, decimal point, + - * / % ^ ( ) and spaces.
 * Anything else (letters, semicolons, quotes, backticks...) is rejected.
 * Division by zero, overflow and empty input are errors, not crashes.
 */
export function calculate(expression: string): ToolResult {
  const raw = (expression ?? "").trim().slice(0, 200);
  if (!raw) return { ok: false, text: "calculator: no expression given." };
  if (!/^[0-9+\-*/%^().\s]+$/.test(raw)) {
    return {
      ok: false,
      text: "calculator: only numbers and + - * / % ^ ( ) are allowed — no letters or other symbols.",
    };
  }

  // Tokenise: numbers (with one decimal point) and single-char operators.
  const tokens: (number | string)[] = [];
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = "";
      let dots = 0;
      while (i < raw.length && /[0-9.]/.test(raw[i])) {
        if (raw[i] === ".") dots++;
        num += raw[i];
        i++;
      }
      if (dots > 1 || num === "." || num === "") {
        return { ok: false, text: `calculator: bad number "${num}".` };
      }
      tokens.push(Number(num));
      continue;
    }
    tokens.push(ch);
    i++;
  }
  if (tokens.length === 0) {
    return { ok: false, text: "calculator: no expression given." };
  }

  // Recursive descent: expr := term (("+"|"-") term)*
  // term := factor (("*"|"/"|"%") factor)* ; factor := power ; power := unary ("^" power)?
  // unary := ("-"|"+") unary | primary ; primary := number | "(" expr ")"
  let pos = 0;
  const peek = (): number | string | undefined => tokens[pos];
  const next = (): number | string | undefined => tokens[pos++];

  function parseExpr(): number {
    let value = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const rhs = parseTerm();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }
  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = next();
      const rhs = parseFactor();
      if (op === "*") value = value * rhs;
      else if (op === "/") {
        if (rhs === 0) throw new Error("division by zero");
        value = value / rhs;
      } else {
        if (rhs === 0) throw new Error("division by zero");
        value = value % rhs;
      }
    }
    return value;
  }
  function parseFactor(): number {
    const base = parseUnary();
    if (peek() === "^") {
      next();
      const exp = parseFactor();
      const value = Math.pow(base, exp);
      if (!Number.isFinite(value)) throw new Error("result too large");
      return value;
    }
    return base;
  }
  function parseUnary(): number {
    if (peek() === "-") {
      next();
      return -parseUnary();
    }
    if (peek() === "+") {
      next();
      return parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary(): number {
    const token = next();
    if (typeof token === "number") return token;
    if (token === "(") {
      const value = parseExpr();
      if (next() !== ")") throw new Error("missing closing bracket");
      return value;
    }
    throw new Error("unexpected symbol in expression");
  }

  try {
    const value = parseExpr();
    if (pos !== tokens.length) {
      return { ok: false, text: "calculator: I could not understand that expression — check the brackets." };
    }
    if (!Number.isFinite(value)) {
      return { ok: false, text: "calculator: the result is too large to show." };
    }
    // Round away float noise (0.1 + 0.2 = 0.30000000000000004).
    const rounded = Math.round(value * 1e10) / 1e10;
    return { ok: true, text: `${raw} = ${rounded}` };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "could not calculate";
    return { ok: false, text: `calculator: ${reason}.` };
  }
}

/* ------------------------------------------------------------------ */
/* think — reasoning scratchpad (no side effect)                       */
/* ------------------------------------------------------------------ */

/**
 * The model's private reasoning note for this turn. It is stored only
 * in the per-request scratchpad the caller keeps, and returned as a
 * short acknowledgement. It never touches disk, memory or the network.
 */
export function think(note: string, scratchpad: string[]): ToolResult {
  const clean = (note ?? "").trim().slice(0, 1000);
  if (!clean) return { ok: false, text: "think: no note given." };
  scratchpad.push(clean);
  return {
    ok: true,
    text: "Noted. Keep reasoning step by step and use this note when you give the final answer.",
  };
}

/* ------------------------------------------------------------------ */
/* memory_search — search facts the user already told Zaara            */
/* ------------------------------------------------------------------ */

export interface MemoryFact {
  key: string;
  value: string;
}

export interface MemorySearchInput {
  /** Long-term facts from earlier chats (this device only). */
  memories: MemoryFact[];
  /** Recent conversation turns, so "what did I just say" can be found. */
  history?: { role: string; content: string }[];
}

/**
 * Keyword-overlap search over the user's own facts + recent history.
 * Scores by shared words (case-insensitive, words of 3+ letters).
 * Returns the top 3 matches, or an honest "no matching memory".
 * Nothing is read from disk here — the caller passes what it has.
 */
export function searchMemory(query: string, input: MemorySearchInput): ToolResult {
  const words = (query ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (words.length === 0) {
    return { ok: false, text: "memory_search: the question has no searchable words." };
  }

  const candidates: { text: string; score: number }[] = [];
  for (const m of input.memories ?? []) {
    const text = `[${m.key}] ${m.value}`;
    const lower = text.toLowerCase();
    const score = words.filter((w) => lower.includes(w)).length;
    if (score > 0) candidates.push({ text, score });
  }
  for (const turn of input.history ?? []) {
    const text = `${turn.role === "user" ? "User" : "Zaara"}: ${turn.content}`;
    const lower = text.toLowerCase();
    const score = words.filter((w) => lower.includes(w)).length;
    if (score > 0) candidates.push({ text: text.slice(0, 300), score });
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, 3);
  if (top.length === 0) {
    return {
      ok: false,
      text: "memory_search: no matching memory found — the user never told Zaara this, or it is not in this chat.",
    };
  }
  return {
    ok: true,
    text: `Matching memories (use only these — do not invent more):\n${top.map((c) => `- ${c.text}`).join("\n")}`,
  };
}

/* ------------------------------------------------------------------ */
/* openPage — open a link like a browser, honestly                     */
/* ------------------------------------------------------------------ */

export interface OpenPageResult extends ToolResult {
  /** Structured preview for the chat UI's preview card, when the page was read. */
  preview?: PagePreview;
}

/**
 * Open a link the user pasted or asked Zaara to open ("ye link kholo",
 * "YouTube kholo", "is page ko check karo"). The page is read
 * server-side through the /api/browse route when a same-origin base
 * URL is given, otherwise directly through fetchPage — the same code
 * either way. Returns the REAL title/summary/links from the fetch,
 * or an honest failure. Never invents a summary, a title, or a link.
 * This does NOT control the user's browser or see their tabs: the
 * preview card's "Browser me kholo" button opens the link in the
 * user's own browser, in a new tab.
 */
export async function openPage(url: string, browseBaseUrl?: string): Promise<OpenPageResult> {
  const clean = (url ?? "").trim().slice(0, 2000);
  if (!clean) return { ok: false, text: "open_page: no link given." };
  if (!/^https?:\/\//i.test(clean)) {
    return { ok: false, text: "open_page: only http and https links can be opened — this link does not look like one." };
  }

  // Same-origin route when the caller knows the site's own base URL;
  // direct fetch otherwise (same function, same result).
  if (browseBaseUrl) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${browseBaseUrl.replace(/\/$/, "")}/api/browse?url=${encodeURIComponent(clean)}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) {
        return { ok: false, text: `open_page: the page reader answered ${res.status} — say honestly that the page could not be opened.` };
      }
      const data = (await res.json()) as
        | { ok: true; preview: PagePreview }
        | { ok: false; error: string };
      if (!data.ok) {
        return { ok: false, text: `open_page: could not open this link — ${data.error}. Say so honestly instead of guessing what is on the page.` };
      }
      return { ok: true, text: formatPageResult(data.preview), preview: data.preview };
    } catch {
      return { ok: false, text: "open_page: the page reader could not be reached right now — say so honestly instead of guessing." };
    } finally {
      clearTimeout(timeout);
    }
  }

  const result = await fetchPage(clean);
  if (!result.ok) {
    return { ok: false, text: `open_page: could not open this link — ${result.error}. Say so honestly instead of guessing what is on the page.` };
  }
  return { ok: true, text: formatPageResult(result.preview), preview: result.preview };
}

/** One plain-text block the model can quote: real title + summary + links only. */
function formatPageResult(preview: PagePreview): string {
  const lines: string[] = [`Opened: ${preview.url}`];
  if (preview.video?.title) {
    lines.push(`YouTube video: ${preview.video.title}${preview.video.author ? ` — ${preview.video.author}` : ""}`);
  } else if (preview.title) {
    lines.push(`Title: ${preview.title}`);
  }
  if (preview.description) lines.push(`About: ${preview.description}`);
  if (preview.text) lines.push(`Page says: ${preview.text.slice(0, 800)}`);
  if (preview.links?.length) {
    lines.push("Links on the page:");
    for (const l of preview.links.slice(0, 5)) lines.push(`- ${l.title} (${l.href})`);
  }
  lines.push("Use ONLY what is above — never add a summary, title or link of your own.");
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* web_search — free DuckDuckGo Instant Answer, honest failures        */
/* ------------------------------------------------------------------ */

export interface WebSearchResult {
  ok: boolean;
  text: string;
}

/* ------------------------------------------------------------------ */
/* Ultron powers — YouTube + Stocks (both are web search, honestly)    */
/* ------------------------------------------------------------------ */

/**
 * YouTube search (no API key): searches the public web for the video
 * or channel and returns its real title/description/link. Zaara
 * CANNOT watch the video or read its transcript — the result says so.
 * Never invents a video, a summary, or a link.
 */
export async function youtubeSearch(query: string): Promise<WebSearchResult> {
  const clean = (query ?? "").trim().slice(0, 200);
  if (!clean) return { ok: false, text: "youtube_search: no video or channel to look for." };
  const result = await webSearch(`${clean} YouTube video`);
  if (!result.ok) {
    return {
      ok: false,
      text: "youtube_search: I could not search YouTube right now — say so honestly instead of guessing.",
    };
  }
  return {
    ok: true,
    text:
      `YouTube search (public web results only — I cannot watch the video itself, only search its public title and description):\n${result.text}`,
  };
}

/** The disclaimer every stock answer must carry — never drop it. */
export const STOCK_DISCLAIMER =
  "Ye salah nahi hai — main koi financial advisor nahi hoon, aur ye khareedne ya bechne ki salah nahi hai. Koi bhi paisa lagane se pehle khud jaanch lein ya ek licensed advisor se baat karein. / This is not advice — I am not a financial advisor, and this is not a buy or sell recommendation.";

/**
 * Stock / market info (no trading, no recommendation): a public web
 * summary of a share, index or market. The disclaimer is part of the
 * tool result, so the model repeats it in the reply. Never invents
 * a price — when the search finds nothing, it says so.
 */
export async function stockInfo(query: string): Promise<WebSearchResult> {
  const clean = (query ?? "").trim().slice(0, 200);
  if (!clean) return { ok: false, text: `stock_info: no share or market to look up. ${STOCK_DISCLAIMER}` };
  const result = await webSearch(`${clean} share price today`);
  if (!result.ok) {
    return {
      ok: false,
      text: `stock_info: I could not look up this share/market right now — say so honestly instead of guessing. ${STOCK_DISCLAIMER}`,
    };
  }
  return {
    ok: true,
    text: `${result.text}\n${STOCK_DISCLAIMER}`,
  };
}

/**
 * Public web summary via the DuckDuckGo Instant Answer API (no key,
 * no signup). Returns the short abstract + up to 3 related results
 * with their real URLs, or an honest failure. It never invents an
 * answer, a link, or a citation: when there is no abstract and no
 * related result, it says so and the model must say so too.
 * NOTE: this is a summary API, not full web search — for deep research
 * (Step 2) it will be replaced by a multi-hop research tool.
 */
export async function webSearch(query: string): Promise<WebSearchResult> {
  const clean = (query ?? "").trim().slice(0, 200);
  if (!clean) return { ok: false, text: "web_search: no search query given." };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}` +
      `&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Zaara/1.0" },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        text: `web_search: the search service answered ${res.status} — I could not look this up right now. Say so honestly instead of guessing.`,
      };
    }
    const data = (await res.json()) as {
      AbstractText?: string;
      AbstractURL?: string;
      RelatedTopics?: { Text?: string; FirstURL?: string; Topics?: { Text?: string; FirstURL?: string }[] }[];
    };
    const lines: string[] = [];
    const abstract = (data.AbstractText ?? "").trim();
    if (abstract) {
      lines.push(`Summary: ${abstract}`);
      if (data.AbstractURL) lines.push(`Source: ${data.AbstractURL}`);
    }
    const topics: { text: string; url: string }[] = [];
    for (const t of data.RelatedTopics ?? []) {
      if (t.Text && t.FirstURL) topics.push({ text: t.Text, url: t.FirstURL });
      for (const sub of t.Topics ?? []) {
        if (sub.Text && sub.FirstURL) topics.push({ text: sub.Text, url: sub.FirstURL });
      }
      if (topics.length >= 3) break;
    }
    for (const t of topics.slice(0, 3)) {
      lines.push(`- ${t.text} (${t.url})`);
    }
    if (lines.length === 0) {
      return {
        ok: false,
        text: "web_search: no summary found for this query — say honestly that you could not find it, do not invent an answer or a link.",
      };
    }
    return { ok: true, text: lines.join("\n") };
  } catch {
    return {
      ok: false,
      text: "web_search: the search service could not be reached right now — say so honestly instead of guessing.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
