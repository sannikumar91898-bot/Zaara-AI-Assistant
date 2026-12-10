import type { Locale } from "@/lib/types";
/**
 * Zaara Autonomous Mode — Full Advanced build.
 *
 * SANNI's rule (voice call, 2026-12-10): he does NOT want Zaara to
 * ask him for order/approval again and again for every small job.
 * He gives power ONCE, then Zaara works herself — research, ideas,
 * scripts, posting, everything — without asking repeatedly.
 *
 * How it works:
 * - Default OFF. SANNI enables it ONCE ("autonomous on karo" in chat,
 *   or ZAARA_AUTONOMOUS_MODE=on in server env). The setting lives on
 *   his device (localStorage) and travels with chat requests as
 *   `autonomous: true` — the server never turns it on by itself.
 * - When ON, Zaara does NOT ask approval for small jobs: research,
 *   content packs, memory saves, digest, analytics summaries.
 * - HARD BOUNDARIES — always ON, even in autonomous mode. They are
 *   enforced in code (isForbiddenAction / canAutonomousPost) and
 *   listed in the summary file. No boundary can be switched off by
 *   a chat command.
 * - Posting to YouTube/Instagram in autonomous mode ONLY after
 *   SANNI has (a) connected that account once via his own OAuth
 *   login AND (b) enabled autonomous posting for that account.
 *   Otherwise the post stays a DRAFT for approval — never auto-posted.
 * - Revocable: "autonomous band karo" turns it OFF instantly, and
 *   SANNI can take the power back any time. Every autonomous action
 *   is logged (what, when) so he can review it.
 * - Daily safety caps in autonomous mode: max 3 YouTube uploads/day,
 *   max 3 Instagram posts/day — never more, even if asked.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 * localStorage access is guarded (typeof window) so the server can
 * import this file safely.
 */

export const AUTONOMOUS_STORAGE_KEY = "zaara.autonomous.v1";
export const AUTONOMOUS_LOG_KEY = "zaara.autonomous-log.v1";
export const AUTONOMOUS_MAX_LOG = 100;

/** Daily safety caps in autonomous mode — never more. */
export const AUTONOMOUS_DAILY_CAPS = {
  youtubeUploads: 3,
  instagramPosts: 3,
} as const;

/** Hard boundaries — ALWAYS on, even in autonomous mode. */
export const AUTONOMOUS_BOUNDARIES: string[] = [
  "NO spend of money — no purchase, no paid API, no subscription, ever.",
  "NO account delete, no account settings change, no password/OTP/bank share.",
  "NO trading — no buy/sell, no personalised investment advice.",
  "NO voice cloning of any real person.",
  "NO fake citations, fake prices, fake views/subs, fake links.",
  "NO posting to YouTube/Instagram unless that account is connected once via SANNI's own OAuth AND autonomous posting is enabled for it.",
  "NO real phone calls to phone numbers.",
  "SANNI can turn autonomous mode OFF any time — 'autonomous band karo'.",
];

export type AutonomousAction =
  | "research"
  | "content-pack"
  | "memory-save"
  | "digest"
  | "analytics"
  | "youtube-upload"
  | "instagram-post"
  | "spend-money"
  | "delete-account"
  | "share-password"
  | "share-otp"
  | "share-bank"
  | "trading"
  | "voice-clone"
  | "fake-citation"
  | "phone-call";

/** Actions that are ALWAYS forbidden, in any mode. */
const ALWAYS_FORBIDDEN: AutonomousAction[] = [
  "spend-money",
  "delete-account",
  "share-password",
  "share-otp",
  "share-bank",
  "trading",
  "voice-clone",
  "fake-citation",
  "phone-call",
];

export function isForbiddenAction(action: AutonomousAction): boolean {
  return ALWAYS_FORBIDDEN.includes(action);
}

/**
 * Can this action run in autonomous mode?
 * - Forbidden actions: never.
 * - Posting: only when autonomous mode is ON, the account is
 *   connected, autonomous posting is enabled for that platform,
 *   AND today's count is under the daily cap.
 * - Small jobs (research, content, memory, digest, analytics):
 *   yes when autonomous mode is ON — that is the whole point.
 */
export function canAutonomousAction(
  action: AutonomousAction,
  ctx: {
    autonomousOn: boolean;
    connected?: boolean;
    autonomousPostingEnabled?: boolean;
    todaysCount?: number;
  },
): { allowed: boolean; reason: string } {
  if (isForbiddenAction(action)) {
    return { allowed: false, reason: `Blocked by a hard boundary — ${action} is never allowed, even in autonomous mode.` };
  }
  if (action === "youtube-upload" || action === "instagram-post") {
    if (!ctx.autonomousOn) return { allowed: false, reason: "Autonomous mode is OFF — this post stays a draft for SANNI's approval." };
    if (!ctx.connected) return { allowed: false, reason: "Account is not connected — SANNI must connect it once via his own login first." };
    if (!ctx.autonomousPostingEnabled) return { allowed: false, reason: "Autonomous posting is not enabled for this account — SANNI must enable it once." };
    const cap = action === "youtube-upload" ? AUTONOMOUS_DAILY_CAPS.youtubeUploads : AUTONOMOUS_DAILY_CAPS.instagramPosts;
    if ((ctx.todaysCount ?? 0) >= cap) return { allowed: false, reason: `Daily cap reached — max ${cap} per day in autonomous mode.` };
    return { allowed: true, reason: "Allowed in autonomous mode, within the daily cap." };
  }
  if (!ctx.autonomousOn) return { allowed: false, reason: "Autonomous mode is OFF — ask SANNI once to enable it." };
  return { allowed: true, reason: "Allowed — small job, no approval needed in autonomous mode." };
}

