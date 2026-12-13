/**
 * Zaara in-app browser power — server-side page reader.
 *
 * A plain website can never take control of the user's browser or see
 * their tabs — that is a browser security boundary, not a missing
 * feature. What IS possible: the server fetches a public page the user
 * pastes or asks to open, reads its real title/summary/links, and the
 * chat shows a preview card with the real content plus a "Browser me
 * kholo" button (the user's OWN browser opens the link in a new tab)
 * and, for YouTube, an embedded player.
 *
 * Rules:
 * - No API keys, no secrets, no logging of tokens.
 * - SSRF guards: only http/https, and private/loopback/link-local/
 *   metadata addresses are refused without ever fetching them.
 * - Never invent content: on any fetch failure the result is
 *   { ok: false, error } and the caller must say so honestly.
 * - 8s timeout, max ~500KB body — a huge or hanging page fails fast.
 *
 * No "@/..." imports, so it can be type-checked and smoke-tested alone.
 * Only fetch / URL / AbortController are used, so the pure helpers
 * (extractYouTubeId, extractUrls, detectOpenPageIntent) are safe to
 * import from client components too.
 */

export interface PageLink {
  title: string;
  href: string;
}

export interface PageVideo {
  /** YouTube video id (watch / shorts / youtu.be / embed / live). */
  videoId: string;
  /** Real video title from YouTube oEmbed (no key). */
  title?: string;
  /** Channel / author name from oEmbed. */
  author?: string;
  /** Thumbnail URL from oEmbed. */
  thumbnail?: string;
}

export interface PagePreview {
  /** The final URL that was read (after redirects). */
  url: string;
  /** Real <title> / og:title of the page. */
  title?: string;
  /** Real meta/og description, when the page has one. */
  description?: string;
  /** Plain-text excerpt of the page body, max ~3000 chars. */
  text?: string;
  /** Up to 10 real links found on the page. */
  links?: PageLink[];
  /** YouTube video info, only for YouTube video URLs. */
  video?: PageVideo;
  /** og:image, when the page has one — the rich card / reader hero. */
  image?: string;
  /** h1/h2 headings, up to 8 — the reader view's outline. */
  headings?: string[];
  /**
   * Whether the page MAY be shown in an iframe on Zaara's origin
   * (false when X-Frame-Options DENY/SAMEORIGIN or a CSP
   * frame-ancestors rule blocks it — e.g. Instagram, Google). The
   * Browser view uses this to pick live iframe vs reader view.
   */
  frameable?: boolean;
}

export type BrowseResult =
  | { ok: true; preview: PagePreview }
  | { ok: false; error: string };

const FETCH_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 500 * 1024;
const MAX_TEXT_CHARS = 3000;
const MAX_LINKS = 10;

const YOUTUBE_OEMBED = "https://www.youtube.com/oembed";

/* ------------------------------------------------------------------ */
/* URL helpers (pure — safe for client components too)                  */
/* ------------------------------------------------------------------ */

/** Pull every http(s) URL out of free text (trailing punctuation trimmed). */
export function extractUrls(text: string): string[] {
  const found = (text ?? "").match(/https?:\/\/[^\s<>"')\]]+/g) ?? [];
  return found
    .map((u) => u.replace(/[.,;:!?]+$/, "").replace(/\)+$/, ""))
    .filter((u) => u.length > 10 && u.length <= 2000);
}

/**
 * YouTube video id from watch / shorts / youtu.be / embed / live URLs.
 * Returns null for channel / playlist / search pages (no single video).
 */
export function extractYouTubeId(rawUrl: string): string | null {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  }
  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    const path = u.pathname;
    if (path === "/watch") {
      const id = u.searchParams.get("v") ?? "";
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    const short = path.match(/^\/(shorts|embed|live|v)\/([A-Za-z0-9_-]{6,20})/);
    if (short) return short[2];
  }
  return null;
}

