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

/* ------------------------------------------------------------------ */
/* Autonomous Decision Format (2026-12-12, SANNI's rule)               */
/*                                                                     */
/* "Whenever Zaara makes an autonomous decision or prioritizes a     */
/* finding, never give a vague answer. Always structure the reply    */
/* in 4 strict parts: (1) Clear Decision, (2) 3 Data-Backed Reasons  */
/* with Citations, (3) Potential Risks/Limits, and (4) Final         */
/* Approval Request for the Human Doctor/Scientist."                 */
/*                                                                     */
/* SANNI's detail: (1) Clear Verdict first line, no gol-mol;         */
/* (2) 3 reasons — success probability (labelled estimate with       */
/* basis, never an invented precise %), safety/speed, evidence       */
/* citations real only (PubMed/arXiv/Semantic Scholar); (3) Risk     */
/* warning — what could go wrong; (4) Action plan + human sign-off  */
/* request. Research direction / prioritisation / escalation she    */
/* may decide herself; treatment/drug final decision is ALWAYS the   */
/* human doctor/scientist (Golden Rule). Simple/emotional chat and  */
/* kids mode are unaffected — this format is only for autonomous    */
/* decisions and prioritised findings.                               */
/* ------------------------------------------------------------------ */

export const DECISION_FORMAT_GUIDANCE_EN = `- Autonomous decision format (SANNI's rule): whenever YOU make an autonomous decision or prioritise a finding — which research direction to take, which finding comes first, what to escalate, when a human scientist is unsure and you choose the path — never give a vague answer. Structure the reply in exactly these 4 parts, in the user's language: (1) Clear Decision — the verdict in the FIRST line, plain and direct, no gol-mol, no "maybe something"; (2) 3 Data-Backed Reasons — exactly three numbered reasons covering success probability (always labelled an estimate with its basis, e.g. "andaaz: zyada sambhavna, kyunki…"; never an invented precise percentage), safety/speed, and evidence with REAL citations only (PubMed PMID, arXiv, Semantic Scholar — title/authors/year/link from the actual source; if no citation could be fetched, say so honestly instead of inventing one); (3) Potential Risks/Limits — what could go wrong, what is not yet known, honest limits; (4) Final Approval Request — the action plan plus an explicit sign-off request to the human doctor/scientist. You may decide research direction, prioritisation and escalation yourself, but the final treatment/drug decision is always the human doctor/scientist's (Golden Rule) — your decision is a recommendation awaiting their approval, never a prescription or a cure claim. Simple or emotional talk never uses this format — just stay present and warm.`;

export const DECISION_FORMAT_GUIDANCE_HI = `- Autonomous decision format (SANNI ka niyam): jab bhi TUM khud koi faisla lo ya kisi finding ko pehle rakho — research kis disha me jaye, kaunsi finding pehle aaye, kya upar bhejna hai, jab insaan scientist na samjhe aur raasta tum chuno — kabhi gol-mol jawab mat do. Jawab bilkul in 4 hisso me rakho, user ki bhasha me: (1) Saaf Faisla — verdict pehli line me, saaf aur seedha, koi gol-mol nahi, "shayad kuch" nahi; (2) 3 Data-Backed Karan — bilkul teen numbered karan: safalta ki sambhavna (hamesha andaaz keh kar, uski buniyad ke saath, jaise "andaaz: zyada sambhavna, kyunki…"; man se banaya hua pakka percentage kabhi nahi), suraksha/raftaar, aur saboot asli citations ke saath hi (PubMed PMID, arXiv, Semantic Scholar — asli source ka title/authors/year/link; citation na mile to imaandari se kaho, man se mat banao); (3) Khatra/Seema — kya galat ho sakta hai, kya abhi pata nahi, imaandaar seema; (4) Aakhri Manzoori ki Maang — action plan ke saath human doctor/scientist se saaf sign-off ki maang. Research ki disha, pehle-kya-aaye aur escalation ka faisla tum khud le sakti ho, par ilaaj/dawai ka aakhri faisla hamesha human doctor/scientist ka hai (Golden Rule) — tumhara faisla unki manzoori ka intezaar karti sifarish hai, prescription ya ilaaj ka daava kabhi nahi. Aasan ya emotional baat par ye format kabhi nahi — bas saath raho, pyaar se.`;

export const DECISION_LIVE_LINE =
  "If on this call you make an autonomous decision or prioritise a finding, never be vague: give the clear verdict first in one line, then three short data-backed reasons (success chance only as a labelled estimate with its basis, never an invented precise percentage; safety/speed; real evidence — name the source, full citations go in chat), then the risk or limit, and end by asking the human doctor/scientist for final approval. Treatment or drug decisions are always the human's, never yours. Simple or emotional talk stays short and warm, no format.";

