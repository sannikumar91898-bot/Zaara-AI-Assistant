/**
 * NASA API integration (2026-12-13, SANNI's own NASA developer key).
 *
 * SERVER ONLY. The key lives in the Vercel environment variable
 * NASA_API_KEY and is read here, on the server, at request time.
 * It is never sent to the browser, never logged, never put in a
 * reply, and only ever sent to api.nasa.gov itself. SANNI adds it
 * himself in Vercel — never in chat.
 *
 * Live doors (all real NASA data, honest failure, nothing invented):
 *  - APOD   "aaj ki NASA photo"      api.nasa.gov/planetary/apod, with
 *           retry/backoff and the public science.nasa.gov APOD feed
 *           as fallback when api.nasa.gov is down (503/timeout)
 *  - NeoWs  "asteroid paas aa raha"  api.nasa.gov/neo/rest/v1/feed
 *  - DONKI  "space weather"          api.nasa.gov/DONKI/notifications
 *  - EONET  "earth events"           eonet.gsfc.nasa.gov (no key sent)
 *
 * Rate-limit respect: NASA allows 1,000 requests/hour per key.
 * Replies are cached in memory (APOD 6h, NeoWs 3h, DONKI/EONET 1h)
 * so a busy chat cannot burn the quota, and when NASA reports a
 * low X-RateLimit-Remaining we serve the cache and say so.
 *
 * Honesty rules: an asteroid on the list is a tracked object passing
 * at a stated distance, not a danger announcement; space-weather
 * notes are NASA's own words, shortened; a candidate is never a
 * discovery. Kids mode gets the same facts in a calm, wonder-first
 * frame — no fear, ever.
 *
 * No "@/": imports — type-checkable and smoke-testable alone.
 */

import type { Locale } from "./types";
import {
  detectNasaCommand,
  formatNasaGuideReply,
  type NasaCommand,
  type NasaGuideKind,
  type NasaKind,
} from "./nasa-intent";

// Detection lives in lib/nasa-intent.ts (pure, client-safe) so the
// chat UI and fal/image intent can honour NASA priority too.
// Re-exported here so existing server imports keep working.
export { detectNasaCommand, formatNasaGuideReply };
export type { NasaCommand, NasaGuideKind, NasaKind };

/** Boolean only — the value itself never leaves the server. */
export function nasaConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.NASA_API_KEY && env.NASA_API_KEY.trim().length >= 10);
}

export interface NasaResult {
  ok: boolean;
  kind: NasaKind;
  source: string;
  sourceUrl: string;
  fetchedAt: string;
  cached: boolean;
  /** Sanitised reason on failure — never contains the key or its URL. */
  error?: string;
  /** True when NASA_API_KEY is missing on the server. */
  noKey?: boolean;
  data: Record<string, unknown> | null;
}

const SOURCE: Record<NasaKind, { name: string; url: string; ttlMs: number }> = {
  apod: { name: "NASA APOD (Astronomy Picture of the Day)", url: "https://apod.nasa.gov/apod/astropix.html", ttlMs: 6 * 3600_000 },
  neows: { name: "NASA NeoWs (Near Earth Object Web Service)", url: "https://cneos.jpl.nasa.gov/ca/", ttlMs: 3 * 3600_000 },
  donki: { name: "NASA DONKI (Space Weather Database)", url: "https://kauai.ccmc.gsfc.nasa.gov/DONKI/", ttlMs: 3600_000 },
  eonet: { name: "NASA EONET (Earth Observatory Natural Event Tracker)", url: "https://eonet.gsfc.nasa.gov/", ttlMs: 3600_000 },
};

const cache = new Map<NasaKind, { at: number; result: NasaResult }>();
let rateRemaining: number | null = null;

type FetchFn = typeof fetch;

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Build the upstream URL. The key is added ONLY for api.nasa.gov
 * endpoints and the returned string must never be logged or replied.
 */
