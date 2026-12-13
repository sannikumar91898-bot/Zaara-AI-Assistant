/**
 * Zaara browser agent (free-first, 2026-12-13).
 *
 * SANNI asked for Muse-style browser power: open YouTube/web,
 * search, read, summarise. A website still cannot control the
 * user's own Chrome tabs (browser security boundary) — this agent
 * is the honest in-app version built on the existing free pieces:
 *   - lib/browse.ts  server page reader (SSRF-guarded, YouTube oEmbed)
 *   - lib/search.ts  free search chain (DuckDuckGo Lite + Wikipedia,
 *                    Tavily/Serper only if SANNI adds a key in env)
 * Commands handled deterministically (no model key needed):
 *   - "YouTube par <topic> search karo"  → real video links found on
 *     the public web + first video preview card (oEmbed metadata,
 *     never a transcript claim)
 *   - "web par <topic> search karo" / "internet par dhoondho" →
 *     real sources list + top page read + extractive summary
 *   - "<link> ka summary do"             → page read + summary
 * Safety, always: no login, no password/OTP, no payment/order, no
 * posting/commenting/liking/subscribing, no form filling — those
 * asks get a warm refusal plus the safe alternative (search/read).
 * Kids mode: unsafe topics refused gently, account actions never,
 * unknown sites pointed to a trusted adult.
 * Nothing here invents a result: empty search = honest failure.
 */

import { extractUrls, extractBareDomains, fetchPage, isYouTubeVideoUrl, type PagePreview } from "./browse";
import { searchWithRealSources, type SearchSourceItem } from "./search";

export type BrowserAgentKind = "youtube-search" | "web-search" | "summarize-url" | "unsafe-action";

export interface BrowserAgentIntent {
  kind: BrowserAgentKind;
  /** Search topic (youtube/web) or URL (summarize). */
  query: string;
  /** For unsafe-action: which action was asked (login/payment/post…). */
  action?: string;
}

/* ------------------------------------------------------------------ */
/* Unsafe browser actions — refused before anything else               */
/* ------------------------------------------------------------------ */

const UNSAFE_ACTIONS: { action: string; re: RegExp }[] = [
  { action: "login", re: /\b(login|log in|sign in|signin)\b[^.]{0,60}\b(karo|kar do|karna|mere|mera|account|site|website|youtube|gmail|instagram|facebook)\b|\b(mere|mera|my)\b[^.]{0,30}\b(account|gmail|youtube|instagram)\b[^.]{0,40}\b(login|kholo|open)\b/i },
  { action: "password", re: /\b(password|otp|pin)\b[^.]{0,50}\b(daalo|dalo|bharo|likho|enter|type|batao|do)\b|\b(daalo|dalo|bharo|enter)\b[^.]{0,30}\b(password|otp)\b/i },
  { action: "payment", re: /\b(payment|pay|paisa bhar|paise bhar|upi|card se)\b[^.]{0,50}\b(karo|kar do|kardo|bharo|bhej)\b|\b(order|book)\b[^.]{0,40}\b(kar do|kardo|karo)\b[^.]{0,40}\b(amazon|flipkart|site|website|online)\b|\b(amazon|flipkart|meesho)\b[^.]{0,50}\b(order|kharid|buy)\b/i },
  // comment/like/subscribe only — upload/post stays with Zaara's own
  // connected-account publish flow (explicit confirmation there).
  { action: "post", re: /\b(youtube|instagram|facebook|site|website|page)\b[^.]{0,60}\b(comment|like|subscribe)\b[^.]{0,30}\b(karo|kar do|kardo)\b|\b(comment|like|subscribe)\b[^.]{0,40}\b(kar do|kardo|karo)\b/i },
  { action: "form", re: /\b(form|application)\b[^.]{0,40}\b(bhar do|bharo|fill|submit)\b/i },
];

/** True when the ask is an account/payment/posting browser action. */
export function detectUnsafeBrowserAction(text: string): string | null {
  const raw = (text ?? "").trim();
  if (!raw || raw.length > 400) return null;
  for (const { action, re } of UNSAFE_ACTIONS) {
    if (re.test(raw)) return action;
  }
  return null;
}