/** True when the URL is a YouTube video page (watch / shorts / youtu.be / embed / live). */
export function isYouTubeVideoUrl(rawUrl: string): boolean {
  return extractYouTubeId(rawUrl) !== null;
}

/**
 * Canonical dedupe key for a URL: a YouTube video collapses to its
 * video id (so watch / shorts / youtu.be forms of the same video are
 * one video); anything else is its lower-cased host + path + query.
 * Used by the chat so one video never renders two preview cards even
 * when a server preview arrives without a video id.
 */
export function normalizePreviewUrl(rawUrl: string): string | null {
  const videoId = extractYouTubeId(rawUrl);
  if (videoId) return `yt:${videoId}`;
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  return `${u.protocol}//${host}${u.pathname.replace(/\/+$/, "") || "/"}${u.search}`;
}

const OPEN_WORDS = [
  // English
  "open", "check", "look", "visit", "read", "watch", "play", "this link", "this page",
  "this video", "this site", "this website",
  // Roman Hinglish / Hindi
  "kholo", "khol", "dekho", "dekh", "khol kar", "kholkar", "ye link", "is link",
  "ye page", "is page", "ye video", "is video", "ye site", "is site", "ye website",
  "is website", "website ke baare",
  "chala", "chalao", "bajao", "dikhao",
  // Devanagari Hindi
  "खोलो", "खोल", "देखो", "देख", "यह लिंक", "इस लिंक", "यह पेज", "इस पेज",
  "यह वीडियो", "इस वीडियो", "चलाओ", "दिखाओ",
];

/**
 * Bare domains typed without a scheme — "example.com", "www.youtube.com/
 * watch?v=...", "youtu.be/dQw4w9WgXcQ". Email addresses are stripped
 * first (so "mera email example@gmail.com hai" never opens a page),
 * and http(s) URLs are stripped too (extractUrls already owns those).
 * Returns the domain token as typed, without a scheme.
 */
/**
 * Real TLDs a bare domain may end with. FIX (live failure 2026-12-12):
 * ANY alphabetic ending used to count, so the code name "math.exp" in
 * a correction message ("import math bhool gayi, math.exp chalega
 * nahi, dekho aur theek karo") was treated as a website and Zaara
 * answered "this link could not be opened" instead of answering.
 * Code identifiers are not domains: only known TLDs pass, and known
 * code modules (math.exp, np.arange, plt.show, os.path…) never do.
 */
const KNOWN_TLDS = new Set([
  "com", "org", "net", "in", "io", "ai", "co", "edu", "gov", "info", "me",
  "tv", "app", "dev", "xyz", "site", "online", "store", "blog", "news",
  "tech", "us", "uk", "de", "jp", "au", "ca", "fr", "it", "es", "nl", "br",
  "ru", "cn", "kr", "id", "pk", "bd", "np", "lk", "ae", "sa", "qa", "kw",
  "sg", "my", "th", "vn", "ph", "ng", "za", "ke", "eg", "tr", "pl", "se",
  "no", "dk", "fi", "ch", "at", "be", "nz", "ie", "pt", "gr", "cz", "hu",
  "ro", "il", "ar", "cl", "pe", "ve", "mx", "co", "gg", "ly", "to", "fm",
  "cc", "mobi", "name", "pro", "biz", "mil", "int", "jobs", "travel",
]);
const CODE_MODULE_NAMES = new Set([
  "math", "np", "numpy", "os", "sys", "plt", "pd", "pandas", "json", "re",
  "time", "random", "datetime", "collections", "itertools", "functools",
  "pathlib", "typing", "torch", "tensorflow", "sklearn", "scipy", "cv2",
  "requests", "self", "console", "window", "document", "process", "fs",
]);

