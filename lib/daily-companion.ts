import { salaamFor } from "@/lib/time-greeting";
/**
 * Phase 12 — Daily companion (2026-12-13).
 * Morning digest upgrade + local reminders + gentle mood check-in.
 * Honest limits: reminders live on this device and speak up when
 * the app is opened (or in the digest) — a closed website cannot
 * ring the phone, and she never claims it can. True phone
 * notifications come with the app/server push later. Proactive
 * initiation is app-open only, once a day at most, never spam.
 * Kids: no reminders saved, no mood record.
 */
export const REMINDERS_KEY = "zaara.reminders.v1";
export const COMPANION_STATE_KEY = "zaara.companion-state.v1";
export const COMPANION_NOTE_EN =
  "Reminders are kept on this device and shown when you open Zaara or ask for your digest. A closed website cannot ring your phone yet — phone notifications come with the app.";
export const COMPANION_NOTE_HI =
  "Reminder is phone par rehte hain aur Zaara kholne par ya digest maangne par dikhte hain. Band website abhi phone nahi baja sakti — phone notification app ke saath aayega.";

export const COMPANION_GUIDANCE_EN =
  "Daily companion: reminders the user sets are kept on their device and surface when they open the app or ask for the morning digest — never claim you will ring/notify their phone while the app is closed. Morning digest: greet by first name sparingly, today's reminders first, then plans/research updates given to you, one gentle mood check-in question at most, no lecture. Mood check-in is care, not a record: never diagnose mood or health from it.";
export const COMPANION_GUIDANCE_HI =
  "Roz ka saathi: user ke reminder unke phone par rehte hain aur app kholne par ya subah ka digest maangne par dikhte hain — kabhi mat kaho ki app band hone par tum phone bajaogi/bataogi. Subah ke digest me: pehla naam kabhi-kabhi, pehle aaj ke reminder, phir diye gaye plan/research update, zyada se zyada ek naram mood sawal, lecture nahi. Mood poochna parwah hai, record nahi — usse mood ya sehat ka diagnosis kabhi mat karo.";
export const COMPANION_KIDS_EN =
  "No reminders or mood records for children. A cheerful good-morning and a fun question is enough.";
export const COMPANION_KIDS_HI =
  "Bachchon ke liye reminder ya mood record nahi. Khushi bhari subah ki salaam aur ek mazedaar sawal kaafi hai.";
export const COMPANION_LIVE_LINE =
  "Daily companion on call: if the user sets a reminder, it is kept on their device and shown when they open the app — never promise a phone ring while the app is closed.";

export interface Reminder {
  id: string;
  text: string;
  /** Local date YYYY-MM-DD the reminder is for. */
  date: string;
  createdAt: number;
  done: boolean;
}