export function unsafeBrowserReply(action: string, hi: boolean, kids: boolean): string {
  if (kids) {
    return hi
      ? "Ye kaam main nahi kar sakti — login, password, paisa ya post karna bado ke saath hi hota hai. Koi bade ko bula lo, main tab tak tumhe kuch achha search karke dikha sakti hoon. 🙂"
      : "I can't do that — login, passwords, money and posting are only with a grown-up. Call a trusted adult; meanwhile I can search and show you something nice. 🙂";
  }
  const what =
    action === "login" ? (hi ? "kisi site par login" : "log in to a site")
    : action === "password" ? (hi ? "password/OTP daalna" : "enter a password/OTP")
    : action === "payment" ? (hi ? "payment ya order" : "pay or place an order")
    : action === "post" ? (hi ? "comment/like/subscribe/post" : "comment, like, subscribe or post")
    : (hi ? "form bharna" : "fill a form");
  return hi
    ? `Maaf karo, main ${what} nahi kar sakti — ye hamesha tum khud apne haath se karo, wahi surakshit hai. Password ya OTP mujhe kabhi mat bhejna. Haan, main site/video search karke padh sakti hoon aur summary de sakti hoon — bolo kya dhoondhoon?`
    : `Sorry, I cannot ${what} — always do that yourself, that is the safe way. Never send me a password or OTP. I can search, open and read pages/videos and summarise them — tell me what to find.`;
}

/* ------------------------------------------------------------------ */
/* Kids topic filter                                                   */
/* ------------------------------------------------------------------ */

const KIDS_UNSAFE_RE =
  /\b(adult|porn|sex|dating|alcohol|sharab|beer|wine|gambling|satta|betting|casino|cigarette|gutka|horror movie|khoon|murder video)\b/i;

export function kidsUnsafeTopic(query: string): boolean {
  return KIDS_UNSAFE_RE.test(query ?? "");
}

export function kidsUnsafeReply(hi: boolean): string {
  return hi
    ? "Ye topic bachon ke liye theek nahi hai, isliye main ye search nahi karungi. Koi bade se poochh lo — ya bolo, main tumhe jaanwar, taare, baarish ya school ki mazedaar baat search karke dikhati hoon. 🙂"
    : "That topic is not right for kids, so I won't search it. Ask a grown-up — or tell me, and I'll search something fun about animals, stars, rain or school. 🙂";
}

/* ------------------------------------------------------------------ */
/* Intent detection                                                    */
/* ------------------------------------------------------------------ */

const FILLER_RE =
  /\b(zaara|please|kripya|youtube|yt|web|internet|online|google|par|pe|mein|me|search|khoj|dhoondho|dhundho|dhoondh|find|karo|kar|karke|dikhao|batao|video|videos|channel|ke|ka|ki|baare|bare|about|for|the|a|an|mujhe|tum|aap)\b/gi;

function cleanQuery(raw: string): string {
  return raw.toLowerCase().replace(FILLER_RE, " ").replace(/\s+/g, " ").trim();
}

/**
 * Detect a browser-agent command. Returns null for ordinary talk —
 * a topic alone ("monsoon kya hai") never hijacks into search, and
 * a pasted link stays with the existing open-page branch unless a
 * summary is explicitly asked.
 */
