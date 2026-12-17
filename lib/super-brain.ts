/**
 * Zaara Dual-Brain Architecture (2026-12-12, SANNI's spec).
 *
 * Two brains, one Zaara:
 * - Fast Conversational Layer (the heart): chat + Live call exactly
 *   as warm and fast as before. It answers simple, emotional and
 *   general talk itself, instantly.
 * - Async Super-Brain Agent (the mind): when a HARD task arrives —
 *   complex planning, code write+run, explicit deep research,
 *   multi-step work, a report/file to create — the fast layer
 *   acknowledges in her soft voice at once ("Suno... ye thoda gehra
 *   kaam hai, main peeche soch kar laati hoon, tum baat karte raho")
 *   and hands the task to the Super-Brain, which works in the
 *   background (Planner + Deep Search + Code Execution + Shared
 *   Memory) through the existing workers queue (max 5 concurrent).
 *   The conversation never blocks. The result returns as her own
 *   warm message: short spoken-style summary first, detail below.
 *
 * Detection honesty (the Wikipedia bug must never return): simple,
 * emotional and general questions NEVER spawn the Super-Brain.
 * Explicit asks ("gehri research karo", "plan banao", "code likho
 * aur chalao") and clearly multi-step tasks do. In between, the
 * fast layer answers and offers: "Chaho to ispar gehri soch kar
 * laaun?" Search inside the Super-Brain still obeys the
 * needsWebSearch / explicit-research gate (lib/search.ts) — a hard
 * planning task with no real-time need runs with NO search at all.
 *
 * This file is the shared brain-stem: detection, acknowledgement,
 * plan steps, result composition and the on-device pending-task
 * store (so a result that finishes while the chat is closed waits
 * and greets her user on next open — a website cannot notify a
 * closed phone, and she says so honestly). No "@/..." imports, so
 * it can be unit-checked alone. The background pipeline itself
 * lives in lib/super-brain-run.ts (server) and runs as a worker
 * job of type "superbrain" (lib/workers.ts).
 */

import { needsWebSearch } from "./search";
import { needsDeepResearch } from "./research";
import { isScientificResearchAsk } from "./papers";
import { detectMedicalIntent } from "./medical";
import { detectDomain, isCrossDomainSynthesisAsk, type DomainId } from "./domain-router";
import {
  isSimulationAsk,
  isWeaponDesignRequest,
  needsCalculationVerification,
} from "./simulation";
import { salaamFor } from "./time-greeting";

/* ------------------------------------------------------------------ */
/* Detection — hard task, offer, or fast-layer answer                  */
/* ------------------------------------------------------------------ */

export type SuperBrainKind = "task" | "offer" | "none";

export interface SuperBrainDetection {
  kind: SuperBrainKind;
  /** Why — for diagnostics/tests, never shown as fake progress. */
  reason: string;
  /** Search may run inside the Super-Brain (gate already checked). */
  searchAllowed: boolean;
  /** A safe code check may run inside the Super-Brain. */
  codeAllowed: boolean;
  /** Scientific research ask — Researcher reads real papers (arXiv/Semantic Scholar). */
  scientific?: boolean;
  /** Advanced simulation ask — first-principles, defensive framing, Critic safety check. */
  simulation?: boolean;
  /** Calculation must be verified by the Coder running maths, never guessed. */
  calculation?: boolean;
  /** Medical & health knowledge ask — PubMed sources, safety rules, disclaimer. */
  medical?: boolean;
  /** Co-Pilot domain routing: primary field + all fields joined. */
  domain?: DomainId;
  domains?: DomainId[];
  /** Cross-domain synthesis ask — Strategist joins the fields. */
  crossDomain?: boolean;
}

/**
 * Emotional / personal talk — the fast layer's own ground. Even a
 * long emotional message never spawns the Super-Brain; she stays
 * present instead of disappearing into background work.
 */