export function buildNasaUrl(kind: NasaKind, key: string, now: Date = new Date()): string {
  const today = isoDate(now);
  const weekAgo = isoDate(new Date(now.getTime() - 7 * 24 * 3600_000));
  switch (kind) {
    case "apod":
      return `https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(key)}`;
    case "neows":
      return `https://api.nasa.gov/neo/rest/v1/feed?start_date=${today}&end_date=${today}&api_key=${encodeURIComponent(key)}`;
    case "donki":
      return `https://api.nasa.gov/DONKI/notifications?startDate=${weekAgo}&endDate=${today}&type=all&api_key=${encodeURIComponent(key)}`;
    case "eonet":
      // EONET is public and needs no key — do not send the key there.
      return "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=8";
  }
}

/** Strip anything that could carry the key out of an error string. */
export function sanitiseNasaError(message: string, key?: string): string {
  let out = String(message ?? "").slice(0, 200);
  if (key) out = out.split(key).join("[key]");
  out = out.replace(/api_key=[^&\s"']+/gi, "api_key=[key]");
  return out;
}

/** Public APOD feed on science.nasa.gov — no key needed or sent. */
export const APOD_FALLBACK_URL = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalise one science.nasa.gov apod-basic item (array, newest
 * first; explanation/credit carry HTML; url is the article page and
 * hdurl the image) into the same shape api.nasa.gov APOD returns,
 * so the reply formatter needs no special case. Returns null when
 * the payload has no usable picture — never invent one.
 */
export function normalizeApodBasic(json: unknown): Record<string, unknown> | null {
  const item = (Array.isArray(json) ? json[0] : json) as Record<string, unknown> | null;
  if (!item || typeof item !== "object") return null;
  const title = typeof item.title === "string" ? stripHtml(item.title) : "";
  const hdurl = typeof item.hdurl === "string" ? item.hdurl.trim() : "";
  const permalink = typeof item.permalink === "string" ? item.permalink.trim() : "";
  const pageUrl = typeof item.url === "string" ? item.url.trim() : "";
  if (!title || (!hdurl && !pageUrl)) return null;
  let explanation = stripHtml(typeof item.explanation === "string" ? item.explanation : "");
  explanation = explanation.replace(/^Explanation:\s*/i, "");
  const tomorrow = explanation.search(/Tomorrow'?s picture:/i);
  if (tomorrow > 0) explanation = explanation.slice(0, tomorrow).trim();
  const creditRaw = typeof item.copyright === "string" && item.copyright ? item.copyright : item.credit;
  return {
    title,
    date: typeof item.date === "string" ? item.date : "",
    media_type: typeof item.media_type === "string" ? item.media_type : "image",
    url: hdurl || pageUrl,
    hdurl,
    permalink: permalink || pageUrl,
    explanation,
    copyright: stripHtml(typeof creditRaw === "string" ? creditRaw : ""),
  };
}

type SleepFn = (ms: number) => Promise<void>;
const defaultSleep: SleepFn = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * One upstream door with retry + backoff on transient failure
 * (network error, timeout, HTTP 502/503/504). 429 and other 4xx are
 * NOT retried — quota/permission answers will not change in a second.
 * Returns the last response, or throws the last network error.
 */
async function fetchWithRetry(
  url: string,
  fetchFn: FetchFn,
  opts: { attempts: number; timeoutMs: number; sleep: SleepFn },
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= opts.attempts; attempt++) {
    try {
      const res = await fetchFn(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(opts.timeoutMs),
      });
      const remaining = Number(res.headers?.get?.("x-ratelimit-remaining"));
      if (Number.isFinite(remaining)) rateRemaining = remaining;
      const transient = res.status === 502 || res.status === 503 || res.status === 504;
      if (!transient || attempt === opts.attempts) return res;
    } catch (err) {
      lastErr = err;
      if (attempt === opts.attempts) throw err;
    }
    await opts.sleep(400 * 3 ** (attempt - 1)); // 400ms, then 1200ms
  }
  throw lastErr instanceof Error ? lastErr : new Error("network error");
}

export async function fetchNasa(
  kind: NasaKind,
  opts: {
    fetchFn?: FetchFn;
    env?: Record<string, string | undefined>;
    now?: Date;
    /** Test seams: instant backoff / short timeout. Production defaults apply otherwise. */
    sleepFn?: SleepFn;
    timeoutMs?: number;
  } = {},
): Promise<NasaResult> {
  const now = opts.now ?? new Date();
  const meta = SOURCE[kind];
  const base: Omit<NasaResult, "ok" | "data"> = {
    kind,
    source: meta.name,
    sourceUrl: meta.url,
    fetchedAt: now.toISOString(),
    cached: false,
  };
  const hit = cache.get(kind);
  if (hit && now.getTime() - hit.at < meta.ttlMs) {
    return { ...hit.result, cached: true };
  }
  const key = (opts.env ?? process.env).NASA_API_KEY?.trim() ?? "";
  if (kind !== "eonet" && key.length < 10) {
    return { ...base, ok: false, noKey: true, data: null, error: "NASA_API_KEY not set on the server" };
  }
  // Quota guard: NASA reports remaining requests per hour; when it
  // runs low, serve stale cache rather than burn the last requests.
  if (rateRemaining !== null && rateRemaining < 50 && hit) {
    return { ...hit.result, cached: true };
  }
  const fetchFn = opts.fetchFn ?? fetch;
  const sleep = opts.sleepFn ?? defaultSleep;
  // APOD upstream is the flaky one (503/timeout seen live): give it
  // three tries and a longer wait; other doors get two tries.
  const timeoutMs = opts.timeoutMs ?? (kind === "apod" ? 20_000 : 12_000);
  let primaryError = "";
  try {
    const res = await fetchWithRetry(buildNasaUrl(kind, key, now), fetchFn, {
      attempts: kind === "apod" ? 3 : 2,
      timeoutMs,
      sleep,
    });
    if (res.status === 429) {
      primaryError = "NASA rate limit reached for this hour";
    } else if (!res.ok) {
      primaryError = `NASA replied HTTP ${res.status}`;
    } else {
      const json = (await res.json()) as Record<string, unknown>;
      const result: NasaResult = { ...base, ok: true, data: json };
      cache.set(kind, { at: now.getTime(), result });
      return result;
    }
  } catch (err) {
    primaryError = sanitiseNasaError(err instanceof Error ? err.message : "network error", key);
  }

  // APOD second door: the public science.nasa.gov feed (no key sent).
  // Only real NASA data from there — normalised, never invented.
  if (kind === "apod") {
    try {
      const res = await fetchWithRetry(APOD_FALLBACK_URL, fetchFn, { attempts: 2, timeoutMs, sleep });
      if (res.ok) {
        const data = normalizeApodBasic(await res.json());
        if (data) {
          const result: NasaResult = {
            ...base,
            ok: true,
            data,
            source: "NASA APOD (science.nasa.gov)",
            sourceUrl: "https://science.nasa.gov/apod/",
          };
          cache.set(kind, { at: now.getTime(), result });
          return result;
        }
      }
      primaryError = `${primaryError}; science.nasa.gov APOD feed replied HTTP ${res.status}`;
    } catch (err) {
      const fb = sanitiseNasaError(err instanceof Error ? err.message : "network error", key);
      primaryError = `${primaryError}; science.nasa.gov APOD feed: ${fb}`;
    }
  }

  // Stale cache beats an honest failure: yesterday's real NASA copy,
  // clearly marked cached in the reply, over no answer at all.
  if (hit) return { ...hit.result, cached: true };
  return { ...base, ok: false, data: null, error: sanitiseNasaError(primaryError, key) };
}

/** Test helper — clears the in-memory cache and quota memory. */
export function clearNasaCache(): void {
  cache.clear();
  rateRemaining = null;
}

/* ------------------------------------------------------------------ */
/* Reply formatting — warm, honest, cited. Hindi or English.           */
/* ------------------------------------------------------------------ */

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
function short(text: string, max = 420): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
}

