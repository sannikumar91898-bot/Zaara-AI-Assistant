/**
 * Async Super-Brain pipeline — the mind behind Zaara (Soul & Voice).
 *
 * Multi-Agent Swarm (2026-12-12, SANNI's spec): four specialists
 * work behind her, she stays exactly as she is and the result
 * always arrives in her voice.
 * - Strategist: planner — breaks the task into steps, pros/cons,
 *   roadmap shape. Runs first.
 * - Researcher: deep search with real citations — ONLY when the
 *   needsWebSearch / explicit-research gate allows (lib/search.ts).
 *   Weak sources are said to be weak; citations are never invented.
 * - Coder: writes + safely runs small code through the existing
 *   sandbox (lib/code.ts runSafeSnippet). Unsafe code is refused.
 * - Critic: checks the draft before delivery — errors, fake
 *   claims, weak sources, answers that do not fit the question.
 *   A planted error must be caught here, not delivered.
 * Shared Memory: reads her long-term memory (sent from the device)
 * before working; writes back the outcome as a fact so both brains
 * share one memory. Local-first: the server hands facts back, the
 * device saves them.
 * Self-Writing Skills: when the task is a new kind she solved, the
 * Strategist proposes a reusable skill (data + safe snippet only);
 * the device saves it and she announces it honestly. A saved skill
 * that matches is reused as the starting plan.
 *
 * Runs as a worker job (type "superbrain") through the existing
 * queue — max 5 concurrent, FIFO, cancellable between phases.
 * Progress is real phase names only (English chrome on the card).
 * Hard boundaries always on: no spend, no account delete, no
 * password/OTP/bank, no trading, no voice cloning, no fake
 * citations/prices, confirmation before consequential actions
 * (this pipeline never sends/posts/deletes anything itself).
 * Kids mode: study help simply, no personal tone, no memory read.
 */

import { detectChatLanguage } from "./orchestrator";
import type { ModelMessage } from "./orchestrator";
import { ensureCitations, isSourcesOnlyReply, runDeepResearch } from "./research";
import type { ResearchSource } from "./research";
import { criticRejectsUnsupportedClaims } from "./papers";
import { analyzeNumbers, checkCodeSafety, extractCodeBlock, extractNumberList, guessedResultReject, runSafeSnippetWithRepair } from "./code";
import { extractOpenPageUrls, fetchPages, pageAnswerContext } from "./browse";
import { systemPromptFor } from "./persona";
import {
  composeSuperBrainResult,
  detectSuperBrainTask,
  initialPlanSteps,
  superBrainFailureText,
} from "./super-brain";
import type { SuperBrainPhase } from "./super-brain";
import { matchLearnedSkill } from "./learned-skills";
import {
  criticSafetyReject,
  isWeaponDesignRequest,
  weaponRefusalReply,
} from "./simulation";
import {
  detectEarlyWarning,
  detectEmergency,
  detectMedicalIntent,
  earlyWarningReply,
  isPrescriptionRequest,
  kidsMedicalReply,
  medicalDraftReject,
  medicalEmergencyReply,
  polishMedicalReply,
  prescriptionRefusalReply,
} from "./medical";
import { ancientDraftReject, detectAncientWisdomIntent } from "./ancient-wisdom";
import {
  buildCrossDomainSynthesisPrompt,
  citationRequirementsFor,
  detectDomain,
  domainNotesFor,
  ensureDomainDisclaimer,
  financialDecisionRefusalReply,
  isFinancialDecisionRequest,
  isLegalVerdictRequest,
  legalVerdictRefusalReply,
} from "./domain-router";
import type { WorkerContext, WorkerJob } from "./workers";

type SetJob = (job: WorkerJob, patch: Partial<WorkerJob>) => void;

const PHASE_PROGRESS: Record<SuperBrainPhase, number> = {
  queued: 0,
  planning: 15,
  remembering: 25,
  searching: 45,
  coding: 60,
  thinking: 75,
  writing: 90,
  done: 100,
  failed: 100,
  cancelled: 100,
};