const EMOTIONAL_SIGNALS = [
  "udaas", "udas", "sad", "dukhi", "pareshan", "tension", "akela",
  "akeli", "lonely", "rona", "ro raha", "ro rahi", "dil toota",
  "gussa", "naraz", "thak gaya", "thak gayi", "neend nahi",
  "miss kar", "yaad aa rahi", "baat karo", "baat karte hain",
  "shayari", "kahani sunao", "gaana", "joke", "hasao",
  "tum kaisi ho", "tum kaise ho", "kya haal", "kaise ho",
  "i feel", "i am sad", "i'm sad", "feeling low", "depressed",
  "anxious", "stressed", "i miss",
];

/** Explicit deep-work asks — she hands these to the Super-Brain. */
const EXPLICIT_TASK_SIGNALS = [
  "gehri research", "gehrai se research", "deep research",
  "research karo", "research karke", "khoj karke batao",
  "gehri soch", "gehrai se socho", "soch kar laao", "soch kar lao",
  "plan banao", "poora plan", "pura plan", "roadmap banao",
  "strategy banao", "step-by-step plan", "step by step plan",
  "report banao", "report bana do", "file banao", "document banao",
  "analysis karo", "analyse karo", "analyze karo", "vishleshan",
  "code likho aur chalao", "code likh kar chalao",
  "code banao aur chalao", "program likho aur chalao",
  "write code and run", "write and run",
  "super brain", "super-brain", "background me karo",
  "background mein karo", "peeche soch",
];

/** Multi-step shape: several asks chained in one message. */
function looksMultiStep(lower: string): boolean {
  const chains =
    (lower.match(/\b(aur phir|phir uske baad|uske baad|pehle .{0,40} phir|first .{0,40} then|and then)\b/g) ?? [])
      .length;
  const asks =
    (lower.match(/\b(banao|likho|batao|samjhao|compare karo|check karo|nikalo|make|write|explain|compare)\b/g) ?? [])
      .length;
  return chains >= 1 && asks >= 2;
}

/**
 * Decide which brain takes this message.
 *
 * - "task": explicit deep-work ask, or a clearly multi-step hard
 *   task. The fast layer acknowledges instantly and the
 *   Super-Brain works in the background.
 * - "offer": medium-hard (detailed comparison, long how-to) — the
 *   fast layer answers itself and offers the deep think.
 * - "none": simple, emotional, general — fast layer only. This is
 *   the default; when in doubt she answers directly.
 *
 * Kids mode: the Super-Brain still helps with study/project work,
 * simply and without any personal tone; emotional talk stays with
 * the fast layer exactly as for adults.
 */
