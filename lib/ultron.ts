import type { Locale } from "@/lib/types";
import { firstNameOf } from "@/lib/names";
/**
 * Zaara Ultron-style powers — YouTube, Meetings/Calendar, Calls,
 * Stocks — built on the web stack Zaara already has (Groq + free web
 * search). No new API key, no Google login, no real phone calls, no
 * voice cloning, no trading.
 *
 * What is REAL vs STUB — read this before promising anything:
 * - YouTube: REAL web search for a video/channel (title + public
 *   description + link). STUB/limited: Zaara cannot watch a video or
 *   read its transcript — there is no YouTube API key. She says so.
 * - Meetings: REAL local schedule — a meeting the user states is saved
 *   as a dated fact on their own device (same store as plans) and
 *   appears in the Morning Digest. STUB: no Google Calendar OAuth,
 *   no invite sending, no sync — that is owner-only later.
 * - Calls: REAL in-app voice/call UI that already exists (ChatBox
 *   call mode, camera + mic + spoken greeting). IMPROVED here: the
 *   call greeting now uses the user's name and "welcome back" when
 *   they have chatted before. No real phone calls, ever.
 * - Stocks: REAL web summary of a public market/index/share price.
 *   NO buy/sell recommendation, NO trading, NO personal advice — every
 *   stock answer carries the "ye salah nahi hai" disclaimer.
 *
 * This file has no "@/..." imports, so it can be type-checked and
 * smoke-tested on its own.
 */

export type UltronIntent = "youtube" | "stocks" | "meeting" | "digest" | "call" | null;

/** The disclaimer every stock answer must carry — never drop it. */
export const STOCK_DISCLAIMER_HI =
  "Ye salah nahi hai — main koi financial advisor nahi hoon, aur ye khareedne ya bechne ki salah nahi hai. Koi bhi paisa lagane se pehle khud jaanch lein ya ek licensed advisor se baat karein.";
export const STOCK_DISCLAIMER_EN =
  "This is not advice — I am not a financial advisor, and this is not a buy or sell recommendation. Before investing any money, check for yourself or talk to a licensed advisor.";

export function stockDisclaimer(locale: Locale): string {
  return locale === "hi" ? STOCK_DISCLAIMER_HI : STOCK_DISCLAIMER_EN;
}

/**
 * Server-side disclaimer enforcement (FIX, live failure 2026-12-10):
 * a stock answer must NEVER leave without the disclaimer — even on a
 * failure / market-closed reply, and even if the model dropped it.
 * Appends the disclaimer when it is not already in the reply.
 */
export function ensureStockDisclaimer(reply: string, locale: Locale): string {
  const clean = (reply ?? "").trim();
  const lower = clean.toLowerCase();
  if (
    lower.includes("salah nahi hai") ||
    lower.includes("not a financial advisor") ||
    lower.includes("not financial advice")
  ) {
    return clean;
  }
  return `${clean}\n\n${stockDisclaimer(locale)}`;
}

/* ------------------------------------------------------------------ */
/* Intent detection                                                    */
/* ------------------------------------------------------------------ */

const YOUTUBE_WORDS = ["youtube", "youtu.be", "youtube par", "youtube pe", "youtuber", "channel"];
const STOCK_WORDS = [
  "stock", "stocks", "share", "shares", "sensex", "nifty", "bazaar", "market",
  "share price", "stock price", "share kaisa", "ka share", "share market",
  "stock market", "bse", "nse", "शेयर", "स्टॉक", "सेंसेक्स", "निफ्टी",
];
const MEETING_WORDS = [
  "meeting", "meetin", "appointment", "calendar", "कैलेंडर", "मीटिंग",
  "meeting hai", "meeting hain",
];
const DIGEST_WORDS = [
  "good morning", "morning digest", "morning briefing", "subah ki briefing",
  "subah ka briefing", "aaj ka plan", "aaj kya hai", "aaj ki yojana",
  "morning summary", "aaj subah",
];
const CALL_WORDS = ["call karo", "call lagao", "phone karo", "call kar do", "call me", "mujhe call karo"];

/** Which Ultron power (if any) this message is asking for. */
export function detectUltronIntent(text: string): UltronIntent {
  const lower = (text ?? "").toLowerCase();
  if (!lower.trim()) return null;
  if (DIGEST_WORDS.some((w) => lower.includes(w))) return "digest";
  if (YOUTUBE_WORDS.some((w) => lower.includes(w))) return "youtube";
  if (STOCK_WORDS.some((w) => lower.includes(w))) return "stocks";
  if (MEETING_WORDS.some((w) => lower.includes(w))) return "meeting";
  if (CALL_WORDS.some((w) => lower.includes(w))) return "call";
  return null;
}

/* ------------------------------------------------------------------ */
/* YouTube — search only (no API key, cannot watch a video)            */
/* ------------------------------------------------------------------ */

export interface YoutubeQuery {
  /** A youtube.com / youtu.be URL the user pasted, if any. */
  videoUrl?: string;
  /** Search topic, without the URL. */
  topic: string;
}

