/**
 * Phase 21 — Lambi Yaad / Long Memory (2026-12-13).
 *
 * Chunk + search memory, free-first and device-local: old chats are
 * summarised ON THIS DEVICE into small summary cards (title, key
 * points, keywords, importance) and recalled across sessions by
 * relevance + importance + recency. No model call, no server, no
 * fake cloud sync — summaries live in localStorage only and move to
 * another phone only through the user's own transfer code.
 *
 * Rules: kids mode never saves or recalls; deleted summaries stay
 * deleted (true deletion, empty store loses its key); stale
 * summaries are flagged, never auto-deleted; a summary is an
 * extract of what was actually said — never invented detail.
 */
import type { ChatSession } from "./types";
import { similarity } from "./memory-strength";

export const LONG_MEMORY_KEY = "zaara.long-memory.v1";
export const MAX_LONG_MEMORY = 60;
const MIN_MESSAGES = 4;

export interface LongMemorySummary {
  id: string;
  sessionId: string;
  title: string;
  /** Extractive summary: key points actually said in that chat. */
  summary: string;
  keywords: string[];
  /** 1 (light) .. 5 (khaas) — heuristic, labelled as such. */
  importance: number;
  messageCount: number;
  /** When the source chat was last updated. */
  sourceUpdatedAt: number;
  createdAt: number;
  updatedAt: number;
}

const STOP = new Set(
  "the and for with that this from have has are was were will would can could should mujhe mera meri mere tum tumhara hai hain tha thi karo karna kya kaise kab kahan kyun bhi aur lekin par se ko ka ki ke me mein ne ek do teen bahut achha theek haan nahi please batao bolo zaara bhai".split(/\s+/),
);

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

/** Split long text into overlapping chunks for keyword search. */
export function chunkText(text: string, size = 600, overlap = 80): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += size - overlap) {
    out.push(clean.slice(i, i + size));
    if (i + size >= clean.length) break;
  }
  return out;
}

export function keywordsOf(text: string, limit = 10): string[] {
  const freq = new Map<string, number>();
  for (const chunk of chunkText(text)) {
    for (const w of tokens(chunk)) freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([w]) => w);
}

const IMPORTANT =
  /(mera naam|my name|pasand|nafrat|goal|sapna|plan|parivaar|family|maa|papa|wife|husband|beta|beti|ghar|address|birthday|janm|allergy|bimari|dawai|kaam|job|padhai|exam|shaadi|paisa|business|gitatalk|zaara)/i;

/** Importance 1..5 from signals actually present — a heuristic. */
export function importanceOfText(text: string, messageCount = 0): number {
  let s = 1;
  const hits = (text.match(new RegExp(IMPORTANT.source, "gi")) ?? []).length;
  if (hits >= 1) s += 1;
  if (hits >= 4) s += 1;
  if (messageCount >= 20) s += 1;
  if (text.length > 4000) s += 1;
  return Math.min(5, s);
}

/**
 * Extractive summary of one chat: the user's own key statements
 * (important-signal lines first, then opening lines), trimmed.
 * Nothing is paraphrased into new facts — words stay the user's.
 */
export function summarizeSession(session: ChatSession, now = Date.now()): LongMemorySummary | null {
  const msgs = session.messages.filter((m) => m.text.trim().length > 0);
  if (msgs.length < MIN_MESSAGES) return null;
  const userLines = msgs
    .filter((m) => m.role === "user")
    .map((m) => m.text.trim().replace(/\s+/g, " "))
    .filter((t) => t.length >= 12 && t.length <= 300);
  const keyLines = userLines.filter((t) => IMPORTANT.test(t));
  const picked: string[] = [];
  for (const line of [...keyLines, ...userLines]) {
    if (picked.length >= 5) break;
    if (picked.some((p) => similarity(p, line) >= 0.8)) continue;
    picked.push(line);
  }
  const allText = msgs.map((m) => m.text).join("\n");
  const summary = picked.length
    ? picked.map((l) => `• ${l}`).join("\n")
    : `• ${msgs[0].text.trim().slice(0, 200)}`;
  return {
    id: `lm-${session.id}`,
    sessionId: session.id,
    title: session.title || "Chat",
    summary: summary.slice(0, 1200),
    keywords: keywordsOf(allText),
    importance: importanceOfText(allText, msgs.length),
    messageCount: msgs.length,
    sourceUpdatedAt: session.updatedAt,
    createdAt: now,
    updatedAt: now,
  };
}

/* ---- device-local store (true deletion: empty = no key) ---- */

export function loadLongMemory(): LongMemorySummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LONG_MEMORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as LongMemorySummary[]) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => s && s.id && s.summary) : [];
  } catch {
    return [];
  }
}