function readReminders(): Reminder[] {
  if (typeof window === "undefined") return [];
  try {
    const r = JSON.parse(window.localStorage.getItem(REMINDERS_KEY) ?? "[]");
    return Array.isArray(r) ? r : [];
  } catch { return []; }
}
function writeReminders(list: Reminder[]): void {
  try {
    if (!list.length) window.localStorage.removeItem(REMINDERS_KEY);
    else window.localStorage.setItem(REMINDERS_KEY, JSON.stringify(list.slice(-100)));
  } catch { /* full */ }
}
export function loadReminders(): Reminder[] { return readReminders(); }
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addReminder(text: string, date: string): Reminder | null {
  const clean = text.trim().slice(0, 160);
  if (clean.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const rec: Reminder = {
    id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: clean, date, createdAt: Date.now(), done: false,
  };
  writeReminders([...readReminders(), rec]);
  return rec;
}
export function completeReminder(id: string): void {
  writeReminders(readReminders().map((r) => (r.id === id ? { ...r, done: true } : r)));
}
export function deleteReminder(id: string): void {
  writeReminders(readReminders().filter((r) => r.id !== id));
}
export function clearReminders(): void { writeReminders([]); }
export function scrubReminders(needle: string): number {
  const n = needle.trim().toLowerCase(); if (!n) return 0;
  const before = readReminders();
  const after = before.filter((r) => !r.text.toLowerCase().includes(n));
  if (after.length !== before.length) writeReminders(after);
  return before.length - after.length;
}
/** Open reminders due today or overdue — digest/app-open surface. */
export function dueReminders(now = new Date()): Reminder[] {
  const today = todayKey(now);
  return readReminders().filter((r) => !r.done && r.date <= today);
}
export function reminderDigestLines(locale: "hi" | "en", now = new Date()): string[] {
  const due = dueReminders(now);
  if (!due.length) return [];
  const head = locale === "hi" ? "Aaj ke reminder:" : "Today's reminders:";
  return [head, ...due.slice(0, 5).map((r) => `• ${r.text}`)];
}

export type ReminderCommand =
  | { kind: "add"; text: string; date: string }
  | { kind: "list" }
  | { kind: "done"; match: string };

/** "kal yaad dilana dawai leni hai" / "remind me tomorrow to…" */
export function detectReminderCommand(text: string, now = new Date()): ReminderCommand | null {
  const t = text.trim();
  const low = t.toLowerCase();
  if (/(mere reminder|reminders dikhao|show (my )?reminders|yaad dilane wale)/.test(low)) return { kind: "list" };
  const done = low.match(/(reminder done|ho gaya reminder|reminder poora)[:\s]*(.*)/);
  if (done) return { kind: "done", match: (done[2] ?? "").trim() };
  const isAsk = /(yaad dila|remind me|reminder (laga|set|banao|add))/.test(low);
  if (!isAsk) return null;
  const tomorrow = /(kal|tomorrow)/.test(low);
  const d = new Date(now);
  if (tomorrow) d.setDate(d.getDate() + 1);
  let body = t
    .replace(/^(zaara[, ]*)?/i, "")
    .replace(/(kal|aaj|tomorrow|today)\s+/gi, "")
    .replace(/(yaad dilana|yaad dila dena|yaad dila|remind me( to)?|reminder (laga do|laga|set karo|set|banao|add karo|add))\s*/gi, "")
    .replace(/^(ki|ke|to)\s+/i, "")
    .trim();
  if (body.length < 3) return null;
  return { kind: "add", text: body, date: todayKey(d) };
}

export function reminderReply(cmd: ReminderCommand, locale: "hi" | "en"): string {
  if (cmd.kind === "add") {
    const rec = addReminder(cmd.text, cmd.date);
    if (!rec) return locale === "hi" ? "Reminder save nahi ho paya — thoda saaf likh kar batao." : "That reminder could not be saved — tell me a little more clearly.";
    return locale === "hi"
      ? `Yaad rakh liya: "${rec.text}" (${rec.date}). Zaara kholte hi ya subah ke digest me dikha dungi — band website phone nahi baja sakti, ye imaandaar seema hai.`
      : `Noted: "${rec.text}" (${rec.date}). I will show it when you open Zaara or ask for your digest — a closed website cannot ring your phone, that is my honest limit.`;
  }
  if (cmd.kind === "done") {
    const open = readReminders().filter((r) => !r.done);
    const hit = cmd.match
      ? open.find((r) => r.text.toLowerCase().includes(cmd.match.toLowerCase()))
      : open[0];
    if (!hit) return locale === "hi" ? "Koi khula reminder nahi mila." : "No open reminder found.";
    completeReminder(hit.id);
    return locale === "hi" ? `Ho gaya mark kar diya: "${hit.text}". Shabash!` : `Marked done: "${hit.text}". Well done!`;
  }
  const open = readReminders().filter((r) => !r.done);
  if (!open.length) return locale === "hi"
    ? "Abhi koi reminder nahi hai. Kaho jaise \"kal yaad dilana, dawai leni hai\" — main note kar lungi."
    : "No reminders yet. Say e.g. \"remind me tomorrow to take my medicine\" and I will note it.";
  const lines = open.slice(0, 10).map((r) => `• ${r.date} — ${r.text}`).join("\n");
  return (locale === "hi" ? "Tumhare reminder (is phone par):\n" : "Your reminders (on this device):\n") + lines;
}

/* ---- App-open proactive initiation: once a day, gentle. ---- */
interface CompanionState { lastGreetDate?: string }
function readState(): CompanionState {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(COMPANION_STATE_KEY) ?? "{}"); } catch { return {}; }
}
/**
 * The one gentle app-open message for today, or null. Due
 * reminders first; otherwise a soft mood check-in. Marks today
 * greeted so it never repeats/spams. Kids: caller skips.
 */
export function appOpenCompanionMessage(locale: "hi" | "en", now = new Date()): string | null {
  if (typeof window === "undefined") return null;
  const today = todayKey(now);
  const state = readState();
  if (state.lastGreetDate === today) return null;
  try {
    window.localStorage.setItem(COMPANION_STATE_KEY, JSON.stringify({ lastGreetDate: today }));
  } catch { /* full */ }
  const due = dueReminders(now);
  if (due.length) {
    const lines = due.slice(0, 5).map((r) => `• ${r.text}`).join("\n");
    return locale === "hi"
      ? `${salaamFor("hi", now)}... aaj ye yaad dilana tha:\n${lines}\nAur batao, aaj man kaisa hai?`
      : `${salaamFor("en", now)}... a gentle reminder for today:\n${lines}\nAnd tell me, how is your heart today?`;
  }
  return locale === "hi"
    ? `${salaamFor("hi", now)}... aaj man kaisa hai? Kuch khaas plan hai, ya bas aaram wala din?`
    : `${salaamFor("en", now)}... how is your heart today? Any special plan, or a restful day?`;
}
export function clearCompanionState(): void {
  try { window.localStorage.removeItem(COMPANION_STATE_KEY); } catch { /* noop */ }
}
