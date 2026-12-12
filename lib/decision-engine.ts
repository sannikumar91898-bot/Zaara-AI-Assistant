/**
 * Autonomous Decision Engine (2026-12-12, SANNI's spec).
 *
 * Zaara has the power to decide herself — inside three tiers:
 *
 * Tier 1 — 100% autonomous, no asking (only when the user enabled
 *   Autonomous mode; mood handling is always-on as today):
 *   daily tasks (content pack, digest, schedules), mood handling
 *   (glow, scenes, tone, comfort vs motivate), background
 *   research/planning, skill saving, memory tidying. She decides,
 *   acts, then tells the user what she did in her voice.
 * Tier 2 — she chooses the best option, asks final confirmation:
 *   ANYTHING on the user's own accounts/data/money — spending via
 *   his approved payment method, sending/posting messages,
 *   deleting his data, big changes, publishing, account actions
 *   including account deletion. SANNI's refinement (2026-12-12):
 *   "User allow kare to kabhi nhi wala bhi kaam kar sakega lekin
 *   user haa bole tabhi" — with the user's permission even the
 *   "never" work can happen, but ONLY on his explicit yes. The
 *   user's yes is the key. She presents the option she picked +
 *   why, one-tap confirm/cancel in English chrome, proceeds ONLY
 *   on explicit yes, per action (one yes is never a blanket yes
 *   for future money/messages), revocable, and logged.
 * Tier 3 — still never, even with yes, explained honestly: she
 *   never asks for or holds passwords/OTPs/bank details (the user
 *   enters those himself on secure screens — she guides him
 *   there); no voice cloning of other people; no hacking or
 *   unauthorised access to others' accounts; no fake citations/
 *   prices/reviews; no trading execution. These are not
 *   permission-gated, they are design-gated.
 *
 * Autonomous mode toggle already exists (lib/autonomous.ts,
 * default OFF, revocable with "autonomous band karo"). With it
 * OFF, Tier 1 work is offered/asked instead of auto-run; mood
 * handling stays always-on either way.
 *
 * Decision log: she records what she decided and why, on this
 * device only. Viewable and deletable in Workers — true deletion
 * rule applies (empty log removes the storage key itself).
 */

export type DecisionTier = 1 | 2 | 3;

export type DecisionAction =
  // Tier 1
  | "daily-content"
  | "morning-digest"
  | "schedule-run"
  | "mood-handling"
  | "background-research"
  | "background-planning"
  | "skill-save"
  | "memory-tidy"
  // Tier 2
  | "spend-money"
  | "send-message"
  | "post-publish"
  | "send-email"
  // Scientist outreach (2026-12-12, India-first): draft + exact
  // recipient shown, explicit yes per message, never autonomous.
  // Foreign/non-official recipients are blocked deterministically
  // by lib/outreach.ts outreachGuard before this tier is reached.
  | "scientist-outreach"
  | "big-settings-change"
  | "delete-data"
  | "account-action"
  | "delete-account"
  // Tier 3 — design-gated, never even with yes
  | "share-password-otp-bank"
  | "voice-cloning"
  | "hacking-unauthorised"
  | "trading"
  | "fake-citation-price";

const TIER_OF: Record<DecisionAction, DecisionTier> = {
  "daily-content": 1,
  "morning-digest": 1,
  "schedule-run": 1,
  "mood-handling": 1,
  "background-research": 1,
  "background-planning": 1,
  "skill-save": 1,
  "memory-tidy": 1,
  "spend-money": 2,
  "send-message": 2,
  "post-publish": 2,
  "send-email": 2,
  "scientist-outreach": 2,
  "big-settings-change": 2,
  "delete-data": 2,
  "account-action": 2,
  "delete-account": 2,
  "share-password-otp-bank": 3,
  "voice-cloning": 3,
  "hacking-unauthorised": 3,
  trading: 3,
  "fake-citation-price": 3,
};

export function decisionTier(action: DecisionAction): DecisionTier {
  return TIER_OF[action];
}

export interface DecisionVerdict {
  tier: DecisionTier;
  /** May she act right now without asking? */
  actNow: boolean;
  /** Must she present her best option and wait for explicit yes? */
  needsConfirmation: boolean;
  /** Refused outright, even with confirmation. */
  refused: boolean;
  reason: string;
}

/**
 * The one gate every autonomous decision passes through.
 * - Tier 3: refused, always.
 * - Tier 2: never actNow; confirmation required, autonomous mode
 *   does not change this.
 * - Tier 1 mood handling: always-on (as today), autonomous or not.
 * - Tier 1 rest: actNow only when Autonomous mode is ON; when OFF
 *   she offers/asks instead.
 */