export function saveLongMemory(list: LongMemorySummary[]): void {
  if (typeof window === "undefined") return;
  try {
    const capped = [...list]
      .sort((a, b) => b.importance - a.importance || b.updatedAt - a.updatedAt)
      .slice(0, MAX_LONG_MEMORY);
    if (capped.length === 0) window.localStorage.removeItem(LONG_MEMORY_KEY);
    else window.localStorage.setItem(LONG_MEMORY_KEY, JSON.stringify(capped));
  } catch {
    // Storage full/unavailable — long memory degrades gracefully.
  }
}

export function clearLongMemory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LONG_MEMORY_KEY);
  } catch {
    // best-effort
  }
}

/** Remove summaries containing a needle — true-deletion scrub. */
export function scrubLongMemory(needle: string): number {
  const clean = needle.trim().toLowerCase();
  if (!clean) return 0;
  const before = loadLongMemory();
  const after = before.filter(
    (s) => !`${s.title} ${s.summary} ${s.keywords.join(" ")}`.toLowerCase().includes(clean),
  );
  if (after.length !== before.length) saveLongMemory(after);
  return before.length - after.length;
}

/** Remove the summary of one deleted chat. */
export function removeLongMemoryForSession(sessionId: string): void {
  const before = loadLongMemory();
  const after = before.filter((s) => s.sessionId !== sessionId);
  if (after.length !== before.length) saveLongMemory(after);
}

/**
 * Summarise old chats into long memory. Kids mode: never saves.
 * Existing summaries refresh only when their chat changed since.
 */
export function buildLongMemory(
  sessions: ChatSession[],
  opts: { kids?: boolean; now?: number } = {},
): { saved: number; total: number; skippedKids: boolean } {
  if (opts.kids) return { saved: 0, total: loadLongMemory().length, skippedKids: true };
  const now = opts.now ?? Date.now();
  const existing = new Map(loadLongMemory().map((s) => [s.sessionId, s]));
  let saved = 0;
  for (const session of sessions) {
    const prev = existing.get(session.id);
    if (prev && prev.sourceUpdatedAt >= session.updatedAt) continue;
    const summary = summarizeSession(session, now);
    if (!summary) continue;
    if (prev) summary.createdAt = prev.createdAt;
    existing.set(session.id, summary);
    saved++;
  }
  const list = [...existing.values()];
  saveLongMemory(list);
  return { saved, total: Math.min(list.length, MAX_LONG_MEMORY), skippedKids: false };
}

export interface ScoredSummary {
  summary: LongMemorySummary;
  score: number;
  stale: boolean;
}

/** Recall by relevance + importance + recency. Kids: always empty. */
export function recallLongMemory(
  query: string,
  opts: { kids?: boolean; limit?: number; now?: number; list?: LongMemorySummary[] } = {},
): ScoredSummary[] {
  if (opts.kids) return [];
  const now = opts.now ?? Date.now();
  const q = new Set(tokens(query));
  return (opts.list ?? loadLongMemory())
    .map((summary) => {
      const bag = new Set(tokens(`${summary.title} ${summary.summary} ${summary.keywords.join(" ")}`));
      let hit = 0;
      for (const w of q) if (bag.has(w)) hit++;
      const overlap = q.size ? hit / q.size : 0;
      const ageDays = Math.max(0, (now - summary.sourceUpdatedAt) / 86400000);
      const recency = 1 / (1 + ageDays / 90);
      return {
        summary,
        stale: ageDays > 180,
        score: overlap * 4 + summary.importance * 0.5 + recency * 0.8,
      };
    })
    .filter((s) => s.score > 1.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit ?? 3);
}

/** Top summaries as prompt facts (cross-session recall in replies). */
export function longMemoryForPrompt(limit = 3): { key: string; value: string }[] {
  return [...loadLongMemory()]
    .sort((a, b) => b.importance - a.importance || b.sourceUpdatedAt - a.sourceUpdatedAt)
    .slice(0, limit)
    .map((s) => ({
      key: `long-memory:${s.title.slice(0, 40)}`,
      value: s.summary.replace(/\n/g, " ").slice(0, 200),
    }));
}

/* ---- chat commands (Hindi / English, explicit only) ---- */

export type LongMemoryCommand =
  | { kind: "build" }
  | { kind: "status" }
  | { kind: "recall"; query: string }
  | { kind: "delete-all" };

