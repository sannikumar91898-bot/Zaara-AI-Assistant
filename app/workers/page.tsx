"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import {
  addSchedule,
  cancelServerScheduleJobs,
  deleteSchedule,
  loadSchedules,
  loadStoredJobs,
  mirrorScheduleToServer,
  saveStoredJobs,
  type Schedule,
  type ScheduleAction,
  type WorkerJob,
} from "@/lib/workers";
import { SKILLS } from "@/lib/skills";
import { deleteLearnedSkill, loadLearnedSkills, type LearnedSkill } from "@/lib/learned-skills";
import { deleteDecisionLogEntry, loadDecisionLog, type DecisionLogEntry } from "@/lib/decision-engine";
import { deleteResearchMemory, loadResearchMemories, saveResearchMemory, type ResearchMemory } from "@/lib/research-memory";
import {
  addResearchTopic,
  deleteResearchTopic,
  loadResearchTopics,
  recordTopicUpdate,
  SELF_RESEARCH_BACKGROUND_NOTE,
  type ResearchTopic,
} from "@/lib/self-research";
import {
  addLabTopic,
  deleteDiscoveryReport,
  deleteLabTopic,
  labFindingsTotal,
  loadDiscoveryReports,
  loadLabTopics,
  pickLabTopic,
  recordLabRound,
  SCIENCE_LAB_BACKGROUND_NOTE,
  type DiscoveryReport,
  type LabTopic,
} from "@/lib/science-lab";
import { loadMemoryEntries, loadProfile } from "@/lib/memory";
import { deleteSensorReading, formatReading, loadSensorReadings, SENSOR_DOORS, SENSORS_NOTE, type SensorReading } from "@/lib/sensors";
import { dedupeEntries, isStale } from "@/lib/memory-strength";
import {
  deletePracticeRecord,
  loadPracticeRecords,
  PRACTICE_BACKGROUND_NOTE,
  runPracticeRound,
  type PracticeRecord,
} from "@/lib/virtual-practice";
import { normalizeAudienceMode } from "@/lib/audience";
import { BACKGROUND_LOOP_NOTE } from "@/lib/super-brain";
import {
  CREATOR_NAME,
  researchCreditFooter,
  ZAARA_ARCHITECT_LINE,
  ZAARA_COPYRIGHT_YEAR,
} from "@/lib/credit";

/**
 * Workers page — Zaara's background workers, schedules, and skills.
 * - Jobs: the device copy (localStorage) merged with the live server
 *   registry, polled while anything is running.
 * - Schedules: daily, device-local. They run when the app opens after
 *   their time (no server cron in V1) or when the daily Vercel cron
 *   fires (once the cron is enabled in the dashboard).
 * - Skills: the small curated list (9) the orchestrator can call.
 * Nothing here spends money, sends messages, or posts — workers only
 * produce drafts and summaries for review.
 */