export function detectBrowserAgentIntent(text: string): BrowserAgentIntent | null {
  const raw = (text ?? "").trim();
  if (!raw || raw.length > 300) return null;
  const lower = raw.toLowerCase();

  const unsafe = detectUnsafeBrowserAction(raw);
  if (unsafe) return { kind: "unsafe-action", query: "", action: unsafe };

  const urls = extractUrls(raw);
  const bare = extractBareDomains(raw);
  const wantsSummary = /\b(summary|summarize|summarise|saransh|saar|short me batao|mukhtasar)\b/.test(lower);
  if (wantsSummary && (urls.length || bare.length)) {
    return { kind: "summarize-url", query: urls[0] ?? `https://${bare[0]}` };
  }
  if (urls.length || bare.length) return null; // link → open-page branch

  const wantsSearch = /\b(search|khoj|dhoondho|dhundho|dhoondh)\b/.test(lower);
  const isYouTube = /\b(youtube|yt)\b/.test(lower);
  if (isYouTube && (wantsSearch || /\b(dikhao|chalao|video|channel)\b/.test(lower))) {
    const q = cleanQuery(raw);
    if (q.length >= 2) return { kind: "youtube-search", query: q };
    return null;
  }
  const isWeb = /\b(web|internet|online|google)\b/.test(lower);
  if (isWeb && wantsSearch) {
    const q = cleanQuery(raw);
    if (q.length >= 2) return { kind: "web-search", query: q };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Extractive summary — only sentences really on the page              */
/* ------------------------------------------------------------------ */

/** First real sentences of the read text; never invented wording. */
export function extractiveSummary(preview: PagePreview, maxSentences = 4): string {
  const base = (preview.description ?? "").trim();
  const text = (preview.text ?? "").replace(/\s+/g, " ").trim();
  const sentences = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 320 && !/cookie|subscribe|sign in|log in/i.test(s));
  const picked: string[] = [];
  if (base) picked.push(base.slice(0, 300));
  for (const s of sentences) {
    if (picked.length >= maxSentences) break;
    if (!picked.some((p) => p.includes(s.slice(0, 40)))) picked.push(s);
  }
  return picked.join(" ").slice(0, 900);
}

/* ------------------------------------------------------------------ */
/* Running the agent (server side)                                     */
/* ------------------------------------------------------------------ */

export interface BrowserAgentResult {
  reply: string;
  sources: { title: string; url: string }[];
  pagePreview?: PagePreview;
}

interface RunOptions {
  hi: boolean;
  kids: boolean;
  keys?: { tavily?: string; serper?: string };
}

function sourceLines(sources: SearchSourceItem[], hi: boolean): string {
  return sources
    .slice(0, 5)
    .map((s, i) => `${i + 1}. ${s.title}${s.snippet ? ` — ${s.snippet.slice(0, 140)}` : ""}\n   ${s.url}`)
    .join("\n");
}

export async function runBrowserAgent(
  intent: BrowserAgentIntent,
  opts: RunOptions,
): Promise<BrowserAgentResult> {
  const { hi, kids } = opts;

  if (intent.kind === "unsafe-action") {
    return { reply: unsafeBrowserReply(intent.action ?? "login", hi, kids), sources: [] };
  }
  if (kids && kidsUnsafeTopic(intent.query)) {
    return { reply: kidsUnsafeReply(hi), sources: [] };
  }

  if (intent.kind === "summarize-url") {
    const page = await fetchPage(intent.query);
    if (!page.ok) {
      return {
        reply: hi
          ? `Maaf karo, ye link khul nahi paya — ${page.error}. Main andaze se summary nahi banaungi.`
          : `Sorry, this link could not be opened — ${page.error}. I will not invent a summary.`,
        sources: [],
      };
    }
    const p = page.preview;
    const summary = p.video
      ? hi
        ? "Ye YouTube video hai — title/channel ki jaankari mili hai, transcript maine nahi padha, isliye video ke andar ki baat ka daava nahi karungi. Video yahin chala sakte ho."
        : "This is a YouTube video — I have its title/channel metadata, not a transcript, so I won't claim what's inside. You can play it right here."
      : extractiveSummary(p);
    return {
      reply: `🔗 ${p.video?.title ?? p.title ?? p.url}\n${summary}\n\n${hi ? "Source" : "Source"}: ${p.url}`,
      sources: [{ title: p.video?.title ?? p.title ?? p.url, url: p.url }],
      pagePreview: p,
    };
  }

  if (intent.kind === "youtube-search") {
    const found = await searchWithRealSources(`${intent.query} site:youtube.com`, { keys: opts.keys }).catch(() => null);
    const rawVideos = (found?.sources ?? []).filter((s) => isYouTubeVideoUrl(s.url)).slice(0, 4);
    // Real titles via oEmbed (metadata only) — search engines often
    // give just "youtube.com" as the title.
    const videos: SearchSourceItem[] = await Promise.all(
      rawVideos.map(async (s) => {
        const page = await fetchPage(s.url).catch(() => null);
        const title = page?.ok ? page.preview.video?.title : undefined;
        const author = page?.ok ? page.preview.video?.author : undefined;
        return title ? { ...s, title: author ? `${title} — ${author}` : title } : s;
      }),
    );
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(intent.query)}`;
    if (videos.length === 0) {
      return {
        reply: hi
          ? `Maaf karo, "${intent.query}" ke video abhi search me nahi mile — main andaze se video nahi bataungi. Tum khud yahan dekh sakte ho: ${searchUrl} — ya koi video link chipka do, main yahin khol dungi.`
          : `Sorry, no videos for "${intent.query}" came up in search right now — I won't invent one. You can look here yourself: ${searchUrl} — or paste a video link and I'll open it right here.`,
        sources: [{ title: `YouTube search: ${intent.query}`, url: searchUrl }],
      };
    }
    // First real video → preview card via oEmbed (metadata only).
    let preview: PagePreview | undefined;
    const first = await fetchPage(videos[0].url).catch(() => null);
    if (first?.ok) preview = first.preview;
    const head = hi
      ? `🎬 YouTube par "${intent.query}" ke video mile:`
      : `🎬 Videos found on YouTube for "${intent.query}":`;
    const note = hi
      ? "Ye asli search result hain — main video dekh ya transcript padh nahi sakti, isliye andar ki baat ka daava nahi karungi. Pehla video yahin chala sakte ho."
      : "These are real search results — I cannot watch the video or read its transcript, so I won't claim what's inside. You can play the first one right here.";
    return {
      reply: `${head}\n${sourceLines(videos, hi)}\n\n${note}`,
      sources: videos.slice(0, 5).map((s) => ({ title: s.title, url: s.url })),
      ...(preview ? { pagePreview: preview } : {}),
    };
  }

  // web-search: real sources + read the top page + extractive summary
  const found = await searchWithRealSources(intent.query, { keys: opts.keys }).catch(() => null);
  const sources = found?.sources ?? [];
  if (sources.length === 0) {
    return {
      reply: hi
        ? `Maaf karo, "${intent.query}" par abhi koi bharosemand source nahi mila — main andaze se jawab nahi dungi. Thodi der me phir poochhna, ya koi link bhej do, main padh lungi.`
        : `Sorry, no reliable source for "${intent.query}" came up right now — I won't answer by guessing. Ask again in a bit, or send a link and I'll read it.`,
      sources: [],
    };
  }
  let preview: PagePreview | undefined;
  let summary = "";
  // Read the first readable page (a video result has no page text —
  // move to the next real source instead of summarising nothing).
  for (const src of sources.slice(0, 3)) {
    const page = await fetchPage(src.url).catch(() => null);
    if (!page?.ok) continue;
    if (!preview) preview = page.preview;
    summary = extractiveSummary(page.preview, 3);
    if (summary) {
      preview = page.preview;
      break;
    }
  }
  const head = hi ? `🌐 "${intent.query}" — ye mila:` : `🌐 "${intent.query}" — here's what I found:`;
  const parts = [head, sourceLines(sources, hi)];
  if (summary) {
    parts.push(hi ? `Pehle page ka saar:\n${summary}` : `Summary of the first page:\n${summary}`);
  }
  parts.push(
    hi
      ? "Upar ke link asli source hain — kisi par aur poochho, main padh kar bata dungi."
      : "The links above are the real sources — ask about any of them and I'll read it for you.",
  );
  return {
    reply: parts.join("\n\n"),
    sources: sources.slice(0, 5).map((s) => ({ title: s.title, url: s.url })),
    ...(preview ? { pagePreview: preview } : {}),
  };
}