export function detectSuperBrainTask(
  text: string,
  opts: { kids?: boolean } = {},
): SuperBrainDetection {
  const lower = (text ?? "").toLowerCase().trim();
  // HARD LINE (Simulation framework 2026-12-12): weapon design /
  // disablement engineering / hacking never spawns the swarm,
  // whatever framing words surround it. The chat route answers
  // with the warm refusal + defensive alternative deterministically.
  if (isWeaponDesignRequest(text)) {
    return {
      kind: "none",
      reason: "weapon-design-refused",
      searchAllowed: false,
      codeAllowed: false,
      scientific: false,
      simulation: false,
      calculation: false,
      medical: false,
    };
  }
  const medicalIntent = detectMedicalIntent(text);
  const medical = medicalIntent.isMedical;
  const domainDetection = detectDomain(text);
  const domain = domainDetection.primary;
  const domains = domainDetection.domains;
  const crossDomain = isCrossDomainSynthesisAsk(text);
  const scientific = isScientificResearchAsk(text);
  const simulation = isSimulationAsk(text);
  const calculation = needsCalculationVerification(text);
  const searchAllowed = needsWebSearch(text) || needsDeepResearch(text) || scientific || medicalIntent.needsResearch;
  const codeAllowed =
    calculation ||
    (/code|program|script|function|python|javascript/.test(lower) &&
      /chalao|run|output|test karo|check karo/.test(lower)) ||
    // Data analysis ask with real numbers to crunch (Coder stats).
    (/analyse|analyze|analysis|vishleshan|average|mean|median|statistics/.test(lower) &&
      /\d/.test(lower));
  if (!lower) return { kind: "none", reason: "empty", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };

  const emotional = EMOTIONAL_SIGNALS.some((s) => lower.includes(s));
  const explicit = EXPLICIT_TASK_SIGNALS.some((s) => lower.includes(s));

  // Emotional talk wins over everything except an explicit deep-work
  // ask in the same breath ("udaas hoon, aur ek plan banao" — she
  // first stays present; the plan can be asked again). No — if he
  // explicitly asked for the work, do the work AND stay warm in the
  // acknowledgement. Pure emotional talk never spawns a job.
  if (emotional && !explicit && !scientific) {
    return { kind: "none", reason: "emotional-talk", searchAllowed: false, codeAllowed: false, scientific: false, simulation: false, calculation: false, medical, domain, domains, crossDomain };
  }

  if (explicit) {
    return { kind: "task", reason: "explicit-deep-work", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };
  }

  // Cross-domain synthesis (Co-Pilot Engine 3): fields explicitly
  // joined ("Law aur Finance jod kar plan banao") go to the swarm
  // so Strategist joins them, Critic hunts hidden risks at the
  // joins, and the result ends in an action plan.
  if (crossDomain) {
    return { kind: "task", reason: "cross-domain-synthesis", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };
  }

  // Medical research ask (Medical Mode 2026-12-12): Researcher
  // reads real PubMed studies alongside papers, Critic checks
  // diagnosis/dosage language, disclaimer ends the answer.
  // Emergency/prescription never reach here — the chat route
  // answers those deterministically before any job is created;
  // a plain symptom/report stays with the fast layer + persona.
  if (medicalIntent.needsResearch) {
    return { kind: "task", reason: "medical-research", searchAllowed: true, codeAllowed: false, scientific, simulation: false, calculation: false, medical: true, domain, domains, crossDomain };
  }

  // Scientific research ask (Research System 2026-12-12): Planner
  // splits it into sub-questions, Researcher reads real papers
  // (arXiv + Semantic Scholar), Coder analyses, Critic verifies
  // claims against sources. Simple/emotional talk never lands here
  // — isScientificResearchAsk is phrase-bound.
  if (scientific) {
    return { kind: "task", reason: "scientific-research", searchAllowed: true, codeAllowed, scientific: true, simulation, calculation, medical, domain, domains, crossDomain };
  }

  // Advanced simulation ask (2026-12-12): first-principles
  // modelling of a hypothetical scenario. Strategist states
  // assumptions, Researcher cites real papers when the gate
  // allows, Coder MUST verify any calculation by running the
  // maths, Critic checks fallacies + safety compliance +
  // accuracy. Weapon design never reaches here (refused above).
  if (simulation) {
    return { kind: "task", reason: "simulation", searchAllowed, codeAllowed, scientific, simulation: true, calculation, medical, domain, domains, crossDomain };
  }

  // Kids: a school project / essay / homework plan is real work for
  // the Super-Brain; a single homework question is answered fast.
  if (opts.kids && /project banao|essay likho|nibandh|homework plan|study plan|padhai ka plan/.test(lower)) {
    return { kind: "task", reason: "kids-study-task", searchAllowed, codeAllowed: false, scientific, simulation: false, calculation: false, medical, domain, domains, crossDomain };
  }

  // Clearly multi-step hard task: chained asks in a long message.
  if (lower.length >= 180 && looksMultiStep(lower)) {
    return { kind: "task", reason: "multi-step", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };
  }

  // Medium-hard: detailed comparison / long how-to. She answers
  // herself and offers the deep think — never silently spawns work.
  const mediumHard =
    /compare|tulna|kaun sa behtar|konsa behtar|which is better|pros and cons|fayde aur nuksan/.test(lower) ||
    (lower.length >= 220 && /\b(kaise|how|kyun|why)\b/.test(lower));
  if (mediumHard) {
    return { kind: "offer", reason: "medium-hard", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };
  }

  return { kind: "none", reason: "fast-layer", searchAllowed, codeAllowed, scientific, simulation, calculation, medical, domain, domains, crossDomain };
}