export function extractBareDomains(text: string): string[] {
  const noEmails = (text ?? "").replace(
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    " ",
  );
  const noUrls = noEmails.replace(/https?:\/\/[^\s<>"')\]]+/g, " ");
  const matches = noUrls.matchAll(
    /(?:^|[\s(])((?:www\.)?[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}(?:\/[^\s<>"')\]]*)?)/g,
  );
  const out: string[] = [];
  for (const m of matches) {
    const token = (m[1] ?? "").replace(/[.,;:!?)]+$/, "").replace(/\)+$/, "");
    if (token.length < 4 || token.length > 2000) continue;
    // Must parse as a host with a real TLD — "v1.2.3" and "file."
    // do not, "file.txt" does (and then fails honestly on fetch).
    try {
      const host = new URL(`https://${token}`).hostname.toLowerCase();
      const labels = host.split(".");
      const tld = labels[labels.length - 1] ?? "";
      if (!host.includes(".") || !KNOWN_TLDS.has(tld)) continue;
      // math.exp / np.arange / plt.show — code, never a website.
      if (CODE_MODULE_NAMES.has(labels[0] ?? "")) continue;
    } catch {
      continue;
    }
    out.push(token);
  }
  return out;
}

/**
 * Detect "open / check this link" intent in a chat message.
 * Returns the first URL when the message carries one AND either an
 * open/check word, a bare YouTube video link (pasting a video
 * usually means "watch this"), or a bare pasted link of any kind.
 *
 * FIX (live failure 2026-12-10, commit 2fc891cd): a bare
 * "https://example.com" with no open word returned null here, so
 * the chat route's deterministic browse branch never ran and the
 * message fell through to the model — which then claimed the link
 * "khul nahi raha". A pasted link IS the request: when the message
 * is essentially just one URL (the text around it is empty or very
 * short), open it. A link mentioned inside a longer message is
 * still not an open request.
 *
 * FIX2 (live failure 2026-12-10, commit 927fbe6c): the scheme-less
 * form never worked at all — "example.com" (no https://) has no
 * http(s) URL for extractUrls to find, so it fell to the model,
 * which dismissed it as a stray link ("Are re, ye kahan kho gaye
 * tum?"). Verified live: bare "https://example.com" DOES return
 * mode "browse" now, but bare "example.com" still takes the model
 * path. A bare domain is the same request — normalise it to
 * https:// and open it, with the same open-word / bare-paste rules.
 * Email addresses are never treated as links.
 */
/** Explicit "open THIS link/page" phrases — strong enough even inside
 * a longer message. A stray "dekho/check/read" inside a long
 * analytical prompt is not an open request (2026-12-12 routing fix). */
const EXPLICIT_OPEN_PHRASES = [
  "ye link kholo", "is link ko kholo", "link kholo", "open this link",
  "open this page", "open this site", "open this website", "page kholo",
  "site kholo", "website kholo", "video chalao", "play this video",
  "is page ko kholo", "ye page kholo", "browser me kholo", "browser mein kholo",
  "यह लिंक खोलो", "लिंक खोलो", "पेज खोलो",
];

export function detectOpenPageIntent(text: string): string | null {
  const lower = (text ?? "").toLowerCase();
  const explicitOpen = EXPLICIT_OPEN_PHRASES.some((w) => lower.includes(w));
  // Long framework/analysis prompts that merely MENTION a link (or a
  // code name that looks like one) must be answered, not hijacked
  // into the link opener — unless the user explicitly says open it.
  const hasOpenWord =
    OPEN_WORDS.some((w) => lower.includes(w)) &&
    ((text ?? "").length <= 280 || explicitOpen);
  const urls = extractUrls(text);
  if (urls.length > 0) {
    if (hasOpenWord) return urls[0];
    if (isYouTubeVideoUrl(urls[0])) return urls[0];
    if (urls.length === 1) {
      const rest = (text ?? "").replace(urls[0], "").replace(/https?:\/\/[^\s<>"')\]]+/g, "").trim();
      if (rest.length <= 80) return urls[0];
    }
    return null;
  }
  const bare = extractBareDomains(text);
  if (bare.length === 0) return null;
  const first = `https://${bare[0]}`;
  if (hasOpenWord) return first;
  if (isYouTubeVideoUrl(first)) return first;
  if (bare.length === 1) {
    const rest = (text ?? "").replace(bare[0], "").trim();
    if (rest.length <= 80) return first;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* SSRF guards — refuse private targets without fetching them          */
/* ------------------------------------------------------------------ */

/** True when a hostname is private/loopback/link-local/metadata — never fetch it. */
export function isBlockedHost(hostname: string): boolean {
  const host = (hostname ?? "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "metadata.google.internal") return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan")) return true;
  if (host === "::1" || host === "0.0.0.0") return true;
  // IPv4 literal: block loopback, private, link-local, CGNAT, metadata.
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10) return true; // 10/8
    if (a === 127) return true; // 127/8 loopback
    if (a === 169 && b === 254) return true; // 169.254/16 link-local + cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
    if (a === 192 && b === 168) return true; // 192.168/16
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64/10 CGNAT
  }
  // IPv6 literal: loopback, unspecified, link-local, unique-local.
  if (host.includes(":")) {
    if (host === "::1" || host === "::") return true;
    if (host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb")) return true; // fe80/10
    if (host.startsWith("fc") || host.startsWith("fd")) return true; // fc00/7 unique-local
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* HTML → plain text (small, dependency-free)                          */
/* ------------------------------------------------------------------ */

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n: string) => {
      const code = parseInt(n, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<(svg|canvas|iframe)[\s\S]*?<\/(svg|canvas|iframe)>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function metaContent(html: string, attr: string, value: string): string {
  const re = new RegExp(
    `<meta[^>]*${attr}=["']${value}["'][^>]*content=["']([^"']+)["']|<meta[^>]*content=["']([^"']+)["'][^>]*${attr}=["']${value}["']`,
    "i",
  );
  const m = html.match(re);
  return decodeEntities((m?.[1] ?? m?.[2] ?? "").trim());
}

/* ------------------------------------------------------------------ */
/* The fetch itself                                                    */
/* ------------------------------------------------------------------ */

/** Whether a page allows itself to be framed on another origin. */
export function isFrameable(headers: Headers): boolean {
  const xfo = (headers.get("x-frame-options") ?? "").toLowerCase().trim();
  if (xfo === "deny" || xfo === "sameorigin") return false;
  const csp = (headers.get("content-security-policy") ?? "").toLowerCase();
  const fa = csp.match(/frame-ancestors\s+([^;]+)/);
  if (fa) {
    const rule = fa[1];
    if (/\bnone\b/.test(rule)) return false;
    if (/\*'self'\*/.test(rule) || /'self'/.test(rule)) return false;
    // "*" or "https:" (or an explicit list containing them) allows framing.
    if (!/\*/.test(rule) && !/https:/.test(rule)) return false;
  }
  return true;
}

/** Fetch a URL's body with an 8s timeout and a ~500KB cap. */
async function fetchCapped(
  url: string,
  accept: string,
): Promise<{ ok: true; text: string; finalUrl: string; contentType: string; frameable: boolean } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    // Phase 14: follow redirects manually, re-checking every hop
    // against the SSRF blocklist — a public URL must not bounce the
    // server into a private/metadata address.
    let current = url;
    let res: Response | null = null;
    for (let hop = 0; hop <= 5; hop++) {
      const parsed = new URL(current);
      if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || isBlockedHost(parsed.hostname)) {
        return { ok: false, error: "this address is private and cannot be opened" };
      }
      res = await fetch(current, {
        headers: {
          Accept: accept,
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 Zaara/1.0",
        },
        signal: controller.signal,
        redirect: "manual",
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        current = new URL(loc, current).toString();
        continue;
      }
      break;
    }
    if (!res) return { ok: false, error: "page could not be reached" };
    if (!res.ok) {
      return { ok: false, error: `page answered ${res.status}` };
    }
    const contentType = res.headers.get("content-type") ?? "";
    const frameable = isFrameable(res.headers);
    const length = Number(res.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
      return { ok: false, error: "page is too big to read (over ~500KB)" };
    }
    if (!res.body) {
      const text = await res.text();
      return { ok: true, text: text.slice(0, MAX_BODY_BYTES), finalUrl: current, contentType, frameable };
    }
    // Stream with a hard cap — stop reading (and cancel) past ~500KB.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.length;
        if (total > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => {});
          return { ok: false, error: "page is too big to read (over ~500KB)" };
        }
        chunks.push(value);
      }
    }
    const buf = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      buf.set(c, offset);
      offset += c.length;
    }
    return { ok: true, text: new TextDecoder("utf-8").decode(buf), finalUrl: current, contentType, frameable };
  } catch (err) {
    const name = (err as { name?: string } | null)?.name;
    if (name === "AbortError") return { ok: false, error: "page took too long to load (8s timeout)" };
    return { ok: false, error: "page could not be reached" };
  } finally {
    clearTimeout(timeout);
  }
}

/** YouTube oEmbed (public, no key): real title / author / thumbnail. */
async function fetchYouTubeOembed(pageUrl: string): Promise<{ title: string; author: string; thumbnail: string } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${YOUTUBE_OEMBED}?url=${encodeURIComponent(pageUrl)}&format=json`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    if (!data.title) return null;
    return {
      title: data.title,
      author: data.author_name ?? "",
      thumbnail: data.thumbnail_url ?? "",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Read a public page: real title / description / text excerpt / links.
 * For YouTube video URLs the oEmbed title/author/thumbnail is added.
 * On ANY failure returns { ok: false, error } — never invented content.
 */
export async function fetchPage(rawUrl: string): Promise<BrowseResult> {
  const clean = (rawUrl ?? "").trim().slice(0, 2000);
  if (!clean) return { ok: false, error: "no URL given" };
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return { ok: false, error: "that does not look like a valid link" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "only http and https links can be opened" };
  }
  if (isBlockedHost(parsed.hostname)) {
    return { ok: false, error: "this address is private and cannot be opened" };
  }

  const videoId = extractYouTubeId(clean);
  if (videoId) {
    const oembed = await fetchYouTubeOembed(clean);
    if (oembed) {
      return {
        ok: true,
        preview: {
          url: clean,
          title: oembed.title,
          video: { videoId, title: oembed.title, author: oembed.author, thumbnail: oembed.thumbnail },
          image: oembed.thumbnail,
          // YouTube videos play in the nocookie embed player — the
          // Browser view uses the player, not a raw iframe.
          frameable: true,
        },
      };
    }
    // oEmbed failed (blocked / private / removed video) — say so
    // honestly instead of guessing a title from the URL.
    return { ok: false, error: "YouTube did not share this video's details — it may be private, removed, or blocked" };
  }

  // Instagram — LIVE FIX 2026-12-11: an Instagram reel used to fail
  // with the misleading "page is too big to read (over ~500KB)".
  // The size was never the real reason: Instagram serves a huge
  // login-walled page to any server fetch, so it cannot be read
  // server-side at all — and Instagram's oEmbed needs a Facebook app
  // token, which Zaara does not have. Say that plainly instead of
  // blaming the size, and point at the ways that DO work (the Chrome
  // extension reading the open tab, or "Browser me kholo").
  // The "INSTAGRAM:" prefix lets the chat route answer with a
  // dedicated reply instead of the generic "send the link again".
  const host = parsed.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return {
      ok: false,
      error:
        "INSTAGRAM: Instagram apne pages ko login ke bina padhne nahi deta, isliye main is link ko server se nahi khol sakti — dobara bhejne se bhi nahi khulega. Chrome extension se khula hua Instagram tab padh sakti hun, ya 'Browser me kholo' se tum khud dekh lo.",
    };
  }

  const fetched = await fetchCapped(clean, "text/html,application/xhtml+xml");
  if (!fetched.ok) return { ok: false, error: fetched.error };
  if (fetched.contentType && !/text\/html|application\/xhtml/i.test(fetched.contentType)) {
    return { ok: false, error: "this link is not a web page I can read" };
  }
  const html = fetched.text;

  const titleMatch = html.match(/<title[^>]*>([\s\S]{1,300})<\/title>/i);
  const title =
    decodeEntities((titleMatch?.[1] ?? "").replace(/\s+/g, " ").trim()) ||
    metaContent(html, "property", "og:title") ||
    undefined;
  const description =
    metaContent(html, "name", "description") ||
    metaContent(html, "property", "og:description") ||
    undefined;
  const ogImageRaw = metaContent(html, "property", "og:image") || undefined;
  const image = ogImageRaw
    ? (() => {
        try {
          return new URL(ogImageRaw, fetched.finalUrl).toString();
        } catch {
          return undefined;
        }
      })()
    : undefined;

  // Headings (h1/h2) — the reader view's outline.
  const headings: string[] = [];
  const headingRe = /<h[12][^>]*>([\s\S]{1,200}?)<\/h[12]>/gi;
  let hm: RegExpExecArray | null;
  while (headings.length < 8 && (hm = headingRe.exec(html)) !== null) {
    const h = htmlToText(hm[1] ?? "").slice(0, 120);
    if (h && !headings.includes(h)) headings.push(h);
  }

  // Links first (from the raw HTML, before tags are stripped).
  const links: PageLink[] = [];
  const seen = new Set<string>();
  const linkRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]{1,200}?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while (links.length < MAX_LINKS && (m = linkRe.exec(html)) !== null) {
    const hrefRaw = (m[1] ?? "").trim();
    if (!hrefRaw || hrefRaw.startsWith("#") || hrefRaw.startsWith("javascript:") || hrefRaw.startsWith("mailto:")) continue;
    let href: string;
    try {
      href = new URL(hrefRaw, fetched.finalUrl).toString();
    } catch {
      continue;
    }
    if (!href.startsWith("http://") && !href.startsWith("https://")) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    const linkTitle = htmlToText(m[2] ?? "").slice(0, 80);
    if (!linkTitle) continue;
    links.push({ title: linkTitle, href });
  }

  const text = htmlToText(html).slice(0, MAX_TEXT_CHARS) || undefined;
  if (!title && !text) {
    return { ok: false, error: "the page loaded but I could not read any text from it" };
  }
  return {
    ok: true,
    preview: {
      url: fetched.finalUrl,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(text ? { text } : {}),
      ...(links.length ? { links } : {}),
      ...(image ? { image } : {}),
      ...(headings.length ? { headings } : {}),
      frameable: fetched.frameable,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Super-Brain browser brain (2026-12-12): multi-page reading,        */
/* structured extraction, compare — still only what was really read.  */
/* ------------------------------------------------------------------ */

/**
 * Every page the user asked to open/read/compare in one message
 * (max 3). Returns [] when there is no real URL/domain or no
 * open/read/compare intent — a non-link message NEVER triggers
 * the link opener.
 */
export function extractOpenPageUrls(text: string): string[] {
  const lower = (text ?? "").toLowerCase();
  const urls = extractUrls(text);
  const bare = extractBareDomains(text).map((d) => `https://${d}`);
  const all = [...urls, ...bare.filter((b) => !urls.includes(b))];
  if (all.length === 0) return [];
  const wantsOpen =
    EXPLICIT_OPEN_PHRASES.some((w) => lower.includes(w)) ||
    /compare|tulna|mukabla|dono|padho|read|summar|kholo|open|dekho|check/.test(lower) ||
    (text ?? "").replace(/https?:\/\/[^\s<>"')\]]+/g, "").trim().length <= 80;
  if (!wantsOpen) return [];
  if ((text ?? "").length > 600 && !EXPLICIT_OPEN_PHRASES.some((w) => lower.includes(w)) && !/compare|tulna/.test(lower)) {
    return [];
  }
  return [...new Set(all)].slice(0, 3);
}

/** "ye site kholo / iske baare me padho" with NO link — search-to-open. */
export function detectSearchToOpenIntent(text: string): string | null {
  const raw = (text ?? "").trim();
  if (!raw || raw.length > 220) return null;
  if (extractUrls(raw).length || extractBareDomains(raw).length) return null;
  const lower = raw.toLowerCase();
  const wants =
    /(site|website|page|webpage)\b[^.]{0,40}\b(kholo|padho|open|read|dikhao)/.test(lower) ||
    /\b(kholo|padho|open|read)\b[^.]{0,40}\b(site|website|page)\b/.test(lower) ||
    /iske baare me padho|is ke baare mein padho|about this site/.test(lower);
  if (!wants) return null;
  const query = raw
    .replace(/\b(zaara|please|site|website|page|webpage|kholo|khol|padho|open|read|dikhao|iske|baare|me|mein|about|this|the|ye|yeh|is)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return query.length >= 3 ? query : null;
}

export interface StructuredPageInfo {
  /** Prices exactly as visible in the read text (₹ / Rs / $ amounts). */
  prices: string[];
  headings: string[];
  linkCount: number;
  wordCount: number;
}

/** Extract only what is visibly there — prices, headings, links. */
export function extractStructuredInfo(preview: PagePreview): StructuredPageInfo {
  const text = `${preview.description ?? ""} ${preview.text ?? ""}`;
  const prices = [
    ...new Set(
      (text.match(/(?:₹|Rs\.?|INR|\$)\s?\d[\d,]*(?:\.\d{1,2})?/g) ?? []).map((p) => p.trim().replace(/,+$/, "")),
    ),
  ].slice(0, 8);
  return {
    prices,
    headings: (preview.headings ?? []).slice(0, 8),
    linkCount: preview.links?.length ?? 0,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

/** Model-ready context block from a page she actually read. */
export function pageAnswerContext(preview: PagePreview): string {
  const info = extractStructuredInfo(preview);
  const lines = [
    `Page read: ${preview.url}`,
    preview.title ? `Title: ${preview.title}` : "",
    preview.description ? `Description: ${preview.description}` : "",
    info.headings.length ? `Headings: ${info.headings.join(" | ")}` : "",
    info.prices.length ? `Prices visible on page: ${info.prices.join(", ")}` : "",
    preview.links?.length
      ? `Links on page: ${preview.links.slice(0, 6).map((l) => `${l.title} (${l.href})`).join("; ")}`
      : "",
    preview.video
      ? `YouTube video: "${preview.video.title ?? ""}" by ${preview.video.author ?? "unknown channel"} (metadata only — no transcript was read, never claim one)`
      : "",
    preview.text ? `Text excerpt: ${preview.text.slice(0, 2200)}` : "",
  ].filter(Boolean);
  return lines.join("\n");
}

export interface MultiPageResult {
  pages: PagePreview[];
  failures: { url: string; error: string }[];
}

/** Read up to 3 pages in parallel; failures stay honest, never guessed. */
export async function fetchPages(urls: string[]): Promise<MultiPageResult> {
  const unique = [...new Set(urls)].slice(0, 3);
  const settled = await Promise.all(
    unique.map(async (url) => ({ url, result: await fetchPage(url) })),
  );
  const pages: PagePreview[] = [];
  const failures: { url: string; error: string }[] = [];
  for (const { url, result } of settled) {
    if (result.ok) pages.push(result.preview);
    else failures.push({ url, error: result.error });
  }
  return { pages, failures };
}
