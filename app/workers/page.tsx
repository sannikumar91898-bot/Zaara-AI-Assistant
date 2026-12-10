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

/**
 * Workers page — Zaara's background workers, schedules, and skills.
 * - Jobs: the device copy (localStorage) merged with the live server
 *   registry, polled while anything is running.
 * - Schedules: daily, device-local. They run when the app opens after
 *   their time (no server cron in V1) or when the daily Vercel cron
 *   fires (once the cron is enabled in the dashboard).
 * - Skills: the small curated list (8) the orchestrator can call.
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

  const refresh = useCallback(async () => {
    const stored = loadStoredJobs();
    setJobs(stored);
    setSchedules(loadSchedules());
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
    setNotice(locale === "hi" ? "Chala rahi hoon…" : "Starting…");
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
          setNotice(locale === "hi" ? "Job shuru nahi ho paya." : "The job could not start.");
          return;
        }
        const data = (await res.json()) as { job?: WorkerJob };
        if (data.job) {
          saveStoredJobs([data.job]);
          setJobs(loadStoredJobs());
          setNotice(
            data.job.status === "done"
              ? locale === "hi"
                ? "Job ho gaya — neeche result dekho."
                : "Job finished — see the result below."
              : locale === "hi"
                ? `Job nahi ho paya: ${data.job.error ?? data.job.status}`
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
        setNotice(locale === "hi" ? "Worker shuru nahi ho paya." : "The worker could not start.");
        return;
      }
      const data = (await res.json()) as { job?: WorkerJob };
      if (data.job) {
        saveStoredJobs([data.job]);
        setJobs(loadStoredJobs());
        setNotice(locale === "hi" ? "Worker shuru ho gaya — neeche status dekho." : "Worker started — see the status below.");
      }
    } catch {
      setNotice(locale === "hi" ? "Server se connect nahi ho paya." : "Could not reach the server.");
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
        locale === "hi"
          ? mirrored
            ? `Schedule save ho gaya — roz ${item.time} baje: "${item.topic}". Server queue me bhi daal diya, taaki daily cron app band hone par bhi chalaye.`
            : `Schedule save ho gaya — roz ${item.time} baje: "${item.topic}". Server queue me nahi daal payi (server nahi mila) — ye tab chalega jab app khuli hogi.`
          : mirrored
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

  const statusColor =
    (s: WorkerJob["status"]) =>
      s === "done" ? "text-green-400" : s === "failed" ? "text-red-400" : s === "cancelled" ? "text-[#9a9a9a]" : "text-amber-300";

  return (
    <div className="-mx-4 -my-8 min-h-[100dvh] bg-[#171717] px-4 py-6 text-[#ececec]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <div className="flex items-center gap-3">
          <Link href="/chat" aria-label={t("common.back")} className="flex h-9 w-9 items-center justify-center rounded-full text-xl transition hover:bg-white/10">
            ←
          </Link>
          <h1 className="text-xl font-semibold">{locale === "hi" ? "Workers — Zaara ke peeche kaam" : "Workers — Zaara's background work"}</h1>
        </div>

        <p className="rounded-2xl border border-white/10 bg-[#262626] px-4 py-3 text-sm leading-relaxed text-[#b4b4b4]">
          {locale === "hi"
            ? "Workers ki koi total limit nahi hai — jitne chahiye, utne banao. Ek second me zyada se zyada 5 ek saath chalte hain (free server na toote, quota na jale); baaki line me khade hokar apni baari ka intezaar karte hain. Koi worker paisa kharch nahi karta, message/email/post nahi bhejta — sirf draft aur summary banata hai."
            : "Workers have no total limit — make as many as you need. At most 5 run at the same instant (so the free server doesn't crash and the quota doesn't burn); the rest wait in line for their turn. No worker spends money or sends messages, emails, or posts — they only make drafts and summaries."}
        </p>

        {notice && (
          <p role="status" className="px-2 text-sm text-[#b4b4b4]">
            {notice}
          </p>
        )}

        {/* Jobs */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{locale === "hi" ? "Jobs" : "Jobs"}</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {jobs.length === 0 && (
              <p className="px-4 py-4 text-sm text-[#9a9a9a]">
                {locale === "hi"
                  ? "Abhi koi job nahi hai. Chat me bolo — 'research karo aur content pack banao' — aur workers khud ban jayenge."
                  : "No jobs yet. Ask in chat — 'research this and make a content pack' — and workers will spawn themselves."}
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
                    className="mt-2 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-[#ececec] transition hover:bg-white/10"
                  >
                    {locale === "hi" ? "Abhi chalao" : "Run now"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Schedules */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{locale === "hi" ? "Roz ke schedules" : "Daily schedules"}</h2>
          <div className="rounded-3xl bg-[#262626] px-4 py-3">
            <div className="flex flex-col gap-2">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={locale === "hi" ? "Kis cheez ki khabar chahiye? (jaise: Sensex ki khabar)" : "What do you want updates on? (e.g. Sensex news)"}
                className="w-full rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
              />
              <div className="flex gap-2">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label="Time"
                  className="rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none"
                />
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as ScheduleAction)}
                  aria-label="Action"
                  className="flex-1 rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none"
                >
                  <option value="monitor">{locale === "hi" ? "Nazar rakho (monitor)" : "Watch (monitor)"}</option>
                  <option value="research">{locale === "hi" ? "Research karo" : "Research"}</option>
                  <option value="digest">{locale === "hi" ? "Subah ki briefing" : "Morning briefing"}</option>
                  <option value="content">{locale === "hi" ? "Content pack" : "Content pack"}</option>
                </select>
                <button
                  type="button"
                  onClick={add}
                  className="shrink-0 rounded-full bg-[#3a83f7] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#2f74e0]"
                >
                  {locale === "hi" ? "Save karo" : "Save"}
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
                      className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-xs text-[#ececec] transition hover:bg-white/10"
                    >
                      {t("common.delete")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Skills */}
        <section className="flex flex-col gap-2">
          <h2 className="px-2 text-sm text-[#9a9a9a]">{locale === "hi" ? "Skills (chhoti curated list — 8)" : "Skills (small curated list — 8)"}</h2>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            {SKILLS.map((s) => (
              <div key={s.id} className="px-4 py-3">
                <p className="text-[15px] font-medium">{s.name}</p>
                <p className="mt-0.5 text-sm text-[#9a9a9a]">{s.description}</p>
              </div>
            ))}
          </div>
          <p className="px-2 text-xs text-[#9a9a9a]">
            {locale === "hi"
              ? "Koi bulk import nahi — sirf ye 8 skills, jinhe Zaara naam se bula sakti hai."
              : "No bulk import — only these 8 skills, which Zaara can call by name."}
          </p>
        </section>
      </div>
    </div>
  );
}