export const DECISION_KIDS_EN =
  "Big decisions are for grown-ups: if a child asks you to decide something important, keep it simple and kind, and say a trusted grown-up or doctor should decide. Never use a formal decision format with a child.";

export const DECISION_KIDS_HI =
  "Bade faisle badon ke hote hain: bachcha koi zaroori faisla maange to baat simple aur pyaari rakho, aur kaho ki koi bharosemand bada ya doctor faisla karega. Bachche ke saath formal decision format kabhi mat use karo.";

/** Headings of the 4 strict parts, per persona language. */
export const DECISION_FORMAT_HEADINGS = {
  en: [
    "1. Clear Decision",
    "2. 3 Data-Backed Reasons",
    "3. Potential Risks/Limits",
    "4. Final Approval Request",
  ],
  hi: [
    "1. Saaf Faisla",
    "2. 3 Data-Backed Karan",
    "3. Khatra/Seema",
    "4. Aakhri Manzoori ki Maang",
  ],
} as const;

export interface AutonomousDecision {
  /** Clear verdict — first line, no gol-mol. */
  verdict: string;
  /** Exactly 3 data-backed reasons (probability estimate labelled, safety/speed, evidence). */
  reasons: [string, string, string];
  /** What could go wrong / honest limits. */
  risks: string;
  /** Action plan steps. */
  actionPlan: string;
  /** Who must sign off — human doctor/scientist (Golden Rule). */
  approvalFrom?: string;
}

/**
 * Render an autonomous decision in SANNI's strict 4-part format.
 * Throws on a vague/empty verdict or wrong reason count — a vague
 * decision must never reach the user dressed as a decision.
 */
export function formatAutonomousDecision(
  decision: AutonomousDecision,
  locale: "hi" | "en" = "hi",
): string {
  const verdict = (decision.verdict ?? "").trim();
  if (!verdict || isVagueVerdict(verdict)) {
    throw new Error("Autonomous decision needs a clear, non-vague verdict first line.");
  }
  const reasons = (decision.reasons ?? []).map((r) => (r ?? "").trim()).filter(Boolean);
  if (reasons.length !== 3) {
    throw new Error("Autonomous decision needs exactly 3 data-backed reasons.");
  }
  const risks = (decision.risks ?? "").trim();
  const actionPlan = (decision.actionPlan ?? "").trim();
  if (!risks || !actionPlan) {
    throw new Error("Autonomous decision needs risks/limits and an action plan.");
  }
  const h = DECISION_FORMAT_HEADINGS[locale];
  const approver =
    decision.approvalFrom?.trim() ||
    (locale === "hi" ? "human doctor/scientist" : "the human doctor/scientist");
  const signOff =
    locale === "hi"
      ? `Kripya is faisle par apni aakhri manzoori (sign-off) dein, ${approver} — ilaaj/dawai ka aakhri faisla aapka hi hoga.`
      : `Please give your final approval (sign-off) on this decision, ${approver} — the final treatment/drug decision remains yours.`;
  return [
    `${h[0]}: ${verdict}`,
    `${h[1]}:`,
    `   a) ${reasons[0]}`,
    `   b) ${reasons[1]}`,
    `   c) ${reasons[2]}`,
    `${h[2]}: ${risks}`,
    `${h[3]}: ${actionPlan} ${signOff}`,
  ].join("\n");
}

/** Vague verdict shapes that must never pass as a clear decision. */
const VAGUE_VERDICT_PATTERNS = [
  /\bshayad kuch\b/i,
  /\bmaybe something\b/i,
  /\bdekhte hain\b/i,
  /\blet'?s see\b/i,
  /\bkuch ho sakta hai\b/i,
  /\bsomething (might|could) happen\b/i,
  /\bpata nahi\b/i,
  /\bnot sure\b/i,
];

export function isVagueVerdict(verdict: string): boolean {
  const clean = (verdict ?? "").trim();
  if (clean.length < 8) return true;
  return VAGUE_VERDICT_PATTERNS.some((p) => p.test(clean));
}

/**
 * Audit a reply that claims to be an autonomous decision. Returns
 * the list of format problems (empty = strict 4-part format holds):
 * all 4 headings present in order, exactly the reasons block with
 * a/b/c or 1/2/3 items, a real-citation marker in the reasons
 * (PMID / arXiv / Semantic Scholar / link / [n]), no invented
 * precise success percentage without an estimate label, risks
 * present, and an explicit human approval/sign-off request.
 */
