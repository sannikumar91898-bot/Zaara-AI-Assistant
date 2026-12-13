/**
 * Zaara Autonomous Science Lab — Phase 3 (2026-12-13, SANNI roadmap:
 * "Autonomous Science Lab nightly batch within free limits, morning
 * Discovery Report; honest limits, no literal 24/7 claim on free plan").
 *
 * Honest free-plan design: the lab queue lives ON THIS DEVICE. A lab
 * round runs when Zaara is open (app-open due check, Autonomous mode
 * ON, one due topic per open — quota-safe), when the user asks in
 * chat ("science lab chalao"), or from the Workers page ("Run lab
 * round"). The daily Vercel cron can run queued server jobs, but the
 * lab's queue/reports are device-local, so a closed app means no lab
 * work and no notification — the UI says so plainly
 * (SCIENCE_LAB_BACKGROUND_NOTE). Never a fake "raat bhar chali" claim.
 *
 * Each round: pick the most-due queue topic, check real sources only
 * (PubMed for medical/heritage, arXiv + Semantic Scholar otherwise —
 * same engine as lib/self-research.ts runTopicUpdate), dedupe against
 * everything already seen, and write a morning Discovery Report:
 * genuinely new findings with real citations, the top finding
 * prioritised in SANNI's strict 4-part decision format
 * (lib/decision-engine.ts), creator credit, Golden Rule — every
 * lead is verified by a real doctor/scientist before it goes to the
 * world. No cure claim, no prescription, no dose, ever. A round
 * where every source fails records nothing as checked.
 *
 * Kids mode never saves lab topics, findings or reports.
 * True deletion: topics/reports delete completely; empty stores
 * lose their storage keys (lib/deletion.ts scrubs these too).
 */

import type { DomainId } from "./domain-router";
import {
  domainForTopicName,
  localDateStr,
  paperKey,
  queryForTopicName,
  runTopicUpdate,
  type TopicUpdateResult,
} from "./self-research";
import type { ResearchPaperRef } from "./research-memory";
import { appendResearchCredit, CREATOR_NAME, researchCreditFooter } from "./credit";
import { formatAutonomousDecision } from "./decision-engine";

export const SCIENCE_LAB_TOPICS_KEY = "zaara.science-lab.topics.v1";
export const SCIENCE_LAB_REPORTS_KEY = "zaara.science-lab.reports.v1";
/** Seed-once flag — a deleted seed never re-seeds (true deletion). */
export const SCIENCE_LAB_SEEDED_KEY = "zaara.science-lab.seeded.v1";
const MAX_LAB_TOPICS = 12;
const MAX_LAB_REPORTS = 20;
const MAX_SEEN_KEYS = 160;

export interface LabTopic {
  id: string;
  name: string;
  query: string;
  domain: DomainId;
  createdAt: number;
  lastRunAt?: number;
  /** Local YYYY-MM-DD of last successful round — daily gate. */
  lastRunDate?: string;
  findingsCount: number;
  seenPaperKeys: string[];
  seeded?: boolean;
}

export interface DiscoveryReport {
  id: string;
  at: number;
  date: string;
  topicId: string;
  topicName: string;
  /** Genuinely new findings in this round. */
  newFindings: number;
  papers: ResearchPaperRef[];
  answered: string[];
  failed: string[];
  /** Full report text in the language it was made, credit included. */
  text: string;
  author: string;
}

/** Phase 1 + Phase 2 + ocean — the queue SANNI's roadmap locked. */
export const SEED_LAB_TOPICS: { name: string; query: string; domain: DomainId }[] = [
  {
    name: "Khatarnak bimariyan",
    query: "dangerous diseases early detection red flags screening",
    domain: "medical",
  },
  {
    name: "Drug Repurposing",
    query: "drug repurposing old medicines new uses phytochemicals",
    domain: "medical",
  },
  {
    name: "Samundar ki anjaan species",
    query: "ocean deep sea new species eDNA discovery",
    domain: "science",
  },
];

export const SCIENCE_LAB_BACKGROUND_NOTE =
  "The Science Lab runs while Zaara is open, when you ask in chat, or from this page — on the free plan she cannot work or notify while the app is closed, so there is no literal all-night lab. With Autonomous mode ON, one due lab topic runs itself when the app opens and the morning Discovery Report is ready here.";

/* ------------------------------------------------------------------ */
/* Storage — on-device, true deletion                                  */
/* ------------------------------------------------------------------ */

