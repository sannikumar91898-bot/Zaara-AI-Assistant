import { NextRequest, NextResponse } from "next/server";
import { dueBackendJobs, updateBackendJob } from "@/lib/server-jobs";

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
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const key = new URL(req.url).searchParams.get("key");
    if (key !== secret) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }
  const due = await dueBackendJobs();
  const results: { id: string; status: string; note: string }[] = [];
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
        results.push({ id: job.id, status: "done", note: "Ran via /api/jobs." });
      } else {
        await updateBackendJob(job.id, { status: "failed", error: `cron: jobs route ${res.status}`, finishedAt: new Date().toISOString() });
        results.push({ id: job.id, status: "failed", note: `Jobs route returned ${res.status}.` });
      }
    } catch {
      await updateBackendJob(job.id, { status: "failed", error: "cron: network", finishedAt: new Date().toISOString() });
      results.push({ id: job.id, status: "failed", note: "Network error calling /api/jobs." });
    }
  }
  return NextResponse.json({
    ok: true,
    ran: results.length,
    results,
    note: due.length === 0 ? "No due jobs." : undefined,
  });
}