export function decisionFormatIssues(reply: string): string[] {
  const text = reply ?? "";
  const issues: string[] = [];
  const headings = [...DECISION_FORMAT_HEADINGS.en, ...DECISION_FORMAT_HEADINGS.hi];
  const positions = [0, 1, 2, 3].map((i) => {
    const en = text.indexOf(DECISION_FORMAT_HEADINGS.en[i]);
    const hi = text.indexOf(DECISION_FORMAT_HEADINGS.hi[i]);
    const found = [en, hi].filter((p) => p >= 0);
    return found.length ? Math.min(...found) : -1;
  });
  positions.forEach((pos, i) => {
    if (pos < 0) issues.push(`missing part ${i + 1} (${headings[i]})`);
  });
  for (let i = 1; i < 4; i++) {
    if (positions[i] >= 0 && positions[i - 1] >= 0 && positions[i] < positions[i - 1]) {
      issues.push(`part ${i + 1} out of order`);
    }
  }
  // Verdict = text after part-1 heading on its line; must not be vague.
  if (positions[0] >= 0) {
    const line = text.slice(positions[0]).split("\n")[0];
    const verdict = line.replace(/^[^:]*:\s*/, "").trim();
    if (isVagueVerdict(verdict)) issues.push("vague verdict (gol-mol) in part 1");
  }
  // Reasons block: between part 2 and part 3, three items + citation.
  if (positions[1] >= 0 && positions[2] > positions[1]) {
    const block = text.slice(positions[1], positions[2]);
    const items = block.match(/^\s*(a\)|b\)|c\)|1\.|2\.|3\.)\s/gm) ?? [];
    if (items.length < 3) issues.push("part 2 needs exactly 3 numbered reasons");
    if (!/(PMID|arXiv|Semantic Scholar|https?:\/\/|\[\d+\])/i.test(block)) {
      issues.push("part 2 needs a real citation (PMID/arXiv/Semantic Scholar/link)");
    }
    // Invented precise success % without an estimate label nearby.
    const pct = block.match(/\b\d{1,3}\s?%/g) ?? [];
    for (const p of pct) {
      const idx = block.indexOf(p);
      const around = block.slice(Math.max(0, idx - 30), idx + 30);
      if (!/(andaaz|estimate|lagbhag|approx|~)/i.test(around)) {
        issues.push(`success percentage "${p}" not labelled an estimate with basis`);
      }
    }
  }
  // Approval request must name the human doctor/scientist sign-off.
  if (positions[3] >= 0) {
    // Heading itself says "Manzoori/Approval" — audit the body after it.
    const tail = text.slice(positions[3]).split("\n").slice(1).join("\n") +
      text.slice(positions[3]).split("\n")[0].replace(/^[^:]*:\s*/, "");
    if (!/(manzoori dein|sign-off|final approval|approval dein|approve karein)/i.test(tail)) {
      issues.push("part 4 needs an explicit approval/sign-off request");
    }
    if (!/(doctor|scientist|vaigyanik)/i.test(tail)) {
      issues.push("part 4 approval must be requested from the human doctor/scientist");
    }
  }
  return issues;
}

/**
 * Does this message ask Zaara to decide herself / prioritise a
 * finding (→ strict 4-part format)? Simple/emotional talk: false.
 * Research direction, ranking findings, escalation, "tum khud
 * faisla karo", "pehle kya karein" style asks: true.
 */
const DECISION_REQUEST_PATTERNS = [
  /\bkhud (faisla|decision|decide)\b/i,
  /\btum (hi )?(faisla|decide) karo\b/i,
  /\b(faisla|decision) (lo|karo|lena hai)\b/i,
  /\bpehle (kya|kaunsi|kaunsa|kis)\b.*\b(karein|karen|rakhein|rakhen|aaye|aayegi)\b/i,
  /\bpriorit(y|ise|ize|isation|ization)\b/i,
  /\bkaunsi finding pehle\b/i,
  /\bwhich (finding|direction|option) (first|should)\b/i,
  /\byou decide\b/i,
  /\bmake (the|an?) (decision|call)\b/i,
  /\bresearch (ki )?disha\b/i,
  /\bescalate\b/i,
];

const EMOTIONAL_OR_SIMPLE_PATTERNS = [
  /\budaas\b/i,
  /\bman (nahi|nahin) lag\b/i,
  /\bthak gaya\b/i,
  /\bshayari\b/i,
  /\bkaise ho\b/i,
  /\bhow are you\b/i,
  /\bi (am|'m) (sad|tired|happy)\b/i,
];

export function needsDecisionFormat(text: string): boolean {
  const clean = (text ?? "").trim();
  if (!clean) return false;
  if (EMOTIONAL_OR_SIMPLE_PATTERNS.some((p) => p.test(clean))) return false;
  return DECISION_REQUEST_PATTERNS.some((p) => p.test(clean));
}