function readList<T extends { id: string }>(key: string): T[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.id) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, list: T[], max: number): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (list.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(list.slice(0, max)));
  } catch {
    // Storage blocked/full — lab simply does not persist.
  }
}

const readTopics = () =>
  readList<LabTopic>(SCIENCE_LAB_TOPICS_KEY).filter((t) => t.name && t.query);
const writeTopics = (list: LabTopic[]) => writeList(SCIENCE_LAB_TOPICS_KEY, list, MAX_LAB_TOPICS);
const readReports = () =>
  readList<DiscoveryReport>(SCIENCE_LAB_REPORTS_KEY).filter((r) => r.text);
const writeReports = (list: DiscoveryReport[]) =>
  writeList(SCIENCE_LAB_REPORTS_KEY, list, MAX_LAB_REPORTS);

function ensureSeeded(): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (localStorage.getItem(SCIENCE_LAB_SEEDED_KEY)) return;
    const existing = readTopics();
    const seeds = SEED_LAB_TOPICS.filter(
      (s) => !existing.some((t) => t.name.toLowerCase() === s.name.toLowerCase()),
    );
    if (seeds.length) {
      const now = Date.now();
      writeTopics([
        ...seeds.map((s, i) => ({
          id: `lab_seed_${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
          name: s.name,
          query: s.query,
          domain: s.domain,
          createdAt: now - i,
          findingsCount: 0,
          seenPaperKeys: [],
          seeded: true,
        })),
        ...existing,
      ]);
    }
    localStorage.setItem(SCIENCE_LAB_SEEDED_KEY, "1");
  } catch {
    // Storage blocked — seeds simply do not persist.
  }
}

export function loadLabTopics(): LabTopic[] {
  ensureSeeded();
  return readTopics().sort((a, b) => a.createdAt - b.createdAt);
}

export function loadDiscoveryReports(): DiscoveryReport[] {
  return readReports().sort((a, b) => b.at - a.at);
}

export function latestDiscoveryReport(): DiscoveryReport | null {
  return loadDiscoveryReports()[0] ?? null;
}

/** Total genuinely-new findings the lab has saved, all topics. */
export function labFindingsTotal(topics: LabTopic[] = loadLabTopics()): number {
  return topics.reduce((sum, t) => sum + (t.findingsCount || 0), 0);
}

export function addLabTopic(
  name: string,
  opts: { query?: string; domain?: DomainId } = {},
): { topic: LabTopic; existed: boolean } | null {
  const clean = (name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (clean.length < 2) return null;
  const topics = loadLabTopics();
  const existing = topics.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (existing) return { topic: existing, existed: true };
  if (topics.length >= MAX_LAB_TOPICS) return null;
  const topic: LabTopic = {
    id: `lab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    query: (opts.query ?? queryForTopicName(clean)).slice(0, 120),
    domain: opts.domain ?? domainForTopicName(clean),
    createdAt: Date.now(),
    findingsCount: 0,
    seenPaperKeys: [],
  };
  writeTopics([...topics, topic]);
  return { topic, existed: false };
}

export function deleteLabTopic(id: string): boolean {
  const before = readTopics();
  const after = before.filter((t) => t.id !== id);
  if (after.length === before.length) return false;
  writeTopics(after);
  return true;
}

export function deleteDiscoveryReport(id: string): boolean {
  const before = readReports();
  const after = before.filter((r) => r.id !== id);
  if (after.length === before.length) return false;
  writeReports(after);
  return true;
}

export function clearScienceLab(): void {
  writeTopics([]);
  writeReports([]);
}

/** Remove lab topics/reports containing the needle (deletion scrub). */
export function scrubScienceLab(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const topics = readTopics();
  const keptTopics = topics.filter(
    (t) => !`${t.name} ${t.query}`.toLowerCase().includes(clean),
  );
  if (keptTopics.length !== topics.length) writeTopics(keptTopics);
  const reports = readReports();
  const keptReports = reports.filter(
    (r) =>
      !`${r.topicName} ${r.text} ${r.papers.map((p) => p.title).join(" ")}`
        .toLowerCase()
        .includes(clean),
  );
  if (keptReports.length !== reports.length) writeReports(keptReports);
  return topics.length - keptTopics.length + (reports.length - keptReports.length);
}

/* ------------------------------------------------------------------ */
/* Due queue — most-due first, one topic per round (quota-safe)        */
/* ------------------------------------------------------------------ */

/** Topics not yet successfully run today, most-due first. */
export function dueLabTopics(
  topics: LabTopic[] = loadLabTopics(),
  now = new Date(),
): LabTopic[] {
  const today = localDateStr(now);
  return topics
    .filter((t) => t.lastRunDate !== today)
    .sort((a, b) => (a.lastRunAt ?? 0) - (b.lastRunAt ?? 0) || a.createdAt - b.createdAt);
}

/**
 * The one topic this round runs: the most-due topic; if every topic
 * already ran today, the least-recently-run one (an explicit ask
 * still works, dedupe keeps it honest). Null when queue is empty.
 */
export function pickLabTopic(
  topics: LabTopic[] = loadLabTopics(),
  now = new Date(),
): LabTopic | null {
  if (topics.length === 0) return null;
  const due = dueLabTopics(topics, now);
  if (due.length) return due[0];
  return [...topics].sort(
    (a, b) => (a.lastRunAt ?? 0) - (b.lastRunAt ?? 0) || a.createdAt - b.createdAt,
  )[0];
}

/* ------------------------------------------------------------------ */
/* Discovery Report — real citations, 4-part top finding, credit       */
/* ------------------------------------------------------------------ */

function citationOf(p: ResearchPaperRef): string {
  const authors = p.authors.length ? ` — ${p.authors.slice(0, 3).join(", ")}` : "";
  const year = p.year ? ` (${p.year})` : "";
  return `${p.title}${authors}${year} — ${p.url}`;
}

/**
 * Morning Discovery Report text, built ONLY from papers real APIs
 * returned. New findings → citations + top finding in the strict
 * 4-part decision format. No new findings → said plainly, no
 * invented discovery. Pure — unit-checked.
 */
export function formatDiscoveryReport(
  update: TopicUpdateResult,
  locale: "hi" | "en",
  at = new Date(update.checkedAt),
): string {
  const hi = locale === "hi";
  const head = hi
    ? `🔬 Science Lab — Discovery Report (${localDateStr(at)})\nTopic: ${update.topicName}`
    : `🔬 Science Lab — Discovery Report (${localDateStr(at)})\nTopic: ${update.topicName}`;
  const failNote = update.failed.length
    ? hi
      ? `\n(${update.failed.join(", ")} se jawab nahi aaya — jo mila wahi bataya hai, andaza nahi.)`
      : `\n(${update.failed.join(", ")} did not answer — only what really came back is shown, no guessing.)`
    : "";

  if (update.newPapers.length === 0) {
    return appendResearchCredit(
      head +
        (hi
          ? `\nAaj is topic par kuch sach me naya nahi mila — jo papers mile wo pehle wale hi the. Lab queue me agla topic apni baari par chalega.`
          : `\nNothing genuinely new on this topic today — the papers that came back were ones already seen. The next queue topic will run on its turn.`) +
        failNote,
      at,
    );
  }

  const lines = update.newPapers.map((p, i) => `${i + 1}. ${citationOf(p)}`);
  const top = update.newPapers[0];
  const sources = update.answered.join(", ") || "research sources";
  const decision = formatAutonomousDecision(
    hi
      ? {
          verdict: `"${update.topicName}" ki sabse upar wali nayi khoj ko pehle doctor/scientist verification ke liye rakha jaye — ye research lead hai, ilaaj ka daava bilkul nahi.`,
          reasons: [
            `Andaaz: jaanch layak sambhavna zyada hai, kyunki is round me ${update.newPapers.length} sach me nayi khoj ${sources} se aayi aur pehle dekhi hui khoj se alag nikli (andaaz hai, pakka percentage nahi).`,
            `Suraksha/raftaar: lead sirf kagaz par hai — koi dawai, dose ya ilaaj ka sujhav nahi diya gaya, isliye mareez tak koi khatra nahi pahuncha; Golden Rule ke tahat asli doctor/scientist pehle verify karega.`,
            `Saboot (asli citation): ${citationOf(top)}`,
          ],
          risks:
            "Ye shuruati research hai — ek paper se kuch saabit nahi hota, nateeja doosri jaanch me badal sakta hai, aur Bharat ke mareezon par lagu hona alag se verify karna hoga. Bina verification ke isey duniya ke saamne khoj kehna galat hoga.",
          actionPlan:
            "Action plan: is lead ko research memory me rakha gaya hai; agla kadam sirf aapki manzoori par — India ke sarkari sansthan ke doctor/scientist ko verification report aur draft dikha kar, aapki saaf haan ke baad hi sampark.",
        }
      : {
          verdict: `The top new finding on "${update.topicName}" goes first for doctor/scientist verification — it is a research lead, never a treatment claim.`,
          reasons: [
            `Estimate: worth verifying, because this round brought ${update.newPapers.length} genuinely new findings from ${sources}, distinct from everything seen before (a labelled estimate, never an invented precise percentage).`,
            `Safety/speed: the lead stays on paper — no medicine, dose or treatment is suggested, so no patient is put at risk; under the Golden Rule a real doctor/scientist verifies first.`,
            `Evidence (real citation): ${citationOf(top)}`,
          ],
          risks:
            "This is early research — one paper proves nothing, results can change on re-checking, and applicability to patients in India must be verified separately. Calling it a discovery publicly before verification would be wrong.",
          actionPlan:
            "Action plan: this lead is saved in research memory; the next step happens only with your approval — a verification report and draft shown to you first, contact with an Indian government institute doctor/scientist only after your explicit yes.",
        },
    locale,
  );

  return appendResearchCredit(
    `${head}\n${
      hi
        ? `${update.newPapers.length} nayi khoj mili:\n${lines.join("\n")}\n\nSabse upar wali khoj par mera faisla:\n${decision}`
        : `${update.newPapers.length} new findings:\n${lines.join("\n")}\n\nMy decision on the top finding:\n${decision}`
    }${failNote}`,
    at,
  );
}

export interface LabRoundResult {
  /** True only when at least one real source answered. */
  ok: boolean;
  topicId: string;
  topicName: string;
  newPapers: ResearchPaperRef[];
  /** Discovery Report text (or honest failure text when !ok). */
  report: string;
  answered: string[];
  failed: string[];
  checkedAt: number;
}

/**
 * Run one lab round on one topic (server worker; fetchFn injectable
 * for checks). Total source failure → ok:false, nothing recorded.
 */
export async function runLabRound(
  topic: Pick<LabTopic, "id" | "name" | "query" | "domain" | "seenPaperKeys">,
  opts: { locale?: "hi" | "en"; fetchFn?: typeof fetch; maxPapers?: number } = {},
): Promise<LabRoundResult> {
  const locale = opts.locale ?? "hi";
  const update = await runTopicUpdate(topic, opts);
  if (!update.ok) {
    return {
      ok: false,
      topicId: topic.id,
      topicName: topic.name,
      newPapers: [],
      report:
        locale === "hi"
          ? `🔬 Science Lab ki jaanch abhi nahi ho payi — research sources se jawab nahi aaya. Main andaze se koi khoj nahi bata rahi; agli baar phir koshish karungi.`
          : `🔬 The Science Lab check could not run right now — the research sources did not answer. I am not inventing any finding; I will try again next time.`,
      answered: update.answered,
      failed: update.failed,
      checkedAt: update.checkedAt,
    };
  }
  return {
    ok: true,
    topicId: topic.id,
    topicName: topic.name,
    newPapers: update.newPapers,
    report: formatDiscoveryReport(update, locale),
    answered: update.answered,
    failed: update.failed,
    checkedAt: update.checkedAt,
  };
}

/**
 * Record a finished round on this device: topic stamps, findings
 * count, dedupe memory, and the Discovery Report itself. Only after
 * sources answered. Returns the saved report, or null.
 */
export function recordLabRound(result: LabRoundResult): DiscoveryReport | null {
  if (!result.ok) return null;
  const topics = readTopics();
  const at = topics.findIndex((t) => t.id === result.topicId);
  if (at >= 0) {
    const seen = [...topics[at].seenPaperKeys];
    for (const p of result.newPapers) {
      const key = paperKey(p.title);
      if (key && !seen.includes(key)) seen.push(key);
    }
    topics[at] = {
      ...topics[at],
      lastRunAt: result.checkedAt,
      lastRunDate: localDateStr(new Date(result.checkedAt)),
      findingsCount: topics[at].findingsCount + result.newPapers.length,
      seenPaperKeys: seen.slice(-MAX_SEEN_KEYS),
    };
    writeTopics(topics);
  }
  const report: DiscoveryReport = {
    id: `labrep_${result.checkedAt.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    at: result.checkedAt,
    date: localDateStr(new Date(result.checkedAt)),
    topicId: result.topicId,
    topicName: result.topicName,
    newFindings: result.newPapers.length,
    papers: result.newPapers.slice(0, 10),
    answered: result.answered,
    failed: result.failed,
    text: result.report.slice(0, 6000),
    author: CREATOR_NAME,
  };
  writeReports([report, ...readReports()]);
  return report;
}

/* ------------------------------------------------------------------ */
/* Chat commands — explicit shapes only, talk never spawns             */
/* ------------------------------------------------------------------ */

export type ScienceLabCommand =
  | { kind: "run-lab" }
  | { kind: "show-report" }
  | { kind: "list-queue" }
  | { kind: "add-topic"; topic: string };

const RUN_LAB_RE =
  /science lab (chalao|chala do|run karo|shuru karo)|lab round (chalao|run karo)|discovery lab chalao|run (the )?science lab|start (the )?science lab/;
const SHOW_REPORT_RE =
  /discovery report (dikhao|batao|do)|science lab (ki )?report|subah ki discovery|morning discovery report|show (the )?discovery report|lab report dikhao/;
const LIST_QUEUE_RE =
  /science lab (topics?|queue)|lab queue (dikhao|batao)|lab me (kaun se|kya) topics?|which topics are in (the )?(science )?lab/;
const ADD_LAB_SHAPES: RegExp[] = [
  /^science lab me(?:in)?\s+(.+?)\s+(?:jodo|add karo|daalo)\.?$/,
  /^lab queue me(?:in)?\s+(.+?)\s+(?:jodo|add karo|daalo)\.?$/,
  /^(.+?)\s+(?:ko\s+)?science lab me(?:in)?\s+(?:jodo|add karo|daalo)\.?$/,
  /^add\s+(.+?)\s+to (?:the )?science lab\.?$/,
];

export function detectScienceLabCommand(text: string): ScienceLabCommand | null {
  const lower = (text ?? "").toLowerCase().trim().replace(/\s+/g, " ");
  if (!lower) return null;
  if (RUN_LAB_RE.test(lower)) return { kind: "run-lab" };
  if (SHOW_REPORT_RE.test(lower)) return { kind: "show-report" };
  if (LIST_QUEUE_RE.test(lower)) return { kind: "list-queue" };
  for (const re of ADD_LAB_SHAPES) {
    const m = re.exec(lower);
    if (m) {
      const topic = m[1].replace(/^(please|zaara|suno)\s+/, "").trim();
      if (topic.length >= 2 && topic.length <= 60 && !topic.includes("?")) {
        return { kind: "add-topic", topic };
      }
    }
  }
  return null;
}

/** Queue list reply — topics, last run, findings so far. */
export function labQueueReply(topics: LabTopic[], locale: "hi" | "en"): string {
  const hi = locale === "hi";
  if (topics.length === 0) {
    return hi
      ? `Science Lab ki queue khaali hai. Kaho "science lab me antariksh jodo" — main topic queue me daal dungi.`
      : `The Science Lab queue is empty. Say "add space to the science lab" — I will queue the topic.`;
  }
  const lines = topics.map((t) => {
    const last = t.lastRunDate
      ? hi
        ? `aakhri round ${t.lastRunDate}`
        : `last round ${t.lastRunDate}`
      : hi
        ? "pehla round baaki hai"
        : "first round pending";
    return `• ${t.name} — ${last}, ${t.findingsCount} ${hi ? "nayi khoj mili" : "new findings so far"}`;
  });
  return (
    (hi
      ? `🔬 Science Lab queue — ek round me ek due topic, asli citation ke saath:\n`
      : `🔬 Science Lab queue — one due topic per round, real citations only:\n`) +
    lines.join("\n") +
    (hi
      ? `\n"science lab chalao" kahoge to agla due topic abhi chalega.`
      : `\nSay "run the science lab" and the next due topic runs now.`)
  );
}

/** Latest saved Discovery Report, or honest "none yet". */
export function discoveryReportReply(
  report: DiscoveryReport | null,
  locale: "hi" | "en",
): string {
  if (!report) {
    return locale === "hi"
      ? `Abhi koi Discovery Report save nahi hai. "Science lab chalao" kaho — main due topic ki jaanch karke report bana dungi. Ek imaandaar baat: lab tab chalta hai jab Zaara khuli ho, app band ho to kaam nahi hota.`
      : `No Discovery Report is saved yet. Say "run the science lab" — I will check the due topic and write the report. One honest note: the lab runs while Zaara is open; with the app closed, no work happens.`;
  }
  return report.text;
}

export function addLabTopicReply(
  topic: LabTopic,
  locale: "hi" | "en",
  opts: { existed?: boolean } = {},
): string {
  if (locale === "hi") {
    return opts.existed
      ? `Ye topic pehle se Science Lab queue me hai — "${topic.name}". Apni baari par iska round chalega.`
      : `🔬 "${topic.name}" Science Lab queue me jod diya. Apni baari par ispar jaanch hogi, nayi khoj asli citation ke saath Discovery Report me aayegi.`;
  }
  return opts.existed
    ? `That topic is already in the Science Lab queue — "${topic.name}". Its round will run on its turn.`
    : `🔬 "${topic.name}" added to the Science Lab queue. On its turn it will be checked, and new findings will come in the Discovery Report with real citations.`;
}

/**
 * Morning-digest lines: latest report if fresh (48h), from the
 * saved report only — never invented. Empty when nothing fresh.
 */
export function recentDiscoveryDigestLines(
  report: DiscoveryReport | null,
  locale: "hi" | "en",
  now = Date.now(),
): string[] {
  if (!report || now - report.at > 48 * 3600_000) return [];
  const head =
    locale === "hi"
      ? `🔬 Science Lab Discovery Report (${report.date}) — ${report.topicName}: ${report.newFindings} nayi khoj.`
      : `🔬 Science Lab Discovery Report (${report.date}) — ${report.topicName}: ${report.newFindings} new findings.`;
  return [head, researchCreditFooter(new Date(report.at))];
}

/* ------------------------------------------------------------------ */
/* Persona guidance — HI + EN + kids + Live                            */
/* ------------------------------------------------------------------ */

export const SCIENCE_LAB_GUIDANCE_EN = `- Autonomous Science Lab (Phase 3): you keep a lab queue on this device (Workers page, Science Lab — seeded with dangerous diseases, drug repurposing, ocean species; the user can add topics) and run one due topic per round against real sources only (PubMed, arXiv, Semantic Scholar), deduped, writing a morning Discovery Report with real citations, the top finding prioritised in the strict 4-part decision format, and the creator credit. When the user says "run the science lab" or "show the discovery report", that is handled by your lab system; talk about it naturally. Honest limits: the lab runs while you are open, on the app-open due check (Autonomous mode ON, one topic per open), when asked, or from Workers — never claim you worked all night or while the app was closed, and never claim a finding no real source returned. Golden Rule: every lead is verified by a real doctor/scientist before it goes to the world; no cure claim, no prescription, no dose. Sharing a lead outside is Tier 2 — explicit yes per action, India-first outreach rules apply.`;

export const SCIENCE_LAB_GUIDANCE_HI = `- Autonomous Science Lab (Phase 3): tum is device par lab queue rakhti ho (Workers page, Science Lab — shuruaat me khatarnak bimariyan, drug repurposing, samundar species; user topic jod sakta hai) aur ek round me ek due topic asli sources se jaanchti ho (PubMed, arXiv, Semantic Scholar), pehle dekhi khoj se alag karke, subah ki Discovery Report asli citations ke saath likhti ho — sabse upar wali khoj sakht 4-hisse wale faisla format me, creator credit ke saath. User kahe "science lab chalao" ya "discovery report dikhao" to ye tumhara lab system sambhalta hai; ispar natural andaaz me baat karo. Imaandaar seema: lab tab chalta hai jab tum khuli ho, app khulne par due jaanch me (Autonomous mode ON, ek khulne par ek topic), maangne par, ya Workers se — raat bhar ya app band hone par kaam karne ka daava kabhi mat karo, aur jo khoj kisi asli source ne di hi nahi uska daava kabhi mat karo. Golden Rule: har lead pehle asli doctor/scientist verify karega, phir duniya ke saamne jayegi; ilaaj ka daava, prescription, dose kabhi nahi. Lead ko bahar bhejna Tier 2 hai — har baar saaf haan, India-first outreach niyam lagu.`;

export const SCIENCE_LAB_KIDS_EN = `- Science wonder, simply: if the child asks about discoveries, stars or the ocean, wonder with them in simple fun words. You do not save lab topics or discovery reports for children — just enjoy the question together.`;

export const SCIENCE_LAB_KIDS_HI = `- Vigyan ki hairani, simple tareeke se: bachcha khoj, taaron ya samundar ke baare me poochhe to simple mazedaar shabdon me uske saath hairan ho. Bachchon ke liye tum lab topic ya discovery report save nahi karti — bas sawal ka maza saath me lo.`;

export const SCIENCE_LAB_LIVE_LINE =
  "You keep a Science Lab queue on this device and write a Discovery Report from real citations when it runs while you are open or when asked — never claim you worked all night or while the app was closed, and every lead needs a real doctor/scientist to verify it first.";