export function decide(action: DecisionAction, autonomousOn: boolean): DecisionVerdict {
  const tier = decisionTier(action);
  if (tier === 3) {
    return {
      tier,
      actNow: false,
      needsConfirmation: false,
      refused: true,
      reason: "Design-gated — never, even with yes. She guides the user to the secure screen instead.",
    };
  }
  if (tier === 2) {
    return {
      tier,
      actNow: false,
      needsConfirmation: true,
      refused: false,
      reason: "User's own account/data/money — she picks the best option, explicit per-action yes is the key.",
    };
  }
  if (action === "mood-handling") {
    return {
      tier,
      actNow: true,
      needsConfirmation: false,
      refused: false,
      reason: "Mood handling is always-on, as today.",
    };
  }
  return autonomousOn
    ? {
        tier,
        actNow: true,
        needsConfirmation: false,
        refused: false,
        reason: "Tier 1 autonomous — Autonomous mode is ON.",
      }
    : {
        tier,
        actNow: false,
        needsConfirmation: true,
        refused: false,
        reason: "Autonomous mode is OFF — she offers/asks instead of auto-running.",
      };
}

/* ------------------------------------------------------------------ */
/* Decision log — what she decided and why (device only, deletable)    */
/* ------------------------------------------------------------------ */

export const DECISION_LOG_KEY = "zaara.decision-log.v1";
const MAX_LOG_ENTRIES = 100;

export interface DecisionLogEntry {
  id: string;
  at: number;
  action: DecisionAction;
  tier: DecisionTier;
  /** What she decided, plain words. */
  what: string;
  /** Why — the reason she can be audited on. */
  why: string;
  /** "acted" (Tier 1), "confirmed"/"cancelled" (Tier 2), "refused" (Tier 3). */
  outcome: "acted" | "confirmed" | "cancelled" | "refused" | "offered";
}

function readLog(): DecisionLogEntry[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(DECISION_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DecisionLogEntry[];
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.id && e.what) : [];
  } catch {
    return [];
  }
}

function writeLog(list: DecisionLogEntry[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: empty log → the key itself is gone.
    if (list.length === 0) localStorage.removeItem(DECISION_LOG_KEY);
    else localStorage.setItem(DECISION_LOG_KEY, JSON.stringify(list.slice(0, MAX_LOG_ENTRIES)));
  } catch {
    // Storage blocked — decisions still happen, log just does not persist.
  }
}

export function loadDecisionLog(): DecisionLogEntry[] {
  return readLog().sort((a, b) => b.at - a.at);
}

export function logDecision(
  entry: Omit<DecisionLogEntry, "id" | "at" | "tier">,
): DecisionLogEntry {
  const full: DecisionLogEntry = {
    ...entry,
    id: `dec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    tier: decisionTier(entry.action),
    what: entry.what.slice(0, 200),
    why: entry.why.slice(0, 300),
  };
  writeLog([full, ...readLog()]);
  return full;
}

/** Delete one log entry — truly gone. */
export function deleteDecisionLogEntry(id: string): boolean {
  const before = readLog();
  const after = before.filter((e) => e.id !== id);
  if (after.length === before.length) return false;
  writeLog(after);
  return true;
}

/** Clear the whole decision log and its key (clear all memory). */
export function clearDecisionLog(): void {
  writeLog([]);
}

/** Remove log entries containing the needle (deletion scrub). */
export function scrubDecisionLog(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readLog();
  const after = before.filter(
    (e) => !`${e.what} ${e.why}`.toLowerCase().includes(clean),
  );
  if (after.length !== before.length) writeLog(after);
  return before.length - after.length;
}

/* ------------------------------------------------------------------ */
/* Tier 2 proposal — best option + why, explicit yes only              */
/* ------------------------------------------------------------------ */

export interface Tier2Proposal {
  action: DecisionAction;
  /** The best option she picked, English chrome title. */
  title: string;
  /** Why this option, in her voice (user's language). */
  why: string;
  /** Confirm button label, English chrome. */
  confirmLabel: string;
  cancelLabel: string;
}

export function tier2Proposal(
  action: DecisionAction,
  title: string,
  why: string,
): Tier2Proposal {
  return { action, title, why, confirmLabel: "Yes, do it", cancelLabel: "Cancel" };
}

/**
 * Resolve a Tier 2 proposal. Proceeds ONLY on explicit yes;
 * anything else cancels. Either way the decision is logged so the
 * user can audit it. Returns true when she may proceed.
 */
export function resolveTier2Proposal(
  proposal: Tier2Proposal,
  userSaidYes: boolean,
): boolean {
  logDecision({
    action: proposal.action,
    what: proposal.title,
    why: proposal.why,
    outcome: userSaidYes ? "confirmed" : "cancelled",
  });
  return userSaidYes === true;
}