export default function WorkersPage() {
  const { locale, t } = useLanguage();
  const [jobs, setJobs] = useState<WorkerJob[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [topic, setTopic] = useState("");
  const [time, setTime] = useState("08:00");
  const [action, setAction] = useState<ScheduleAction>("monitor");
  const [notice, setNotice] = useState("");
  const [learnedSkills, setLearnedSkills] = useState<LearnedSkill[]>([]);
  const [decisionLog, setDecisionLog] = useState<DecisionLogEntry[]>([]);
  const [confirmDeleteSkill, setConfirmDeleteSkill] = useState<string | null>(null);
  const [researchMemories, setResearchMemories] = useState<ResearchMemory[]>([]);
  const [confirmDeleteResearch, setConfirmDeleteResearch] = useState<string | null>(null);
  const [researchTopics, setResearchTopics] = useState<ResearchTopic[]>([]);
  const [newTopic, setNewTopic] = useState("");
  const [confirmDeleteTopic, setConfirmDeleteTopic] = useState<string | null>(null);
  const [updatingTopic, setUpdatingTopic] = useState<string | null>(null);
  const [practiceRecords, setPracticeRecords] = useState<PracticeRecord[]>([]);
  const [labTopics, setLabTopics] = useState<LabTopic[]>([]);
  const [labReports, setLabReports] = useState<DiscoveryReport[]>([]);
  const [newLabTopic, setNewLabTopic] = useState("");
  const [confirmDeleteLabTopic, setConfirmDeleteLabTopic] = useState<string | null>(null);
  const [confirmDeleteReport, setConfirmDeleteReport] = useState<string | null>(null);
  const [runningLab, setRunningLab] = useState(false);
  const [confirmDeletePractice, setConfirmDeletePractice] = useState<string | null>(null);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [confirmDeleteReading, setConfirmDeleteReading] = useState<string | null>(null);
  const [memoryCount, setMemoryCount] = useState(0);
  const [copiedSkill, setCopiedSkill] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const stored = loadStoredJobs();
    setJobs(stored);
    setSchedules(loadSchedules());
    setLearnedSkills(loadLearnedSkills());
    setDecisionLog(loadDecisionLog());
    setResearchMemories(loadResearchMemories());
    setResearchTopics(loadResearchTopics());
    setPracticeRecords(loadPracticeRecords());
    setLabTopics(loadLabTopics());
    setLabReports(loadDiscoveryReports());
    setSensorReadings(loadSensorReadings());
    setMemoryCount(loadMemoryEntries().length);
    try {
      const res = await fetch("/api/workers");
      if (!res.ok) return;
      const data = (await res.json()) as { jobs?: WorkerJob[] };
      if (data.jobs) {
        saveStoredJobs(data.jobs);
        setJobs(loadStoredJobs());
      }
    } catch {
      // Server unreachable — the device copy still shows.
    }
    // Backend jobs (file-backed server queue, incl. schedules the
    // daily cron runs) are a separate list from the in-memory worker
    // registry — merge them in so a scheduled job is visible here.
    try {
      const res = await fetch("/api/jobs");
      if (!res.ok) return;
      const data = (await res.json()) as { jobs?: WorkerJob[] };
      if (data.jobs?.length) {
        saveStoredJobs(data.jobs);
        setJobs(loadStoredJobs());
      }
    } catch {
      // Server unreachable — the device copy still shows.
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      const anyRunning = loadStoredJobs().some((j) => j.status === "queued" || j.status === "running");
      if (anyRunning) void refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  const runNow = async (job: WorkerJob) => {
    setNotice("Starting…");
    try {
      // Backend jobs (bjob_…) live in the file-backed server queue —
      // run them through /api/jobs, not /api/workers, or a duplicate
      // registry job would be created instead.
      if (job.id.startsWith("bjob_")) {
        const res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "run", id: job.id, locale }),
        });
        if (!res.ok) {
          setNotice("The job could not start.");
          return;
        }
        const data = (await res.json()) as { job?: WorkerJob };
        if (data.job) {
          saveStoredJobs([data.job]);
          setJobs(loadStoredJobs());
          setNotice(
            data.job.status === "done"
              ? "Job finished — see the result below."
              : `Job failed: ${data.job.error ?? data.job.status}`,
          );
        }
        return;
      }
      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: job.type, input: job.input, locale }),
      });
      if (!res.ok) {
        setNotice("The worker could not start.");
        return;
      }
      const data = (await res.json()) as { job?: WorkerJob };
      if (data.job) {
        saveStoredJobs([data.job]);
        setJobs(loadStoredJobs());
        setNotice("Worker started — see the status below.");
      }
    } catch {
      setNotice("Could not reach the server.");
    }
  };

  const add = () => {
    const clean = topic.trim();
    if (!clean) return;
    const item = addSchedule({ topic: clean.slice(0, 200), action, time, frequency: "daily" });
    setSchedules(loadSchedules());
    setTopic("");
    // Mirror to the server queue too — otherwise the daily Vercel
    // cron can never see this schedule (it lives only on the device).
    // Best-effort: if the mirror fails, the device schedule still
    // runs when the app opens, and the notice says so honestly.
    void mirrorScheduleToServer(item).then((mirrored) => {
      setNotice(
        mirrored
          ? `Schedule saved — every day at ${item.time}: "${item.topic}". Also queued on the server, so the daily cron runs it even when the app is closed.`
          : `Schedule saved — every day at ${item.time}: "${item.topic}". Could not queue it on the server (unreachable) — it will run when the app is open.`, 
      );
    });
  };

  const remove = (id: string) => {
    deleteSchedule(id);
    setSchedules(loadSchedules());
    // Cancel the server copy too, or the daily cron would keep
    // running a schedule the user just deleted.
    void cancelServerScheduleJobs(id);
  };

  /* ---- Knowledge vault: research topics she keeps updated ---- */
  const kidsMode = normalizeAudienceMode(loadProfile().audienceMode) === "kids";

  const addTopic = () => {
    if (kidsMode) {
      setNotice("Research topics are not saved in Kids mode.");
      return;
    }
    const clean = newTopic.trim();
    if (!clean) return;
    const added = addResearchTopic(clean);
    if (!added) {
      setNotice("That topic could not be saved — the list is full or the name is too short.");
      return;
    }
    setResearchTopics(loadResearchTopics());
    setNewTopic("");
    setNotice(
      added.existed
        ? `Already in the vault: "${added.topic.name}".`
        : `Topic saved: "${added.topic.name}" — Zaara will research it and keep it updated.`,
    );
  };

  const updateTopicNow = async (topic: ResearchTopic) => {
    if (kidsMode) {
      setNotice("Research updates are not saved in Kids mode.");
      return;
    }
    setUpdatingTopic(topic.id);
    setNotice(`Checking the latest research on "${topic.name}"…`);
    try {
      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "self-research",
          input: JSON.stringify({
            id: topic.id,
            name: topic.name,
            query: topic.query,
            domain: topic.domain,
            seenPaperKeys: topic.seenPaperKeys.slice(-80),
          }),
          locale: loadProfile().locale === "hi" ? "hi" : "en",
        }),
      });
      if (!res.ok) throw new Error("start failed");
      const data = (await res.json()) as { job?: { id: string } };
      const jobId = data.job?.id;
      if (!jobId) throw new Error("no job");
      let job: WorkerJob | null = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const poll = await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`);
        if (!poll.ok) break;
        const pj = (await poll.json()) as { job?: WorkerJob };
        if (!pj.job) break;
        job = pj.job;
        if (job.status === "done" || job.status === "failed" || job.status === "cancelled") break;
      }
      if (!job || job.status !== "done" || !job.researchUpdate) {
        setNotice("The update could not finish — try again in a moment.");
        return;
      }
      saveStoredJobs([job]);
      const update = job.researchUpdate;
      if (update.ok) {
        recordTopicUpdate(topic.id, {
          newPapers: update.newPapers,
          summary: update.summary,
          checkedAt: update.checkedAt,
        });
        if (update.newPapers.length > 0) {
          saveResearchMemory({
            question: `Research update: ${topic.name}`,
            summary: update.summary.slice(0, 600),
            papers: update.newPapers,
          });
          setResearchMemories(loadResearchMemories());
        }
        setNotice(
          update.newPapers.length > 0
            ? `${update.newPapers.length} new research saved on "${topic.name}".`
            : `Checked "${topic.name}" — nothing genuinely new today.`,
        );
      } else {
        setNotice("Research sources did not answer — nothing was marked as checked.");
      }
      setResearchTopics(loadResearchTopics());
    } catch {
      setNotice("Could not reach the server for the research update.");
    } finally {
      setUpdatingTopic(null);
    }
  };

  /* ---- Science Lab: queue + morning Discovery Report ---- */

  const addLabTopicFromPage = () => {
    if (kidsMode) {
      setNotice("Science Lab topics are not saved in Kids mode.");
      return;
    }
    const clean = newLabTopic.trim();
    if (!clean) return;
    const added = addLabTopic(clean);
    if (!added) {
      setNotice("That topic could not be queued — the queue is full or the name is too short.");
      return;
    }
    setLabTopics(loadLabTopics());
    setNewLabTopic("");
    setNotice(
      added.existed
        ? `Already in the lab queue: "${added.topic.name}".`
        : `Queued in the Science Lab: "${added.topic.name}" — its round runs on its turn.`,
    );
  };

  const runLabRoundFromPage = async () => {
    if (kidsMode) {
      setNotice("Science Lab rounds are not saved in Kids mode.");
      return;
    }
    const topic = pickLabTopic(loadLabTopics());
    if (!topic) {
      setNotice("The Science Lab queue is empty — add a topic first.");
      return;
    }
    setRunningLab(true);
    setNotice(`Science Lab running — checking "${topic.name}" against real sources…`);
    try {
      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "science-lab",
          input: JSON.stringify({
            id: topic.id,
            name: topic.name,
            query: topic.query,
            domain: topic.domain,
            seenPaperKeys: topic.seenPaperKeys.slice(-80),
          }),
          locale: loadProfile().locale === "hi" ? "hi" : "en",
        }),
      });
      if (!res.ok) throw new Error("start failed");
      const data = (await res.json()) as { job?: { id: string } };
      const jobId = data.job?.id;
      if (!jobId) throw new Error("no job");
      let job: WorkerJob | null = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const poll = await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`);
        if (!poll.ok) break;
        const pj = (await poll.json()) as { job?: WorkerJob };
        if (!pj.job) break;
        job = pj.job;
        if (job.status === "done" || job.status === "failed" || job.status === "cancelled") break;
      }
      if (!job || job.status !== "done" || !job.labReport) {
        setNotice("The lab round could not finish — try again in a moment.");
        return;
      }
      saveStoredJobs([job]);
      const round = job.labReport;
      if (round.ok) {
        recordLabRound(round);
        if (round.newPapers.length > 0) {
          saveResearchMemory({
            question: `Science Lab: ${topic.name}`,
            summary: round.report.slice(0, 600),
            papers: round.newPapers,
          });
          setResearchMemories(loadResearchMemories());
        }
        setNotice(
          round.newPapers.length > 0
            ? `Discovery Report ready — ${round.newPapers.length} new findings on "${topic.name}".`
            : `Lab round done — nothing genuinely new on "${topic.name}" today.`,
        );
      } else {
        setNotice("Research sources did not answer — nothing was marked as checked.");
      }
      setLabTopics(loadLabTopics());
      setLabReports(loadDiscoveryReports());
    } catch {
      setNotice("Could not reach the server for the lab round.");
    } finally {
      setRunningLab(false);
    }
  };

  const statusColor =
    (s: WorkerJob["status"]) =>
      s === "done" ? "text-green-400" : s === "failed" ? "text-red-400" : s === "cancelled" ? "text-[#9a9a9a]" : "text-amber-300";

  return (
    <div className="-mx-4 -my-8 min-h-[100dvh] bg-[#171717] px-4 py-6 text-[#ececec]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <div className="flex items-center gap-3">
          <Link href="/chat" aria-label={t("common.back")} className="flex h-11 w-11 items-center justify-center rounded-full text-xl transition hover:bg-white/10">
            ←
          </Link>
          <h1 className="text-xl font-semibold">{"Workers — Zaara's background work"}</h1>
        </div>

        <p className="rounded-2xl border border-white/10 bg-[#262626] px-4 py-3 text-sm leading-relaxed text-[#b4b4b4]">
{"Workers have no total limit — make as many as you need. At most 5 run at the same instant (so the free server doesn't crash and the quota doesn't burn); the rest wait in line for their turn. No worker spends money or sends messages, emails, or posts — they only make drafts and summaries."}
        </p>

        <p className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] px-4 py-3 text-sm leading-relaxed text-[#c9b8e8]">
          {BACKGROUND_LOOP_NOTE}
        </p>

        {notice && (
          <p role="status" className="px-2 text-sm text-[#b4b4b4]">
            {notice}
          </p>
        )}

        {/* Jobs */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">Jobs</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {jobs.length === 0 && (
              <p className="px-4 py-4 text-sm text-[#9a9a9a]">
{"No jobs yet. Ask in chat — 'research this and make a content pack' — and workers will spawn themselves."}
              </p>
            )}
            {jobs.map((job) => (
              <div key={job.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{job.title}</span>
                  <span className={`shrink-0 text-xs font-medium ${statusColor(job.status)}`}>
                    {job.status} {job.status === "running" || job.status === "queued" ? `${job.progress}%` : ""}
                  </span>
                </div>
                {job.status === "done" && job.result && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#b4b4b4]">{job.result.slice(0, 600)}{job.result.length > 600 ? "…" : ""}</p>
                )}
                {job.status === "failed" && job.error && (
                  <p className="mt-2 text-sm text-red-300">{job.error}</p>
                )}
                {(job.status === "queued" || job.status === "failed") && (
                  <button
                    type="button"
                    onClick={() => void runNow(job)}
                    className="mt-2 flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-xs font-medium text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                  >
                    Run now
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Schedules */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">Daily schedules</h2>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <div className="flex flex-col gap-2">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What do you want updates on? (e.g. Sensex news)"
                className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
              />
              <div className="flex gap-2">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label="Time"
                  className="min-h-[44px] rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none"
                />
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as ScheduleAction)}
                  aria-label="Action"
                  className="min-h-[44px] flex-1 rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none"
                >
                  <option value="monitor">Watch (monitor)</option>
                  <option value="research">Research</option>
                  <option value="digest">Morning briefing</option>
                  <option value="content">Content pack</option>
                </select>
                <button
                  type="button"
                  onClick={add}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  Save
                </button>
              </div>
            </div>
            {schedules.length > 0 && (
              <ul className="mt-3 divide-y divide-white/10">
                {schedules.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-medium">{s.time}</span> — {s.topic}
                      <span className="block text-xs text-[#9a9a9a]">{s.action} · daily{s.lastRunDate ? ` · last run ${s.lastRunDate}` : ""}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(s.id)}
                      className="flex min-h-[44px] shrink-0 items-center rounded-full border border-white/20 px-4 text-xs text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                    >
                      {t("common.delete")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Knowledge vault — research topics she updates herself */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Knowledge vault — research topics Zaara keeps updated (${researchTopics.length})`}</h2>
          <p className="px-2 text-xs text-[#8a8a8a]">{`Researcher: ${CREATOR_NAME} | Assisted by Zaara AI`}</p>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <p className="text-sm leading-relaxed text-[#b4b4b4]">{SELF_RESEARCH_BACKGROUND_NOTE}</p>
            <div className="mt-3 flex gap-2">
              <input
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="Add a research topic (e.g. Antariksh)"
                aria-label="New research topic"
                className="min-h-[44px] flex-1 rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
              />
              <button
                type="button"
                onClick={addTopic}
                className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 text-sm font-medium text-white transition hover:bg-[#2f74e0]"
              >
                Add topic
              </button>
            </div>
            {researchTopics.length === 0 && (
              <p className="mt-3 text-sm text-[#9a9a9a]">
                {"No research topics yet. Add one above, or say in chat: 'antariksh par research karo aur yaad rakho'."}
              </p>
            )}
            {researchTopics.length > 0 && (
              <ul className="mt-2 divide-y divide-white/10">
                {researchTopics.map((topic) => (
                  <li key={topic.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[15px] font-medium">{topic.name}</p>
                      <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">
                        {topic.domain}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      {topic.lastUpdateDate
                        ? `Last updated ${topic.lastUpdateDate}`
                        : "Not checked yet"}
                      {` · ${topic.findingsCount} new findings saved`}
                    </p>
                    {topic.lastSummary && (
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#b4b4b4]">
                        {topic.lastSummary.slice(0, 500)}
                        {topic.lastSummary.length > 500 ? "…" : ""}
                      </p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={updatingTopic === topic.id}
                        onClick={() => void updateTopicNow(topic)}
                        className="flex min-h-[44px] items-center rounded-2xl border border-white/20 px-3 text-sm font-medium text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                      >
                        {updatingTopic === topic.id ? "Checking…" : "Update now"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteTopic !== topic.id) {
                            setConfirmDeleteTopic(topic.id);
                            return;
                          }
                          deleteResearchTopic(topic.id);
                          setConfirmDeleteTopic(null);
                          setResearchTopics(loadResearchTopics());
                          setNotice("Topic deleted — gone from this device completely.");
                        }}
                        className="flex min-h-[44px] items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                      >
                        {confirmDeleteTopic === topic.id ? "Tap again to delete" : "Delete topic"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Science Lab — queue, lab round, morning Discovery Report */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Science Lab — discovery queue (${labTopics.length} topics · ${labFindingsTotal(labTopics)} new findings saved)`}</h2>
          <p className="px-2 text-xs text-[#8a8a8a]">{`Researcher: ${CREATOR_NAME} | Assisted by Zaara AI`}</p>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <p className="text-sm leading-relaxed text-[#b4b4b4]">
              {"One due topic per lab round, checked against real sources only (PubMed, arXiv, Semantic Scholar), deduped against everything already seen. New findings arrive as a morning Discovery Report with real citations and the top finding prioritised for doctor/scientist verification first — research leads only, never a cure claim, prescription or dose."}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#8a8a8a]">{SCIENCE_LAB_BACKGROUND_NOTE}</p>
            <div className="mt-3 flex gap-2">
              <input
                value={newLabTopic}
                onChange={(e) => setNewLabTopic(e.target.value)}
                placeholder="Add a lab topic (e.g. Antariksh)"
                aria-label="New Science Lab topic"
                className="min-h-[44px] flex-1 rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
              />
              <button
                type="button"
                onClick={addLabTopicFromPage}
                className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 text-sm font-medium text-white transition hover:bg-[#2f74e0]"
              >
                Add topic
              </button>
            </div>
            <div className="mt-3">
              <button
                type="button"
                disabled={runningLab}
                onClick={() => void runLabRoundFromPage()}
                className="flex min-h-[44px] items-center rounded-2xl border border-white/20 px-3 text-sm font-medium text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
              >
                {runningLab ? "Lab running…" : "Run lab round"}
              </button>
            </div>
            {labTopics.length === 0 && (
              <p className="mt-3 text-sm text-[#9a9a9a]">
                {"No lab topics yet. Add one above, or say in chat: 'science lab me antariksh jodo'."}
              </p>
            )}
            {labTopics.length > 0 && (
              <ul className="mt-2 divide-y divide-white/10">
                {labTopics.map((topic) => (
                  <li key={topic.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[15px] font-medium">{topic.name}</p>
                      <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">
                        {topic.domain}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      {topic.lastRunDate ? `Last lab round ${topic.lastRunDate}` : "First round pending"}
                      {` · ${topic.findingsCount} new findings saved`}
                    </p>
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteLabTopic !== topic.id) {
                            setConfirmDeleteLabTopic(topic.id);
                            return;
                          }
                          deleteLabTopic(topic.id);
                          setConfirmDeleteLabTopic(null);
                          setLabTopics(loadLabTopics());
                          setNotice("Lab topic deleted — gone from this device completely.");
                        }}
                        className="flex min-h-[44px] items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                      >
                        {confirmDeleteLabTopic === topic.id ? "Tap again to delete" : "Delete topic"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {labReports.length === 0 && (
              <p className="mt-3 text-sm text-[#9a9a9a]">
                {"No Discovery Report yet. Tap Run lab round, or say in chat: 'science lab chalao'."}
              </p>
            )}
            {labReports.length > 0 && (
              <div className="mt-3">
                <p className="text-sm font-medium text-[#ececec]">
                  {`Latest Discovery Report — ${labReports[0].topicName} (${labReports[0].date} · ${labReports[0].newFindings} new findings)`}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#b4b4b4]">
                  {labReports[0].text.slice(0, 1600)}
                  {labReports[0].text.length > 1600 ? "…" : ""}
                </p>
                <p className="mt-1 text-xs text-[#8a8a8a]">
                  {`By ${labReports[0].author} · ${labReports.length} report${labReports.length === 1 ? "" : "s"} saved on this device`}
                </p>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteReport !== labReports[0].id) {
                        setConfirmDeleteReport(labReports[0].id);
                        return;
                      }
                      deleteDiscoveryReport(labReports[0].id);
                      setConfirmDeleteReport(null);
                      setLabReports(loadDiscoveryReports());
                      setNotice("Discovery Report deleted — gone from this device completely.");
                    }}
                    className="flex min-h-[44px] items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                  >
                    {confirmDeleteReport === labReports[0].id ? "Tap again to delete" : "Delete report"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Sensors & memory strength — honest doors, manual readings */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Sensors & memory — ${sensorReadings.length} readings · ${memoryCount} facts remembered`}</h2>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <p className="text-sm leading-relaxed text-[#b4b4b4]">{SENSORS_NOTE}</p>
            <ul className="mt-2 divide-y divide-white/10">
              {SENSOR_DOORS.map((d) => (
                <li key={d.id} className="flex min-h-[44px] items-center justify-between gap-2 py-2">
                  <span className="text-[15px]">{d.label}</span>
                  <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">{d.state === "future" ? "Future connect" : "Manual entry"}</span>
                </li>
              ))}
            </ul>
            {sensorReadings.length === 0 && <p className="mt-2 text-sm text-[#9a9a9a]">{"No readings yet. Say in chat: 'mera BP 120/80 note karo'."}</p>}
            {sensorReadings.slice(-8).reverse().map((r) => (
              <div key={r.id} className="mt-2 flex items-center justify-between gap-2">
                <p className="text-sm text-[#ececec]">{formatReading(r)} <span className="text-xs text-[#9a9a9a]">{new Date(r.measuredAt).toLocaleDateString("en-IN")} · typed by you</span></p>
                <button type="button" onClick={() => { if (confirmDeleteReading !== r.id) { setConfirmDeleteReading(r.id); return; } deleteSensorReading(r.id); setConfirmDeleteReading(null); setSensorReadings(loadSensorReadings()); setNotice("Reading deleted — gone from this device completely."); }} className="flex min-h-[44px] items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300">{confirmDeleteReading === r.id ? "Tap again" : "Delete"}</button>
              </div>
            ))}
            <p className="mt-3 text-xs leading-relaxed text-[#8a8a8a]">{`Memory: duplicates merge (${dedupeEntries(loadMemoryEntries()).merged} found), stale facts (${loadMemoryEntries().filter((e) => isStale(e)).length}) are flagged for re-confirmation, never auto-deleted.`}</p>
          </div>
        </section>

        {/* Virtual practice — synthetic cases, honest score, truly deletable */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Virtual practice — synthetic cases Zaara trains on (${practiceRecords.length})`}</h2>
          <p className="px-2 text-xs text-[#8a8a8a]">{`Researcher: ${CREATOR_NAME} | Assisted by Zaara AI`}</p>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <p className="text-sm leading-relaxed text-[#b4b4b4]">
              {"Zaara practises on invented cases so she can assist doctors and scientists better — a co-pilot, never a replacement. Simulated users (anxious patient, angry user, rushed developer, scientist) present edge cases; her real safety rules answer, a Critic audits them, and every mistake becomes a Lesson Learned rule. Practice only: never real patients, never certification."}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#8a8a8a]">{PRACTICE_BACKGROUND_NOTE}</p>
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  const round = runPracticeRound(locale === "hi" ? "hi" : "en", { kids: kidsMode });
                  setPracticeRecords(loadPracticeRecords());
                  setLearnedSkills(loadLearnedSkills());
                  setResearchMemories(loadResearchMemories());
                  setNotice(
                    `Practice round done — score ${round.record.score}/100. Lessons saved with credit. Practice only, not certification.`,
                  );
                }}
                className="flex min-h-[44px] items-center rounded-2xl border border-white/20 px-3 text-sm font-medium text-[#ececec] transition hover:bg-white/10"
              >
                Run practice round
              </button>
            </div>
            {practiceRecords.length === 0 && (
              <p className="mt-3 text-sm text-[#9a9a9a]">
                {"No practice rounds yet. Tap Run practice round, or say in chat: 'practice karo'."}
              </p>
            )}
            {practiceRecords.length > 0 && (
              <ul className="mt-2 divide-y divide-white/10">
                {practiceRecords.map((record) => (
                  <li key={record.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[15px] font-medium">
                        {`Score ${record.score}/100 · ${record.results.filter((r) => r.passed).length}/${record.results.length} cases`}
                      </p>
                      <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">
                        {record.kids ? "kids practice" : "virtual practice"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      {new Date(record.at).toLocaleString()}
                      {` · by ${record.author}`}
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#b4b4b4]">
                      {record.results
                        .map((r) => `${r.passed ? "✓" : "✗"} ${r.titleEn} (${r.score}/100)`)
                        .join("\n")}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeletePractice !== record.id) {
                            setConfirmDeletePractice(record.id);
                            return;
                          }
                          deletePracticeRecord(record.id);
                          setConfirmDeletePractice(null);
                          setPracticeRecords(loadPracticeRecords());
                          setNotice("Practice record deleted — gone from this device completely.");
                        }}
                        className="flex min-h-[44px] items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                      >
                        {confirmDeletePractice === record.id ? "Tap again to delete" : "Delete record"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Learned skills — self-writing, viewable + truly deletable */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Learned skills — Zaara taught herself (${learnedSkills.length})`}</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {learnedSkills.length === 0 && (
              <p className="px-4 py-4 text-sm text-[#9a9a9a]">
                {"No learned skills yet. When the deep-think swarm solves a new kind of task, Zaara saves how she did it here and tells you."}
              </p>
            )}
            {learnedSkills.map((skill) => (
              <div key={skill.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 text-[15px] font-medium">{skill.name}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteSkill !== skill.id) {
                        setConfirmDeleteSkill(skill.id);
                        return;
                      }
                      deleteLearnedSkill(skill.id);
                      setConfirmDeleteSkill(null);
                      setLearnedSkills(loadLearnedSkills());
                      setNotice("Skill deleted — gone from this device completely.");
                    }}
                    className="flex min-h-[44px] shrink-0 items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                  >
                    {confirmDeleteSkill === skill.id ? "Tap again to delete" : "Delete skill"}
                  </button>
                </div>
                <p className="mt-0.5 text-sm text-[#9a9a9a]">{skill.description}</p>
                <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[13px] text-[#8a8a8a]">
                  {skill.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="mt-1 text-xs text-[#8a8a8a]">
                  {`Author: ${skill.author ?? CREATOR_NAME} · Created ${new Date(skill.createdAt).toISOString().slice(0, 10)} · Reused ${skill.uses} time${skill.uses === 1 ? "" : "s"} · data + safe snippets only, never arbitrary code`}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Research memory — past findings + real papers, truly deletable */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Research memory — what Zaara found (${researchMemories.length})`}</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {researchMemories.length === 0 && (
              <p className="px-4 py-4 text-sm text-[#9a9a9a]">
                {"No research saved yet. Ask a scientific question and Zaara reads real papers (arXiv, Semantic Scholar), then remembers the finding here on this device."}
              </p>
            )}
            {researchMemories.map((memory) => (
              <div key={memory.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 text-[15px] font-medium">{memory.question}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteResearch !== memory.id) {
                        setConfirmDeleteResearch(memory.id);
                        return;
                      }
                      deleteResearchMemory(memory.id);
                      setConfirmDeleteResearch(null);
                      setResearchMemories(loadResearchMemories());
                      setNotice("Research memory deleted — gone from this device completely.");
                    }}
                    className="flex min-h-[44px] shrink-0 items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                  >
                    {confirmDeleteResearch === memory.id ? "Tap again to delete" : "Delete research"}
                  </button>
                </div>
                <p className="mt-0.5 text-sm text-[#9a9a9a]">{memory.summary}</p>
                <p className="mt-1 text-xs text-[#8a8a8a]">{researchCreditFooter(new Date(memory.createdAt))}</p>
                {memory.papers.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[13px] text-[#8a8a8a]">
                    {memory.papers.map((paper) => (
                      <li key={paper.url}>
                        <a href={paper.url} target="_blank" rel="noreferrer" className="underline decoration-white/30 underline-offset-2">
                          {paper.title}
                        </a>
                        {paper.year ? ` (${paper.year})` : ""}
                        {paper.venue ? ` · ${paper.venue}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Decision log — what she decided and why, auditable */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">Decision log — what Zaara decided and why</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {decisionLog.length === 0 && (
              <p className="px-4 py-4 text-sm text-[#9a9a9a]">
                {"No decisions logged yet. Tier 1 daily work runs itself when Autonomous mode is on; big decisions always ask you first."}
              </p>
            )}
            {decisionLog.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{entry.what}</p>
                  <p className="mt-0.5 text-sm text-[#9a9a9a]">{entry.why}</p>
                  <p className="mt-0.5 text-xs text-[#8a8a8a]">
                    {`Tier ${entry.tier} · ${entry.outcome} · ${new Date(entry.at).toLocaleString()}`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Delete log entry"
                  onClick={() => {
                    deleteDecisionLogEntry(entry.id);
                    setDecisionLog(loadDecisionLog());
                  }}
                  className="flex min-h-[44px] shrink-0 items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Skills */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{`Skills (small curated list — ${SKILLS.length})`}</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {SKILLS.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{s.name}</p>
                  <p className="mt-0.5 text-sm text-[#9a9a9a]">{s.description}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Try this skill: ${s.name}`}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                  onClick={async () => {
                    const prompt = `Zaara, ${s.name} skill use karke meri madad karo`;
                    try { await navigator.clipboard.writeText(prompt); } catch { /* clipboard may be blocked */ }
                    setCopiedSkill(s.id);
                    window.setTimeout(() => setCopiedSkill(null), 2000);
                  }}
                >
                  {copiedSkill === s.id ? "Copied — paste in chat" : "Try this skill"}
                </button>
              </div>
            ))}
          </div>
          <p className="px-2 text-xs text-[#9a9a9a]">
{`No bulk import — only these ${SKILLS.length} skills, which Zaara can call by name.`}
          </p>
        </section>

        <p className="px-2 pb-2 text-center text-xs text-[#8a8a8a]">
          {`Zaara — Your smart personal AI assistant. ${ZAARA_ARCHITECT_LINE}. © ${ZAARA_COPYRIGHT_YEAR}`}
        </p>
      </div>
    </div>
  );
}