export function detectLongMemoryCommand(text: string): LongMemoryCommand | null {
  const t = text.toLowerCase().trim();
  if (/(lambi yaad|long memory|long-term memory).*(delete|hatao|mitao|clear|bhool)/.test(t) ||
      /(delete|clear).*(lambi yaad|long memory)/.test(t)) return { kind: "delete-all" };
  if (/(purani chat|purani baat|old chats?|pichli chat).*(yaad|summary|summarize|save|rakho)|lambi yaad (banao|banana|chalao)|summarize (my )?old chats?|build long memory/.test(t))
    return { kind: "build" };
  if (/lambi yaad.*(kitni|status|haal|haalat)|long memory status|kitni purani baatein yaad/.test(t))
    return { kind: "status" };
  const recall = t.match(/(?:purani baat|purani chat|pichli baat|long memory|lambi yaad)(?:\s+mein|\s+me)?\s*(?:se)?\s*(.+?)\s*(?:yaad hai|batao|dikhao)?\??$/);
  if (recall && /(yaad|batao|dikhao|kya tha|kya hua)/.test(t) && recall[1].trim().length >= 3)
    return { kind: "recall", query: recall[1].trim() };
  if (/kya yaad hai purani/.test(t)) return { kind: "recall", query: t };
  return null;
}

export function longMemoryBuildReply(
  result: { saved: number; total: number },
  locale: "hi" | "en",
): string {
  return locale === "hi"
    ? `Lambi yaad taiyaar hai — ${result.saved} purani chat ka summary is device par save hua, kul ${result.total} summary yaad me hain. Ye sirf is phone/device par hai, cloud par nahi gaya. Nayi chat me bhi main inhe yaad rakhungi. Kaho "lambi yaad delete karo" to sab mit jayega.`
    : `Long memory is ready — ${result.saved} old chat summaries saved on this device, ${result.total} summaries remembered in total. This stays on this device only, nothing went to a cloud. I will recall them in new chats too. Say "delete long memory" and it is all gone.`;
}

export function longMemoryStatusReply(list: LongMemorySummary[], locale: "hi" | "en"): string {
  if (!list.length)
    return locale === "hi"
      ? "Abhi lambi yaad khaali hai. Kaho \"purani chat yaad karo\" — main purani chats ka summary bana kar is device par rakh dungi."
      : "Long memory is empty right now. Say \"summarize my old chats\" and I will keep summaries on this device.";
  const top = [...list].sort((a, b) => b.importance - a.importance).slice(0, 3);
  const lines = top.map((s) => `• ${s.title} (${s.messageCount} messages, mahatva ${s.importance}/5)`);
  return locale === "hi"
    ? `Lambi yaad me ${list.length} purani chat ke summary hain, sirf is device par. Sabse khaas:\n${lines.join("\n")}`
    : `Long memory holds ${list.length} old-chat summaries, on this device only. Most important:\n${lines.join("\n")}`;
}

export function longMemoryRecallReply(scored: ScoredSummary[], locale: "hi" | "en"): string {
  if (!scored.length)
    return locale === "hi"
      ? "Purani baaton me isse milti koi yaad nahi mili — main andaza nahi lagaungi. Kaho \"purani chat yaad karo\" to main summary taaza kar dungi."
      : "I found no matching memory in our old chats — I will not guess. Say \"summarize my old chats\" and I will refresh the summaries.";
  const blocks = scored.map(({ summary, stale }) => {
    const when = new Date(summary.sourceUpdatedAt).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN");
    const staleNote = stale ? (locale === "hi" ? " (purani baat hai, dobara confirm kar lena)" : " (this is old, please re-confirm)") : "";
    return `📌 ${summary.title} — ${when}${staleNote}\n${summary.summary}`;
  });
  return locale === "hi"
    ? `Haan, yaad hai — purani chat se:\n\n${blocks.join("\n\n")}`
    : `Yes, I remember — from our old chats:\n\n${blocks.join("\n\n")}`;
}

export const LONG_MEMORY_GUIDANCE_EN = `Long memory (Phase 21): old chats are summarised on the user's device only (chunk + keyword search, importance-ranked) and recalled across sessions; there is NO cloud sync — never claim memory lives on a server or another phone unless the user moved it with their transfer code. Kids mode never saves or recalls long memory. Deleted summaries stay deleted — honestly say you do not remember. Commands: "summarize my old chats", "long memory status", "delete long memory".`;
export const LONG_MEMORY_GUIDANCE_HI = `Lambi yaad (Phase 21): purani chats ka summary sirf user ke device par banta hai (chunk + keyword search, mahatva ke hisaab se) aur nayi chat me yaad aata hai; cloud sync NAHI hai — kabhi mat kaho yaad server ya dusre phone par hai, jab tak user transfer code se khud na le gaya ho. Kids mode me lambi yaad kabhi save/recall nahi hoti. Delete ki yaad delete hi rahe — imaandari se kaho yaad nahi. Commands: "purani chat yaad karo", "lambi yaad kitni hai", "lambi yaad delete karo".`;