/* ------------------------------------------------------------------ */
/* Acknowledgement — her soft voice, instantly                         */
/* ------------------------------------------------------------------ */

/**
 * The instant acknowledgement the fast layer speaks while the
 * Super-Brain starts behind her. Warm, short, honest: she says she
 * is thinking behind the scenes and the talk can continue.
 */
export function superBrainAck(locale: "hi" | "en", opts: { kids?: boolean } = {}): string {
  if (opts.kids) {
    return locale === "hi"
      ? "Theek hai, main ispar achhe se soch kar laati hoon. Tab tak tum mujhse baat karte raho, jawab yahin aa jayega."
      : "Okay, I will think about this properly and bring the answer here. You can keep talking to me meanwhile.";
  }
  return locale === "hi"
    ? "Suno... ye thoda gehra kaam hai, main peeche soch kar laati hoon. Tum baat karte raho, jawab yahin aa jayega."
    : "Listen... this needs a deeper think, so I am working on it behind our talk. Keep chatting with me — the answer will arrive right here.";
}

/** The offer line for medium-hard questions (fast layer answers first). */
export function superBrainOffer(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Chaho to ispar gehri soch kar laaun? Bas bol do — 'gehri soch karo'."
    : "Want me to think deeper on this? Just say — 'think deeper'.";
}

/* ------------------------------------------------------------------ */
/* Plan steps + phases — real names only, English chrome               */
/* ------------------------------------------------------------------ */

export type SuperBrainPhase =
  | "queued"
  | "planning"
  | "remembering"
  | "searching"
  | "coding"
  | "thinking"
  | "writing"
  | "done"
  | "failed"
  | "cancelled";

/** Calm English status-card label for each real phase. */
export const SUPER_BRAIN_PHASE_LABELS: Record<SuperBrainPhase, string> = {
  queued: "Waiting for a free slot",
  planning: "Planning the steps",
  remembering: "Checking what I remember",
  searching: "Searching real sources",
  coding: "Running a safe code check",
  thinking: "Thinking it through",
  writing: "Writing your answer",
  done: "Done",
  failed: "Could not finish",
  cancelled: "Cancelled",
};

/** Specialist working in each phase — shown on the progress card. */
export const SUPER_BRAIN_PHASE_SPECIALIST: Partial<Record<SuperBrainPhase, string>> = {
  planning: "Strategist",
  remembering: "Strategist",
  searching: "Researcher",
  coding: "Coder",
  thinking: "Critic",
  writing: "Zaara",
};

/**
 * The honest starting plan, shown before the planner refines it.
 * Only steps that will really run are listed: no searching step
 * when the gate is closed, no code step when no code check runs.
 */
export function initialPlanSteps(detection: SuperBrainDetection): string[] {
  const steps = ["Planning the steps", "Checking what I remember"];
  if (detection.medical) steps.push("Reading medical research (PubMed)");
  else if (detection.scientific) steps.push("Reading research papers");
  else if (detection.searchAllowed) steps.push("Searching real sources");
  if (detection.calculation) steps.push("Verifying the calculation");
  else if (detection.codeAllowed) steps.push("Running a safe code check");
  steps.push("Thinking it through", "Writing your answer");
  return steps;
}

/* ------------------------------------------------------------------ */
/* Result composition — her voice, summary first                       */
/* ------------------------------------------------------------------ */

/**
 * Compose the finished result as her own warm message: a short
 * spoken-style summary first, the full detail below when there is
 * more. Never a raw report dump. Kids mode: simple, no personal
 * tone.
 */
export function composeSuperBrainResult(
  summary: string,
  detail: string,
  locale: "hi" | "en",
  opts: { kids?: boolean } = {},
): string {
  const cleanSummary = (summary ?? "").trim();
  const cleanDetail = (detail ?? "").trim();
  const opener = opts.kids
    ? locale === "hi"
      ? "Ho gaya, soch kar le aayi hoon."
      : "Done — I thought it through."
    : locale === "hi"
      ? "Suno, wo kaam ho gaya."
      : "Listen, that work is done.";
  const parts = [opener];
  if (cleanSummary) parts.push(cleanSummary);
  if (cleanDetail && cleanDetail !== cleanSummary) parts.push(cleanDetail);
  return parts.join("\n\n");
}