export function parseYoutubeQuery(text: string): YoutubeQuery {
  const urlMatch = (text ?? "").match(/https?:\/\/(?:www\.)?(?:youtube\.com\/\S+|youtu\.be\/\S+)/i);
  const videoUrl = urlMatch ? urlMatch[0].replace(/[.,!?]+$/, "") : undefined;
  const topic = (text ?? "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return { videoUrl, topic };
}

/* ------------------------------------------------------------------ */
/* Meetings — parse a stated meeting into a dated local fact           */
/* ------------------------------------------------------------------ */

export interface MeetingFact {
  key: string;
  value: string;
  /** "2026-12-10 7" style label for the digest. */
  when: string;
}

const DATE_WORD_DAYS: Record<string, number> = {
  aaj: 0,
  today: 0,
  आज: 0,
  kal: 1,
  tomorrow: 1,
  कल: 1,
  parso: 2,
  परसों: 2,
};

function localDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Parse "kal 11 baje Sharma ji se meeting hai" into a dated fact.
 * Returns null when there is no meeting word, no date word, or no
 * time — a vague "meeting hai" with no when is not saved as a fact.
 * The fact is saved by the caller into the on-device store (same as
 * plans); nothing is sent to Google Calendar — no OAuth here.
 */
export function parseMeeting(text: string, toldDate = new Date()): MeetingFact | null {
  const sentence = (text ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  if (!sentence) return null;
  if (!MEETING_WORDS.some((w) => sentence.toLowerCase().includes(w))) return null;
  const dateWord = Object.keys(DATE_WORD_DAYS).find((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(sentence),
  );
  if (!dateWord) return null;
  const timeMatch = sentence.match(/(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm|o'clock|बजे)?/i);
  if (!timeMatch) return null;
  const days = DATE_WORD_DAYS[dateWord.toLowerCase()] ?? 0;
  const target = new Date(toldDate.getFullYear(), toldDate.getMonth(), toldDate.getDate() + days);
  const dateStr = localDateString(target);
  const hour = timeMatch[1];
  const min = timeMatch[2] ? `-${timeMatch[2]}` : "";
  return {
    key: `meeting:${dateStr}-${hour}${min}`,
    value: `${sentence} (told on ${localDateString(toldDate)})`,
    when: `${dateStr} ${hour}${timeMatch[2] ? `:${timeMatch[2]}` : ""}`,
  };
}

/* ------------------------------------------------------------------ */
/* Morning Digest — text-only, from on-device facts (no provider)      */
/* ------------------------------------------------------------------ */

export interface DigestInput {
  name?: string;
  locale: Locale;
  /** Long-term memories from earlier chats (this device only). */
  memories?: { key: string; value: string }[];
  /**
   * Self-Research update lines from this device (recent topic
   * findings, already formatted — lib/self-research.ts). Shown
   * only when fresh updates really exist; never invented here.
   */
  researchUpdates?: string[];
  now?: Date;
}

/**
 * Build the morning briefing from what Zaara already knows on this
 * device: today's plans + meetings, routines, and a couple of facts.
 * Pure function, no network, no provider — it works even offline.
 * Google Calendar / Gmail triage is owner-only later; this digest
 * says only what is on the device, never invents a meeting.
 */
export function buildMorningDigest(input: DigestInput): string {
  const now = input.now ?? new Date();
  const today = localDateString(now);
  const ist = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  const hi = input.locale === "hi";
  // First name only — the digest greeting never speaks the full name.
  const name = firstNameOf(input.name);
  const memories = input.memories ?? [];
  const todays = memories.filter(
    (m) => m.key.startsWith(`plan:${today}`) || m.key.startsWith(`meeting:${today}`),
  );
  const routines = memories.filter((m) => m.key.startsWith("routine:")).slice(0, 3);
  const others = memories
    .filter((m) => !m.key.startsWith(`plan:${today}`) && !m.key.startsWith(`meeting:${today}`) && !m.key.startsWith("routine:"))
    .slice(0, 3);

  const lines: string[] = [];
  // FIX (live failure 2026-12-10): the digest had no "Morning Digest"
  // label at all. It now STARTS with a clear heading, in both languages.
  lines.push(hi ? "🌅 Morning Digest — Subah ki Briefing" : "🌅 Morning Digest");
  lines.push(
    hi
      ? `Good morning${name ? `, ${name}` : ""}! Aaj ${ist} hai.`
      : `Good morning${name ? `, ${name}` : ""}! Today is ${ist}.`,
  );
  if (todays.length > 0) {
    lines.push(hi ? `Aaj ke plan:` : `Today's plans:`);
    for (const t of todays) lines.push(`- ${t.value}`);
  } else {
    lines.push(
      hi
        ? `Aaj ka koi plan save nahi hai — kuch plan ho to bata do, main yaad rakh lungi.`
        : `No plans saved for today — tell me a plan and I'll remember it.`,
    );
  }
  if (routines.length > 0) {
    lines.push(hi ? `Roz ki aadat:` : `Daily routines:`);
    for (const r of routines) lines.push(`- ${r.value}`);
  }
  if (others.length > 0) {
    lines.push(hi ? `Yaad rakhne wali baatein:` : `Things to remember:`);
    for (const o of others) lines.push(`- ${o.value}`);
  }
  const researchLines = (input.researchUpdates ?? [])
    .map((l) => l.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 4);
  if (researchLines.length > 0) {
    lines.push(...researchLines);
  }
  lines.push(
    hi
      ? `Aaj ka din achha ho — kuch bhi poochho, main yahin hoon. ❤️`
      : `Have a good day — ask me anything, I'm right here. ❤️`,
  );
  return lines.join("\n");
}