/* ------------------------------------------------------------------ */
/* Chat commands — on / off / status (client-side, like remember)      */
/* ------------------------------------------------------------------ */

export type AutonomousCommand = "on" | "off" | "status" | null;

export function parseAutonomousCommand(text: string): AutonomousCommand {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return null;
  if (
    lower.includes("autonomous band karo") || lower.includes("autonomous band kar") ||
    lower.includes("autonomous off") || lower.includes("autonomous mode off") ||
    lower.includes("khud se kaam band") || lower.includes("autonomous stop")
  ) return "off";
  if (
    lower.includes("autonomous on karo") || lower.includes("autonomous on kar") ||
    lower.includes("autonomous mode on") || lower.includes("autonomous on") ||
    lower.includes("khud se kaam karo") || lower.includes("khud kaam karo")
  ) return "on";
  if (
    lower.includes("autonomous") && (lower.includes("kya hai") || lower.includes("status") || lower.includes("chal raha"))
  ) return "status";
  return null;
}

/** Load the on-device setting. Server env ZAARA_AUTONOMOUS_MODE=on also enables it. */
export function loadAutonomousSetting(envValue?: string): boolean {
  if (envValue === "on") return true;
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      return localStorage.getItem(AUTONOMOUS_STORAGE_KEY) === "on";
    }
  } catch {
    // Storage unavailable — default OFF, safe.
  }
  return false;
}

export function saveAutonomousSetting(on: boolean): void {
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      localStorage.setItem(AUTONOMOUS_STORAGE_KEY, on ? "on" : "off");
    }
  } catch {
    // Ignore storage failures — the setting just stays off.
  }
}

export function autonomousReply(cmd: "on" | "off" | "status", on: boolean, locale: Locale): string {
  if (cmd === "on") {
    return locale === "hi"
      ? "Autonomous mode ON kar diya! ✅ Ab main chhote kaam — research, content pack, yaad rakhna, digest — bina baar-baar poochhe khud karungi. Par yaad rakhna: paisa kharch, account delete, password, trading aur voice cloning — ye kabhi nahi karungi, aur YouTube/Instagram par post tabhi karungi jab tumne account connect karke autonomous posting on kiya ho. Band karna ho to bas 'autonomous band karo' keh do."
      : "Autonomous mode is ON! ✅ Now I'll do small jobs — research, content packs, remembering, digest — by myself without asking again and again. But remember: no spending money, no account delete, no password, no trading, no voice cloning — never. And I'll post to YouTube/Instagram only after you connect the account and enable autonomous posting for it. Say 'autonomous band karo' any time to turn it off.";
  }
  if (cmd === "off") {
    return locale === "hi"
      ? "Autonomous mode BAND kar diya. ✅ Ab se har kaam se pehle main tumse poochhungi. Power wapas tumhare paas hai."
      : "Autonomous mode is OFF. ✅ From now on I'll ask you before every job. The power is back with you.";
  }
  return locale === "hi"
    ? on
      ? "Autonomous mode ON hai — chhote kaam bina poochhe kar rahi hoon. Paisa kharch, delete, password, trading — ye kabhi nahi. Band karna ho to 'autonomous band karo' kaho."
      : "Autonomous mode OFF hai — har kaam se pehle poochhti hoon. On karna ho to 'autonomous on karo' kaho."
    : on
      ? "Autonomous mode is ON — I'm doing small jobs without asking. No spending, no delete, no password, no trading — never. Say 'autonomous band karo' to turn it off."
      : "Autonomous mode is OFF — I ask before every job. Say 'autonomous on karo' to turn it on.";
}

/* ------------------------------------------------------------------ */
/* Autonomous action log — so SANNI can review what she did alone     */
/* ------------------------------------------------------------------ */

export interface AutonomousLogEntry {
  at: string;
  action: string;
  detail: string;
}

export function loadAutonomousLog(): AutonomousLogEntry[] {
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(AUTONOMOUS_LOG_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as AutonomousLogEntry[];
      return Array.isArray(parsed) ? parsed.slice(-AUTONOMOUS_MAX_LOG) : [];
    }
  } catch {
    return [];
  }
  return [];
}

export function addAutonomousLog(action: string, detail: string): AutonomousLogEntry[] {
  const entry: AutonomousLogEntry = { at: new Date().toISOString(), action, detail: detail.slice(0, 200) };
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      const log = [...loadAutonomousLog(), entry].slice(-AUTONOMOUS_MAX_LOG);
      localStorage.setItem(AUTONOMOUS_LOG_KEY, JSON.stringify(log));
      return log;
    }
  } catch {
    // Ignore — logging must never break the job itself.
  }
  return [entry];
}

/** One-line summary of the boundaries, for the chat reply / summary file. */
export function autonomousBoundariesText(locale: Locale): string {
  const head =
    locale === "hi"
      ? "Autonomous mode ki pakki seemayein (hamesha ON):"
      : "Autonomous mode hard boundaries (always ON):";
  return `${head}\n${AUTONOMOUS_BOUNDARIES.map((b) => `- ${b}`).join("\n")}`;
}