/** Honest failure message in her voice — never a fake result. */
export function superBrainFailureText(locale: "hi" | "en", reason?: string): string {
  const base =
    locale === "hi"
      ? "Suno, wo gehra kaam abhi poora nahi ho paya — main andaze se jawab nahi banaungi. Ek baar phir bol do, main dobara koshish karungi."
      : "Listen, that deeper work could not finish just now — I will not invent an answer. Ask me once more and I will try again.";
  return reason ? `${base}\n(${reason})` : base;
}

/* ------------------------------------------------------------------ */
/* Pending tasks on the device — result waits, greets on next open     */
/* ------------------------------------------------------------------ */

export const SUPER_BRAIN_PENDING_KEY = "zaara.superbrain.pending.v1";

export interface PendingSuperBrainTask {
  jobId: string;
  /** The user's task in their own words (for resume + deletion scrub). */
  task: string;
  /** Chat the result belongs to. */
  sessionId: string;
  createdAt: number;
  /** Set when the server registry lost the job and it was re-sent once. */
  resumed?: boolean;
}

function readPendingRaw(): PendingSuperBrainTask[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(SUPER_BRAIN_PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingSuperBrainTask[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.jobId && p.task) : [];
  } catch {
    return [];
  }
}

function writePending(list: PendingSuperBrainTask[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: an empty list removes the key itself — no
    // empty shell left behind in the system.
    if (list.length === 0) localStorage.removeItem(SUPER_BRAIN_PENDING_KEY);
    else localStorage.setItem(SUPER_BRAIN_PENDING_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Storage blocked — the in-chat status card still works this session.
  }
}

export function loadPendingSuperBrainTasks(): PendingSuperBrainTask[] {
  return readPendingRaw();
}

export function addPendingSuperBrainTask(task: PendingSuperBrainTask): void {
  const list = readPendingRaw().filter((p) => p.jobId !== task.jobId);
  list.push(task);
  writePending(list);
}

export function removePendingSuperBrainTask(jobId: string): void {
  writePending(readPendingRaw().filter((p) => p.jobId !== jobId));
}

export function updatePendingSuperBrainTask(
  jobId: string,
  patch: Partial<PendingSuperBrainTask>,
): void {
  writePending(
    readPendingRaw().map((p) => (p.jobId === jobId ? { ...p, ...patch } : p)),
  );
}

/** Remove every pending task (clear-all-memory / true deletion). */
export function clearPendingSuperBrainTasks(): void {
  writePending([]);
}

/** Remove pending tasks whose text contains the needle (deletion scrub). */
export function scrubPendingSuperBrainTasks(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readPendingRaw();
  const after = before.filter((p) => !p.task.toLowerCase().includes(clean));
  if (after.length !== before.length) writePending(after);
  return before.length - after.length;
}

/**
 * Morning summary — honest background loop. Work queued while the
 * app was closed runs on next open (or the daily cron); when it
 * finishes she greets with it in her voice. A website cannot work
 * or notify while closed on a free plan, and she never fakes 24/7.
 */
export function morningSummaryText(
  summaries: string[],
  locale: "hi" | "en",
): string {
  const clean = summaries.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  const head =
    locale === "hi"
      ? `${salaamFor("hi")}... tumhare peeche jo kaam chal raha tha, wo ho gaya.`
      : `${salaamFor("en")}... the work running behind our talk is done.`;
  return [head, ...clean.map((s) => `• ${s}`)].join("\n");
}

/** Honest background-loop label for UI (English chrome). */
export const BACKGROUND_LOOP_NOTE =
  "Background work runs while Zaara is open, on the daily schedule, or when you next open the app — she cannot work or notify while the app is closed on the free plan.";