export function formatNasaReply(result: NasaResult, locale: Locale, opts: { kids?: boolean } = {}): string {
  const hi = locale === "hi";
  const kids = Boolean(opts.kids);
  const credit = "Researcher: Sanni Thakur | Assisted by Zaara AI";
  if (!result.ok || !result.data) {
    if (result.noKey) {
      return hi
        ? `NASA ki live jaankari ke liye server par NASA_API_KEY chahiye, jo abhi Vercel me nahi rakhi hai. Sanni, apni NASA key Vercel ke Environment Variables me NASA_API_KEY naam se khud daal do — chat me kabhi mat bhejna. Uske baad main asli NASA photo, asteroid aur space weather laa dungi.\nSource: ${result.source} — ${result.sourceUrl}\n${credit}`
        : `Live NASA data needs NASA_API_KEY on the server, and it is not set in Vercel yet. Sanni, add your NASA key yourself in Vercel Environment Variables as NASA_API_KEY — never send it in chat. After that I can bring the real NASA photo, asteroids and space weather.\nSource: ${result.source} — ${result.sourceUrl}\n${credit}`;
    }
    return hi
      ? `Maaf karo, abhi NASA se jawab nahi aaya (${result.error ?? "network"}). Andaza nahi lagaungi — thodi der me phir poochhna.\nSource: ${result.source} — ${result.sourceUrl}\n${credit}`
      : `Sorry, NASA did not answer just now (${result.error ?? "network"}). I will not guess — ask again in a little while.\nSource: ${result.source} — ${result.sourceUrl}\n${credit}`;
  }
  const d = result.data;
  const lines: string[] = [];

  if (result.kind === "apod") {
    const title = str(d.title);
    const date = str(d.date);
    const media = str(d.media_type);
    const url = str(d.url);
    const hd = str(d.hdurl);
    const explanation = short(str(d.explanation));
    const copyright = str(d.copyright);
    lines.push(hi ? `🌌 Aaj ki NASA photo${date ? ` (${date})` : ""}: ${title}` : `🌌 Today's NASA picture${date ? ` (${date})` : ""}: ${title}`);
    if (explanation) lines.push(explanation);
    if (url) lines.push(media === "video" ? `${hi ? "Video" : "Video"}: ${url}` : `${hi ? "Photo" : "Photo"}: ${url}`);
    if (hd && hd !== url) lines.push(`HD: ${hd}`);
    const permalink = str(d.permalink);
    if (permalink && permalink !== url) lines.push(`${hi ? "Poora page" : "Full page"}: ${permalink}`);
    if (copyright) lines.push(`${hi ? "Photo credit" : "Photo credit"}: ${copyright}`);
  } else if (result.kind === "neows") {
    const byDate = (d.near_earth_objects ?? {}) as Record<string, unknown[]>;
    const all = Object.values(byDate).flat() as Record<string, unknown>[];
    const rows = all
      .map((o) => {
        const approach = ((o.close_approach_data as Record<string, unknown>[]) ?? [])[0] ?? {};
        const missKm = num((approach.miss_distance as Record<string, unknown>)?.kilometers);
        const velKph = num((approach.relative_velocity as Record<string, unknown>)?.kilometers_per_hour);
        const dia = (o.estimated_diameter as Record<string, Record<string, unknown>>)?.meters ?? {};
        return {
          name: str(o.name),
          hazard: o.is_potentially_hazardous_asteroid === true,
          missKm,
          velKph,
          diaMax: num(dia.estimated_diameter_max),
          url: str(o.nasa_jpl_url),
        };
      })
      .sort((a, b) => (a.missKm ?? Infinity) - (b.missKm ?? Infinity))
      .slice(0, 6);
    lines.push(
      hi
        ? `☄️ Aaj Dharti ke paas se guzarne wale ${all.length} asteroid NASA track kar raha hai. Sabse paas wale:`
        : `☄️ NASA is tracking ${all.length} asteroids passing near Earth today. The closest ones:`,
    );
    for (const r of rows) {
      const dist = r.missKm !== null ? `${Math.round(r.missKm).toLocaleString("en-IN")} km ${hi ? "door" : "away"}` : "";
      const size = r.diaMax !== null ? `, ~${Math.round(r.diaMax)} m` : "";
      const speed = r.velKph !== null ? `, ${Math.round(r.velKph).toLocaleString("en-IN")} km/h` : "";
      lines.push(`• ${r.name} — ${dist}${size}${speed}${r.url ? `\n  ${r.url}` : ""}`);
    }
    lines.push(
      kids
        ? hi
          ? "Ghabrana bilkul nahi — ye bahut-bahut door se guzar rahe hain, aur NASA ke scientist inpar nazar rakhte hain. 🌠"
          : "Nothing to worry about — these pass very, very far away, and NASA scientists keep watch on them. 🌠"
        : hi
          ? "Ye sab surakshit doori se guzar rahe hain — list me hona khatra nahi hota, NASA har ek ko track karta hai. 'Potentially hazardous' ka matlab sirf bada aur paas wala raasta hai, takkar ki khabar nahi."
          : "All of these pass at a safe distance — being on the list is not danger; NASA tracks every one. 'Potentially hazardous' only means large with a nearby orbit, not a collision warning.",
    );
  } else if (result.kind === "donki") {
    const items = (Array.isArray(d) ? d : ((d as Record<string, unknown>).notifications as unknown[]) ?? []) as Record<string, unknown>[];
    const recent = [...items].slice(-5).reverse();
    lines.push(
      hi
        ? `🌞 Pichhle 7 din ki space weather khabar (NASA DONKI, ${items.length} note):`
        : `🌞 Space weather from the last 7 days (NASA DONKI, ${items.length} notes):`,
    );
    if (recent.length === 0) {
      lines.push(hi ? "Is hafte koi khaas space weather note nahi aaya — Sooraj shaant hai." : "No notable space-weather notes this week — the Sun is quiet.");
    }
    for (const n of recent) {
      const when = str(n.messageIssueTime).slice(0, 16).replace("T", " ");
      const type = str(n.messageType);
      const body = short(str(n.messageBody), 260);
      lines.push(`• ${when}${type ? ` [${type}]` : ""} ${body}`);
    }
    lines.push(
      hi
        ? "Ye NASA ke apne note hain, maine chhota karke bataya hai. Aam aadmi ke liye isse koi khatra nahi hota — asar zyadatar satellite aur radio par padta hai."
        : "These are NASA's own notes, shortened by me. There is no danger to people on the ground — effects are mostly on satellites and radio.",
    );
  } else {
    const events = ((d.events as Record<string, unknown>[]) ?? []).slice(0, 8);
    lines.push(
      hi ? `🌍 Dharti par abhi chal rahi prakritik ghatnayein (NASA EONET):` : `🌍 Natural events happening on Earth right now (NASA EONET):`,
    );
    if (events.length === 0) lines.push(hi ? "Abhi koi khuli ghatna list me nahi hai." : "No open events are listed right now.");
    for (const e of events) {
      const cats = ((e.categories as Record<string, unknown>[]) ?? []).map((c) => str(c.title)).filter(Boolean).join(", ");
      const link = str(e.link);
      lines.push(`• ${str(e.title)}${cats ? ` (${cats})` : ""}${link ? `\n  ${link}` : ""}`);
    }
    lines.push(
      hi
        ? "Ye satellite se dekhi gayi asli ghatnayein hain. Apne ilaake ki khabar ke liye hamesha sthaniya prashasan aur mausam vibhag ki baat maano."
        : "These are real events seen from satellites. For your own area, always follow local administration and weather department advice.",
    );
  }

  if (result.cached) {
    lines.push(hi ? "(Ye jaankari kuch der pehle NASA se laayi thi — quota bachane ke liye wahi dikha rahi hoon.)" : "(Fetched from NASA a little earlier — showing the same copy to save quota.)");
  }
  lines.push(`Source: ${result.source} — ${result.sourceUrl}`);
  lines.push(credit);
  return lines.join("\n");
}
