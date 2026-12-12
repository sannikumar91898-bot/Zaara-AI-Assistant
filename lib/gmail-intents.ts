/**
 * Gmail intents — PURE functions (no server imports, safe for the client).
 * Voice-first control: the user speaks "mere naye email dikhao" or
 * "Rahul ko mail bhejo" and Zaara acts on it. Detection is keyword-based
 * and deliberately narrow: when in doubt it returns null and the message
 * goes to the normal AI chat instead of doing the wrong Gmail thing.
 *
 * Confirmation rule (SANNI, 2026-12-08): READING needs no confirmation,
 * SENDING always does. A send draft is never sent by itself — the chat
 * route returns it as a pending action, Zaara asks "Bhej dun?", and only
 * an explicit yes (voice or tap) sends it.
 */
import type { Locale } from "@/lib/types";
import type { GmailInboxItem, GmailPendingSend } from "@/lib/gmail";

export type GmailIntent = "read" | "send" | null;

const MAIL_WORDS = /(mail|email|ईमेल|मेल)/i;
const SEND_WORDS = /(bhej|bhejo|bhej do|bhej de|bhejna|mail kar|send|forward)/i;
const READ_WORDS = /(dikhao|dikhayein|padho|padhkar|check|naya|naye|unread|inbox|list|batao)/i;
const ADDRESS_WORDS = /(address|password)/i;

export function detectGmailIntent(text: string): GmailIntent {
  const t = text.trim();
  if (!MAIL_WORDS.test(t)) return null;
  // FIX (2026-12-12): a long Benford forensic prompt mentioning
  // "email logs check karo" was hijacked into the Gmail branch.
  // Analytical/framework prompts and long messages are answered,
  // never treated as inbox requests.
  if (t.length > 220) return null;
  if (/(benford|forensic|framework|simulation|analysis|analyse|analyze|dataset|audit|python|algorithm|chart|graph)/i.test(t)) {
    return null;
  }
  if (SEND_WORDS.test(t)) return "send";
  // Asking about their own address/password is not an inbox request.
  if (ADDRESS_WORDS.test(t) && !READ_WORDS.test(t)) return null;
  if (READ_WORDS.test(t)) return "read";
  if (/\b(mere|meri|mera|my)\b/i.test(t)) return "read";
  return null;
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const SEND_FILLER = /\b(mail|email|bhejo|bhej do|bhej de|bhej|send|bhejna|ko|please|kripya|zara)\b/gi;

/**
 * Pull a send draft out of free text: the first email address is the
 * recipient; the rest (minus send words) is the message. Subject is the
 * first sentence, capped at 80 chars. Returns nulls, never guesses an
 * address — a missing piece becomes a clarifying question instead.
 */
export function parseSendDraft(text: string): {
  to: string | null;
  subject: string;
  body: string;
} {
  const to = EMAIL_RE.exec(text)?.[0] ?? null;
  const content = text
    .replace(EMAIL_RE, " ")
    .replace(SEND_FILLER, " ")
    .replace(/\s+/g, " ")
    .trim();
  const firstSentence = content.split(/(?<=[.!?।])\s+/)[0]?.trim() ?? "";
  const subject = (firstSentence || content).slice(0, 80) || "Zaara se sandesh";
  return { to, subject, body: content };
}

const AFFIRM_RE = /^(haan|ha|han|yes|yeah|yep|ok|okay|theek hai|bhej do|bhej de|kar do|send karo|bhejo|ji haan)\b/i;
const REFUSE_RE = /^(nahi|nahin|no|mat bhejo|mat bhej|nahi bhejna|cancel|rukho|nahi chahiye)\b/i;

/** "Haan, bhej do" / "Yes, send it" — an explicit yes to a pending send. */
export function isGmailAffirmation(text: string): boolean {
  return AFFIRM_RE.test(text.trim().toLowerCase().replace(/[.!?]+$/, ""));
}

/** "Nahi, mat bhejo" — an explicit no to a pending send. */
export function isGmailRefusal(text: string): boolean {
  return REFUSE_RE.test(text.trim().toLowerCase().replace(/[.!?]+$/, ""));
}

/** --- Replies, in the user's language. --- */

export function gmailNotConnectedReply(locale: Locale): string {
  return locale === "hi"
    ? "Gmail abhi connected nahi hai. Settings me jaakar apna Google account connect karein, phir main aapke email padh aur bhej sakti hoon."
    : "Gmail is not connected yet. Connect your Google account in Settings, and then I can read and send your emails.";
}

export function gmailTokenExpiredReply(locale: Locale): string {
  return locale === "hi"
    ? "Gmail ka connection expire ho gaya hai. Settings me Gmail ko dobara connect karein, phir main phir se padh sakti hoon."
    : "Your Gmail connection has expired. Please reconnect Gmail in Settings, and then I can read your emails again.";
}

export function gmailReadFailedReply(locale: Locale): string {
  return locale === "hi"
    ? "Email abhi padh nahi payi. Thodi der me phir koshish karein."
    : "I could not read your emails right now. Please try again in a moment.";
}

export function gmailReadReply(locale: Locale, email: string | null, items: GmailInboxItem[]): string {
  const head =
    locale === "hi"
      ? `Aapke naye email${email ? ` (${email})` : ""}:`
      : `Your latest emails${email ? ` (${email})` : ""}:`;
  const lines = items.slice(0, 5).map((m, i) => {
    const who = m.from || (locale === "hi" ? "Anjaan" : "Unknown");
    const subj = m.subject || (locale === "hi" ? "(koi subject nahi)" : "(no subject)");
    return `${i + 1}. ${subj} — ${who}`;
  });
  return [head, ...lines].join("\n");
}

export function gmailReadEmptyReply(locale: Locale, email: string | null): string {
  return locale === "hi"
    ? `Inbox me koi naya email nahi hai${email ? ` (${email})` : ""}.`
    : `No new emails in your inbox${email ? ` (${email})` : ""}.`;
}

export function gmailAskRecipientReply(locale: Locale): string {
  return locale === "hi"
    ? "Kisko mail bhejna hai? Unka email address batayein, jaise rahul@example.com."
    : "Whom should I send the email to? Please tell me their email address, like rahul@example.com.";
}

export function gmailAskBodyReply(locale: Locale, to: string): string {
  return locale === "hi"
    ? `${to} ko mail me kya likhna hai? Ek line me bata dein.`
    : `What should the email to ${to} say? Tell me in one line.`;
}

export function gmailAskConfirmReply(locale: Locale, draft: GmailPendingSend): string {
  return locale === "hi"
    ? `Main ye mail bhejne wali hoon:\nTo: ${draft.to}\nSubject: ${draft.subject}\nMessage: ${draft.body}\n\nBhej dun?`
    : `I'm about to send this email:\nTo: ${draft.to}\nSubject: ${draft.subject}\nMessage: ${draft.body}\n\nShall I send it?`;
}

export function gmailSentReply(locale: Locale, to: string): string {
  return locale === "hi" ? `Mail bhej diya — ${to} ko.` : `Email sent to ${to}.`;
}

export function gmailSendFailedReply(locale: Locale): string {
  return locale === "hi"
    ? "Mail nahi bheja ja saka. Dobara koshish karein."
    : "The email could not be sent. Please try again.";
}

export function gmailCancelledReply(locale: Locale): string {
  return locale === "hi" ? "Theek hai, mail nahi bhej rahi." : "Okay, I won't send the email.";
}