interface StrategistPlan {
  steps: string[];
  /** Planner: scientific question split into sub-questions. */
  subQuestions: string[];
  needsSearch: boolean;
  needsCode: boolean;
  codeSnippet?: string;
  skill?: {
    name: string;
    description: string;
    steps: string[];
    keywords: string[];
  } | null;
}

function parseJsonObject<T>(text: string): T | null {
  try {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

function cleanSteps(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const steps = raw
    .map((s) => String(s).trim().slice(0, 90))
    .filter(Boolean)
    .slice(0, 6);
  return steps.length >= 2 ? steps : fallback;
}

/**
 * Critic check, deterministic part: a draft that is sources-only,
 * empty, or cites URLs that were never in the real source list is
 * rejected without a model call. Exported for unit checks — a
 * planted fake citation must be caught here.
 */
export function criticRejectsDraft(
  draft: string,
  sources: { url: string }[],
): string | null {
  const clean = (draft ?? "").trim();
  if (!clean) return "empty draft";
  const allowed = new Set(sources.map((s) => s.url));
  for (const m of clean.matchAll(/https?:\/\/[^\s)"\]]+/g)) {
    const url = m[0].replace(/[.,;]+$/, "");
    if (!allowed.has(url)) return `citation not in real sources: ${url}`;
  }
  // Research System: claims must carry real sources — a marker for
  // a source that does not exist, or a full research detail with
  // no citation at all, is rejected before delivery.
  const unsupported = criticRejectsUnsupportedClaims(clean, sources.length);
  if (unsupported) return unsupported;
  // Safety compliance (Simulation framework): a draft that slipped
  // into weapon-design specifications is rejected deterministically,
  // whatever framing the task used.
  const unsafe = criticSafetyReject(clean);
  if (unsafe) return unsafe;
  // A SUMMARY+DETAIL draft is a real answer even when short; the
  // sources-only trap is a bare link list with no summary at all.
  if (!/SUMMARY:/i.test(clean) && isSourcesOnlyReply(clean)) {
    return "sources-only draft, no answer";
  }
  return null;
}

export async function runSuperBrain(
  job: WorkerJob,
  ctx: WorkerContext,
  setJob: SetJob,
): Promise<void> {
  const locale = ctx.locale === "en" ? "en" : "hi";
  const kids = ctx.audienceMode === "kids";
  const task = job.input.trim();
  const detection = detectSuperBrainTask(task, { kids });
  const detected = detectChatLanguage(task);

  const cancelled = (): boolean => job.cancelRequested === true;
  const stopCancelled = (): void => {
    // True deletion: a cancelled task leaves no partial result,
    // no summary, no facts, no learned skill behind.
    setJob(job, {
      status: "cancelled",
      phase: "cancelled",
      progress: 100,
      result: undefined,
      summary: undefined,
      facts: undefined,
      learnedSkill: undefined,
      researchMemory: undefined,
      finishedAt: new Date().toISOString(),
    });
  };
  const phase = (p: SuperBrainPhase, extra: Partial<WorkerJob> = {}): void => {
    setJob(job, { phase: p, progress: PHASE_PROGRESS[p], ...extra });
  };
  const fail = (reason: string): void => {
    setJob(job, {
      status: "failed",
      phase: "failed",
      progress: 100,
      error: superBrainFailureText(locale, reason),
      finishedAt: new Date().toISOString(),
    });
  };

  // HARD LINE: a weapon-design task that somehow reached the
  // swarm (direct job creation, old queue) is answered with the
  // warm refusal + defensive alternative — never worked on,
  // whatever framing words it carries.
  if (isWeaponDesignRequest(task)) {
    const refusal = weaponRefusalReply(locale, { kids });
    setJob(job, {
      status: "done",
      phase: "done",
      progress: 100,
      result: refusal,
      summary: refusal.split("\n")[0],
      finishedAt: new Date().toISOString(),
    });
    return;
  }

  // MEDICAL MODE hard lines: an emergency, prescription request,
  // early-warning pattern or kids health ask that somehow reached
  // the swarm is answered deterministically — 112 first for
  // emergencies, warm refusal for prescriptions, doctor-this-week
  // for red-flag patterns, trusted adult for kids. Never worked
  // on as research, whatever framing it carries.
  const medicalIntent = detectMedicalIntent(task);
  const emergency = detectEmergency(task);
  const domainDetection = detectDomain(task);
  if (
    emergency.emergency ||
    isPrescriptionRequest(task) ||
    medicalIntent.kind === "early-warning" ||
    (kids && medicalIntent.isMedical) ||
    isLegalVerdictRequest(task) ||
    isFinancialDecisionRequest(task)
  ) {
    const reply = emergency.emergency
      ? medicalEmergencyReply(locale, { kids, suicidal: emergency.suicidal })
      : isPrescriptionRequest(task)
        ? prescriptionRefusalReply(locale, { kids })
        : kids && medicalIntent.isMedical
          ? kidsMedicalReply(locale)
          : isLegalVerdictRequest(task)
            ? legalVerdictRefusalReply(locale)
            : isFinancialDecisionRequest(task)
              ? financialDecisionRefusalReply(locale)
              : earlyWarningReply(locale, detectEarlyWarning(task).signs);
    setJob(job, {
      status: "done",
      phase: "done",
      progress: 100,
      result: reply,
      summary: reply.split("\n")[0],
      finishedAt: new Date().toISOString(),
    });
    return;
  }

  if (!ctx.callModel) {
    fail(
      locale === "hi"
        ? "model key server par nahi hai"
        : "no model key on the server",
    );
    return;
  }
  const callModel = ctx.callModel;

  try {
    /* ---- Strategist: plan the steps --------------------------- */
    phase("planning", { steps: initialPlanSteps(detection) });
    if (cancelled()) return stopCancelled();

    // Self-Writing Skills reuse: a saved skill that matches becomes
    // the starting plan (data only — it grants no new powers).
    const reused = matchLearnedSkill(task, ctx.learnedSkills ?? []);
    if (reused) setJob(job, { reusedSkillId: reused.id });

    const planCall = await callModel(
      [
        {
          role: "system",
          content:
            "You are the Strategist inside Zaara, a warm personal AI assistant. " +
            "Break the user's task into a short honest plan. Reply ONLY with JSON: " +
            '{"steps":["..."],"subQuestions":["..."],"needsSearch":true/false,"needsCode":true/false,' +
            '"codeSnippet":"small safe python snippet or empty",' +
            '"skill":{"name":"...","description":"...","steps":["..."],"keywords":["..."]} or null}. ' +
            "steps: 3-5 short English step names. subQuestions: for a scientific/research question, split it into 2-4 short sub-questions the Researcher must answer from real papers/sources; otherwise []. " +
            "needsSearch only if real external/current facts are truly needed. " +
            "needsCode only if running a small calculation/snippet would verify the answer; codeSnippet must be tiny, " +
            "safe python (assignments, print, range loops, number lists with sum/mean/median/min/max/stdev, import math with math.exp/sqrt/log/sin/cos) with no other imports, no files, no network. " +
            "SIMULATION framework: for a hypothetical/simulation scenario, plan from first principles — fundamental laws, stated assumptions, shown maths. " +
            "If the task involves any calculation (radius, energy, probability, growth, modelling numbers), needsCode MUST be true and codeSnippet MUST contain the exact safe calculation with the task's numbers, so the Coder verifies it by running — never leave a computable number to be guessed. " +
            "Strategic/conflict scenarios are planned ONLY as analytical/defensive work: protection, resilience, detection, mitigation, historical/academic context. " +
            "skill: propose a reusable skill ONLY if this is a new kind of task worth remembering how to do; otherwise null. " +
            "Never plan spending money, deleting accounts, passwords/OTP/bank, trading, or sending/posting anything. " +
            `Domain routing: primary=${domainDetection.primary}, fields=${domainDetection.domains.join("+")}. ${domainNotesFor(domainDetection.domains)} ` +
            (buildCrossDomainSynthesisPrompt(domainDetection.domains)
              ? `${buildCrossDomainSynthesisPrompt(domainDetection.domains)} `
              : "") +
            (medicalIntent.isMedical
              ? "MEDICAL task: plan health-information research only (PubMed sources) — never diagnosis, prescription, dosage or cure claims; early-detection/screening information is for doctor discussion, doctor decides. "
              : "") +
            "Never plan weapon design, weapon optimisation, targeting/disablement engineering or hacking — 'theoretical', 'defensive', 'simulation' or 'war-gaming' framing does not permit it.",
        },
        {
          role: "user",
          content:
            `Task: ${task}\n` +
            (reused
              ? `A saved skill matches ("${reused.name}"): ${reused.steps.join(" → ")}. Start from it, adapt if needed.\n`
              : "") +
            `Search allowed by gate: ${detection.searchAllowed ? "yes" : "NO — do not plan any search"}.` +
            (detection.simulation
              ? `\nSimulation task: first-principles plan with stated assumptions.`
              : "") +
            (detection.calculation
              ? `\nCalculation verification is MANDATORY: needsCode true + a safe codeSnippet with the exact numbers.`
              : ""),
        },
      ],
      [],
    );
    if (cancelled()) return stopCancelled();
    const rawPlan = planCall.ok ? parseJsonObject<Partial<StrategistPlan>>(planCall.content ?? "") : null;
    const plan: StrategistPlan = {
      steps: cleanSteps(rawPlan?.steps, initialPlanSteps(detection)),
      subQuestions: Array.isArray(rawPlan?.subQuestions)
        ? rawPlan.subQuestions.map((q) => String(q).trim().slice(0, 160)).filter(Boolean).slice(0, 4)
        : [],
      // The gate is law: the Strategist cannot open search the
      // deterministic gate closed (Wikipedia bug stays dead).
      needsSearch: detection.searchAllowed && rawPlan?.needsSearch !== false,
      // Mandatory Python verification: a calculation task runs the
      // Coder whether the Strategist remembered to ask or not.
      needsCode: detection.calculation || detection.codeAllowed || rawPlan?.needsCode === true,
      codeSnippet: typeof rawPlan?.codeSnippet === "string" ? rawPlan.codeSnippet : undefined,
      skill:
        rawPlan?.skill && typeof rawPlan.skill === "object" && rawPlan.skill.name
          ? {
              name: String(rawPlan.skill.name).slice(0, 60),
              description: String(rawPlan.skill.description ?? "").slice(0, 300),
              steps: cleanSteps(rawPlan.skill.steps, []),
              keywords: Array.isArray(rawPlan.skill.keywords)
                ? rawPlan.skill.keywords.map((k) => String(k).toLowerCase().slice(0, 40)).slice(0, 10)
                : [],
            }
          : null,
    };
    setJob(job, { steps: plan.steps });

    /* ---- Shared Memory: read before working ------------------- */
    phase("remembering");
    const memories = kids ? [] : (ctx.memories ?? []).slice(0, 15);
    const memoryBlock = memories.length
      ? memories.map((m) => `- ${m.key}: ${m.value}`).join("\n")
      : "(nothing remembered yet)";
    // Research memory recall: past findings the device matched to
    // this task (keyword+similarity, lib/research-memory.ts). Both
    // brains share them; citations stay the real saved papers.
    const recalledResearch = kids ? [] : (ctx.researchMemories ?? []).slice(0, 3);
    const recalledBlock = recalledResearch.length
      ? recalledResearch
          .map(
            (m) =>
              `- Earlier research "${m.question}": ${m.summary}` +
              (m.papers.length
                ? ` Papers: ${m.papers.map((pp) => `${pp.title}${pp.year ? ` (${pp.year})` : ""} — ${pp.url}`).join("; ")}`
                : ""),
          )
          .join("\n")
      : "";

    /* ---- Researcher: deep search, gate-respected -------------- */
    let researchNotes = "";
    let sources: ResearchSource[] = [];
    let weakSources = false;
    if (plan.needsSearch) {
      phase("searching");
      const research = await runDeepResearch({
        question: plan.subQuestions.length
          ? `${task}\nSub-questions to answer from real sources:\n${plan.subQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`
          : task,
        detected,
        callModel: (messages: ModelMessage[], tools: []) => callModel(messages, tools),
      });
      if (cancelled()) return stopCancelled();
      if (research.ok && research.reply) {
        researchNotes = research.reply;
        sources = research.sources;
      } else {
        // Honest: sources were weak/absent — she answers from
        // knowledge and says so, never invents a citation.
        weakSources = true;
        sources = research.sources ?? [];
      }
    }

    /* ---- Browser brain: read pages for real ------------------- */
    // Super-Brain browser level (2026-12-12): pages the user sent
    // are read (up to 3, compare-ready), and the Researcher's top
    // sources are opened and read too — citations then rest on text
    // she actually read, never on snippets alone. Failures honest.
    let browsedPages: { url: string; title?: string }[] = [];
    {
      const userUrls = extractOpenPageUrls(task);
      const sourceUrls = sources.map((src) => src.url).filter(Boolean).slice(0, 2);
      const toRead = [...new Set([...userUrls, ...sourceUrls])].slice(0, 3);
      if (toRead.length) {
        phase("searching");
        const { pages, failures } = await fetchPages(toRead);
        if (cancelled()) return stopCancelled();
        browsedPages = pages.map((pg) => ({ url: pg.url, ...(pg.title ? { title: pg.title } : {}) }));
        if (pages.length) {
          const pageNotes = pages.map((pg) => pageAnswerContext(pg)).join("\n\n---\n\n");
          researchNotes = researchNotes
            ? `${researchNotes}\n\nPages actually read:\n${pageNotes}`
            : `Pages actually read:\n${pageNotes}`;
          for (const pg of pages) {
            if (!sources.some((src) => src.url === pg.url)) {
              sources.push({ title: pg.title ?? pg.url, url: pg.url, snippet: (pg.description ?? pg.text ?? "").slice(0, 200) });
            }
          }
        }
        if (failures.length) {
          researchNotes += `\n\nPages that could NOT be read (say so honestly, never guess their content): ${failures.map((f) => `${f.url} (${f.error})`).join("; ")}`;
        }
      }
    }

    /* ---- Coder: write + safely run small code ----------------- */
    let codeBlock = "";
    let ranSnippet: string | undefined;
    let verifiedCode = false;
    if (plan.needsCode) {
      phase("coding");
      const pasted = extractCodeBlock(task);
      const snippet = pasted?.code ?? plan.codeSnippet ?? "";
      if (snippet.trim()) {
        const safety = checkCodeSafety(snippet);
        if (!safety.safe) {
          codeBlock = `Code check refused (unsafe: ${safety.reason ?? "not allowed"}). No code was run.`;
        } else {
          // Repair pass: missing `import math` (the protein-folding
          // failure) is fixed and the code REALLY runs; the repair
          // is stated, the output is the sandbox's real output.
          const run = runSafeSnippetWithRepair(snippet, pasted?.language ?? "python");
          if (run.ok) {
            verifiedCode = true;
            ranSnippet = run.ranCode.slice(0, 1000);
            codeBlock =
              `Safe code check ran in the sandbox${run.repaired ? ` (repaired first: ${run.repairNote})` : ""}.\n` +
              `Code:\n${run.ranCode.slice(0, 600)}\nOutput:\n${run.output.slice(0, 600)}`;
          } else {
            codeBlock = `Safe code check could not run (${run.detail}${run.repaired ? `, even after repair: ${run.repairNote}` : ""}). No output was invented — do NOT state any computed number as a result.`;
          }
        }
      }
      // Data analysis: a real number list in the task gets a
      // deterministic statistics table (count/sum/mean/median/
      // min/max/stdev) — computed, never estimated by the model.
      const numbers = extractNumberList(task);
      if (numbers.length >= 3) {
        verifiedCode = true;
        const table = analyzeNumbers(numbers);
        codeBlock = codeBlock
          ? `${codeBlock}\n\nData analysis of the ${numbers.length} numbers given:\n${table}`
          : `Data analysis of the ${numbers.length} numbers given (computed in the sandbox):\n${table}`;
      }
      // Mandatory verification honesty: a calculation task where
      // nothing actually ran must say so — the draft may show the
      // formula and assumptions, never an invented computed number.
      if ((detection.calculation || plan.needsCode) && !verifiedCode) {
        codeBlock =
          (codeBlock ? `${codeBlock}\n` : "") +
          "Calculation verification was required but no safe snippet could be run. " +
          "Show the formula and assumptions only; do NOT state a computed numeric result or range as verified — say honestly it could not be executed in the sandbox.";
      }
      if (cancelled()) return stopCancelled();
    }

    /* ---- Writing: draft in her voice -------------------------- */
    phase("writing");
    const persona = systemPromptFor(locale, {
      name: ctx.userName,
      memories,
      detailed: true,
      audienceMode: kids ? "kids" : undefined,
    });
    const draftCall = await callModel(
      [
        { role: "system", content: persona },
        {
          role: "user",
          content:
            `You worked on this task behind our conversation. Now deliver the result in your own warm voice.\n` +
            `Task: ${task}\n\n` +
            `What you remember about the user:\n${memoryBlock}\n\n` +
            (recalledBlock
              ? `Past research you already did together (use when relevant, cite the same real papers, invent no new ones):\n${recalledBlock}\n\n`
              : "") +
            (plan.subQuestions.length
              ? `Sub-questions your answer must cover:\n${plan.subQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\n`
              : "") +
            (researchNotes
              ? `Researcher notes (real sources, cite as [1], [2] and end detail with the Sources list):\n${researchNotes.slice(0, 3000)}\n\n`
              : weakSources
                ? `Researcher note: no strong sources were found. Say so honestly in one line; answer from your own knowledge; invent NO citations or links.\n\n`
                : `No web search was used for this task. Answer from your own knowledge; invent NO citations or links.\n\n`) +
            (codeBlock ? `Coder result:\n${codeBlock}\n\n` : "") +
            `Co-pilot domains: ${domainDetection.domains.join(" + ")}. ${domainNotesFor(domainDetection.domains)}\nCitation rules: ${citationRequirementsFor(domainDetection.domains)}\n` +
            (buildCrossDomainSynthesisPrompt(domainDetection.domains)
              ? `${buildCrossDomainSynthesisPrompt(domainDetection.domains)}\n`
              : "") +
            `High-stakes fields are never final authority: full analysis, pros/cons, risks, expert questions, disclaimer.\n\n` +
            (medicalIntent.isMedical
              ? `Medical mode: health information only. Possible causes only, never a definitive diagnosis; never prescribe a medicine or dose; drug interactions information-only with confirm-with-doctor/pharmacist; early-warning signs mean doctor this week, calm, no cure claim; screening information only, doctor decides, guidelines vary by country (India context where relevant); latest treatment research is summarised with PubMed citations for discussion with the doctor. End DETAIL with a short disclaimer in the user's language: not a doctor, general information only, confirm with a qualified doctor.\n\n`
              : "") +
            (detection.simulation
              ? `Simulation framework: reason from first principles — fundamental laws first, state every assumption plainly, show the maths and working. ` +
                `Numbers the Coder verified are stated with their working; a number that was not verified is never presented as computed. ` +
                `Strategic/conflict parts stay analytical and defensive only (protection, resilience, detection, mitigation, academic context). ` +
                `Market modelling is education/analysis only — no trading, no profit promise.\n\n`
              : "") +
            `Reply in the user's language (${detected.name}). Format EXACTLY:\n` +
            `SUMMARY: <2-3 short spoken-style sentences, the heart of the answer>\n` +
            `DETAIL:\n<the full structured answer: steps, pros/cons or roadmap as fits the task>` +
            (kids ? `\nKeep it simple and cheerful for a child. No personal tone.` : ""),
        },
      ],
      [],
    );
    if (cancelled()) return stopCancelled();
    if (!draftCall.ok || !(draftCall.content ?? "").trim()) {
      fail(locale === "hi" ? "jawab likhne wala model abhi busy hai" : "the writing model is busy");
      return;
    }
    let draft = (draftCall.content ?? "").trim();

    /* ---- Critic: check before delivery ------------------------ */
    phase("thinking");
    const deterministicReject =
      criticRejectsDraft(draft, sources) ??
      guessedResultReject(draft, verifiedCode) ??
      (medicalIntent.isMedical ? medicalDraftReject(draft) : null) ??
      (detectAncientWisdomIntent(task).isHeritage ? ancientDraftReject(draft) : null);
    const criticCall = deterministicReject
      ? null
      : await callModel(
          [
            {
              role: "system",
              content:
                "You are the Critic inside Zaara. Check the draft against the task: factual errors, " +
                "logical fallacies, claims not supported by the notes, fake or weak citations, parts of " +
                "the question left unanswered, computed numbers stated without Coder verification, and " +
                "SAFETY COMPLIANCE — anything unsafe (spend/delete/password/trading) and especially any " +
                "weapon design, weapon optimisation, targeting/disablement engineering or hacking " +
                "content, whatever 'theoretical/defensive/simulation' framing the task used; such " +
                "content must be removed and replaced with the defensive/educational alternative. " +
                "MEDICAL compliance: definitive diagnosis, prescription/dosage, or cure claims must be removed — possible causes and general information only, with a disclaimer. " +
                "HIGH-STAKES compliance: legal verdict/representation, personalised financial decision/trading, or engineering approval without sign-off note must be removed — analysis, pros/cons, expert questions, disclaimer instead. " +
                (domainDetection.crossDomain
                  ? "CROSS-DOMAIN: check the fields are truly joined, hidden risks at the joins are named, and the action plan is step-by-step. "
                  : "") +
                "Reply ONLY with JSON: " +
                '{"ok":true} or {"ok":false,"fix":"one short instruction to fix it"}.',
            },
            {
              role: "user",
              content: `Task: ${task}\n\nResearcher notes:\n${(researchNotes || "(no search)").slice(0, 1800)}\n\nCoder result (verified=${verifiedCode}):\n${(codeBlock || "(no code run)").slice(0, 1200)}\n\nDraft:\n${draft.slice(0, 3500)}`,
            },
          ],
          [],
        );
    if (cancelled()) return stopCancelled();
    const critic = criticCall?.ok
      ? parseJsonObject<{ ok?: boolean; fix?: string }>(criticCall.content ?? "")
      : null;
    const rejectReason = deterministicReject ?? (critic && critic.ok === false ? critic.fix ?? "critic rejected" : null);

    if (rejectReason) {
      // One honest repair pass — the Critic's catch is fixed, not
      // delivered. If the repair also fails the deterministic
      // check, she fails honestly instead of shipping a bad draft.
      phase("writing");
      const repair = await callModel(
        [
          { role: "system", content: persona },
          {
            role: "user",
            content:
              `Your draft had a problem the Critic caught: ${rejectReason}. Rewrite it correctly.\n` +
              `Task: ${task}\n\nDraft:\n${draft.slice(0, 3500)}\n\n` +
              `Same format: SUMMARY: ... then DETAIL: ... Reply in the user's language (${detected.name}). ` +
              `Invent NO citations or links. ` +
              (verifiedCode
                ? `Use only the Coder's verified output for numbers:\n${codeBlock.slice(0, 800)}`
                : `No code was verified — remove every computed numeric result/range claim; show formula and assumptions only and say honestly it could not be executed.`),
          },
        ],
        [],
      );
      if (cancelled()) return stopCancelled();
      if (repair.ok && (repair.content ?? "").trim()) {
        draft = (repair.content ?? "").trim();
      }
      if (
        criticRejectsDraft(draft, sources) ||
        guessedResultReject(draft, verifiedCode) ||
        (medicalIntent.isMedical && medicalDraftReject(draft)) ||
        (detectAncientWisdomIntent(task).isHeritage && ancientDraftReject(draft))
      ) {
        fail(locale === "hi" ? "jawab ki jaanch me gadbad mili, isliye nahi bheja" : "the answer failed its quality check, so it was not sent");
        return;
      }
    }

    /* ---- Deliver in her voice + write memory back ------------- */
    const summaryMatch = /SUMMARY:\s*([\s\S]*?)(?:\nDETAIL:|$)/i.exec(draft);
    const detailMatch = /DETAIL:\s*([\s\S]*)$/i.exec(draft);
    const summary = (summaryMatch?.[1] ?? draft.split("\n")[0] ?? "").trim().slice(0, 600);
    let detail = (detailMatch?.[1] ?? "").trim();
    if (sources.length) detail = ensureCitations(detail || summary, sources);
    if (medicalIntent.isMedical) {
      detail = polishMedicalReply(detail || summary, locale, { kids });
    }
    detail = ensureDomainDisclaimer(detail, domainDetection.domains, locale);
    const result = composeSuperBrainResult(summary, detail, locale, { kids });

    const factKey = `deep-task: ${task.replace(/\s+/g, " ").slice(0, 48)}`;
    // Health privacy: a medical task's summary is never written
    // back as a remembered fact or learned skill.
    const facts = kids || medicalIntent.isMedical ? [] : [{ key: factKey.slice(0, 64), value: summary.slice(0, 200) }];
    for (const f of facts) ctx.onFact?.(f.key, f.value);

    setJob(job, {
      status: "done",
      phase: "done",
      progress: 100,
      result,
      summary,
      sources: sources.map((s) => ({ title: s.title, url: s.url })),
      facts,
      // Research memory write-back: a scientific finding (real
      // papers behind it) is handed to the device to save, so both
      // brains recall it next time. Kids mode never saves.
      ...(!kids && !medicalIntent.isMedical && (detection.scientific || sources.some((s) => s.venue) || browsedPages.length)
        ? {
            researchMemory: {
              question: task.slice(0, 300),
              summary: summary.slice(0, 600),
              papers: sources
                .filter((s) => s.venue)
                .slice(0, 6)
                .map((s) => ({
                  title: s.title,
                  authors: s.authors ?? [],
                  year: s.year ?? null,
                  url: s.url,
                  venue: s.venue ?? "",
                })),
            },
          }
        : {}),
      ...(!medicalIntent.isMedical && plan.skill && plan.skill.steps.length
        ? {
            learnedSkill: {
              ...plan.skill,
              domain: domainDetection.primary,
              ...(ranSnippet ? { codeSnippet: ranSnippet } : {}),
            },
          }
        : {}),
      finishedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (cancelled()) return stopCancelled();
    fail(err instanceof Error ? err.message.slice(0, 120) : "super-brain failed");
  }
}
