import { NextRequest, NextResponse } from "next/server";
import { addBackendJob, dueBackendJobs, newBackendJob, updateBackendJob } from "@/lib/server-jobs";
import { checkCronAuth } from "@/lib/auth-doors";

/**
 * Next occurrence of a runAt time — same clock time tomorrow. A daily
 * schedule's job must come back tomorrow, or the schedule would run
 * exactly once and silently die. A failed run is re-created too: a
 * failed day is retried tomorrow, not dropped.
 */
function nextDayRunAt(runAt: string | null): string {
  const next = runAt ? new Date(runAt) : new Date();
  if (Number.isNaN(next.getTime())) next.setTime(Date.now());
  next.setDate(next.getDate() + 1);
  return next.toISOString();
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron — Vercel Cron trigger stub for due backend jobs.
 *
 * HOW TO ENABLE (SANNI, Vercel dashboard — free Hobby plan):
 * 1. vercel.json already lists this path as a daily cron (02:00 UTC).
 * 2. After deploy, open the Vercel dashboard → project → Settings →
 *    Cron Jobs and confirm it is enabled. Hobby allows one cron per
 *    day at most — this one runs once daily.
 * 3. Optional: set CRON_SECRET in Vercel env; then the cron URL must
 *    carry ?key=<secret>. Without the env var, the route still runs
 *    (Vercel Cron calls it directly) but anyone who knows the URL
 *    could trigger it — it only runs queued jobs, spends no money,
 *    and never sends/posts anything, so the risk is just wasted work.
 *
 * HONEST LIMIT: until the cron is enabled in the dashboard, this
 * route runs ONLY when something calls it. Nothing on free Vercel
 * runs 24x7 by itself — due jobs also run when the app is open (the
 * chat checks schedules on mount) or when "Run now" is tapped.
 * This route never sends emails/messages/posts — it only produces
 * job results (drafts + summaries) for SANNI to review.
 */
export async function GET(req: NextRequest) {
  // Phase 16: Vercel Cron proves itself with Authorization: Bearer
  // <CRON_SECRET> automatically; ?key= legacy form still accepted.
  // No CRON_SECRET set = honest open mode (guide in Settings).
  if (!checkCronAuth(req, process.env)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const due = await dueBackendJobs();
  const results: { id: string; status: string; note: string; nextJobId?: string }[] = [];
  for (const job of due) {
    // Execute via /api/jobs run-action — same honest runner (draft-only
    // posting, no model key = honest failure, no fake results).
    try {
      const base = new URL(req.url).origin;
      const res = await fetch(`${base}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run", id: job.id, locale: "hi" }),
      });
      if (res.ok) {
        const entry: { id: string; status: string; note: string; nextJobId?: string } = {
          id: job.id,
          status: "done",
          note: "Ran via /api/jobs.",
        };
        // Daily schedules recur: re-create tomorrow's job, or the
        // schedule would run exactly once and silently die.
        if (job.kind === "schedule" && job.scheduleId) {
          const next = newBackendJob(job.type, job.title, job.input, {
            kind: "schedule",
            runAt: nextDayRunAt(job.runAt),
            scheduleId: job.scheduleId,
          });
          await addBackendJob(next);
          entry.nextJobId = next.id;
          entry.note = "Ran via /api/jobs. Tomorrow's job re-created.";
        }
        results.push(entry);
      } else {
        await updateBackendJob(job.id, { status: "failed", error: `cron: jobs route ${res.status}`, finishedAt: new Date().toISOString() });
        const entry: { id: string; status: string; note: string; nextJobId?: string } = {
          id: job.id,
          status: "failed",
          note: `Jobs route returned ${res.status}.`,
        };
        // A failed schedule day is retried tomorrow, not dropped.
        if (job.kind === "schedule" && job.scheduleId) {
          const next = newBackendJob(job.type, job.title, job.input, {
            kind: "schedule",
            runAt: nextDayRunAt(job.runAt),
            scheduleId: job.scheduleId,
          });
          await addBackendJob(next);
          entry.nextJobId = next.id;
          entry.note = `Jobs route returned ${res.status}. Tomorrow's job re-created.`;
        }
        results.push(entry);
      }
    } catch {
      await updateBackendJob(job.id, { status: "failed", error: "cron: network", finishedAt: new Date().toISOString() });
      const entry: { id: string; status: string; note: string; nextJobId?: string } = {
        id: job.id,
        status: "failed",
        note: "Network error calling /api/jobs.",
      };
      if (job.kind === "schedule" && job.scheduleId) {
        const next = newBackendJob(job.type, job.title, job.input, {
          kind: "schedule",
          runAt: nextDayRunAt(job.runAt),
          scheduleId: job.scheduleId,
        });
        await addBackendJob(next);
        entry.nextJobId = next.id;
        entry.note = "Network error calling /api/jobs. Tomorrow's job re-created.";
      }
      results.push(entry);
    }
  }
  return NextResponse.json({
    ok: true,
    ran: results.length,
    results,
    note: due.length === 0 ? "No due jobs." : undefined,
  });
}
