import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/lib/types";
import {
  addBackendJob,
  getBackendJob,
  listBackendJobs,
  newBackendJob,
  updateBackendJob,
} from "@/lib/server-jobs";
import {
  buildResearchCallModel,
  workerTitle,
  type WorkerType,
} from "@/lib/workers";
import { runDeepResearch } from "@/lib/research";
import { detectChatLanguage } from "@/lib/orchestrator";
import { buildContentPack, formatContentPack, buildChannelSummary } from "@/lib/content";
import { searchWithRealSources } from "@/lib/search";
import { buildMorningDigest } from "@/lib/ultron";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** A worker run can take a while (research hops) — use the full window. */
export const maxDuration = 60;

const WORKER_TYPES: WorkerType[] = ["research", "content", "monitor", "posting", "digest", "analytics"];

/**
 * GET /api/jobs — the server-side backend-jobs list (file-backed,
 * per-instance — see lib/server-jobs.ts for the honest limits).
 * POST /api/jobs {type, input, runAt?, action:"run", id?} — create a
 * backend job, or run one now. Jobs do NOT execute by themselves on
 * free Vercel: they run when /api/cron fires, when the app is open
 * and triggers them, or when action:"run" is called.
 */
export async function GET() {
  const jobs = await listBackendJobs();
  return NextResponse.json({
    jobs,
    note: "Server-side job list is file-backed and per-instance on free Vercel — the device copy in localStorage is the source of truth the user sees.",
  });
}

interface CreateJobBody {
  type?: string;
  input?: string;
  locale?: Locale;
  runAt?: string | null;
  scheduleId?: string;
  action?: string;
  id?: string;
}

export async function POST(req: NextRequest) {
  let body: CreateJobBody;
  try {
    body = (await req.json()) as CreateJobBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Run one queued job now (Workers page "Run now" / cron trigger).
  if (body.action === "run" && body.id) {
    const job = await getBackendJob(body.id);
    if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    if (job.status !== "queued") {
      return NextResponse.json({ error: `Job is ${job.status} — only a queued job can run.` }, { status: 409 });
    }
    const locale = body.locale === "en" ? "en" : "hi";
    const result = await runBackendJob(job.type, job.input, locale);
    await updateBackendJob(job.id, {
      status: result.ok ? "done" : "failed",
      progress: 100,
      ...(result.text ? { result: result.text } : {}),
      ...(result.sources ? { sources: result.sources } : {}),
      ...(result.ok ? {} : { error: result.text }),
      finishedAt: new Date().toISOString(),
    });
    const updated = await getBackendJob(job.id);
    return NextResponse.json({ job: updated });
  }

  const type = body.type as WorkerType;
  if (!WORKER_TYPES.includes(type)) {
    return NextResponse.json(
      { error: `Unknown worker type. Use one of: ${WORKER_TYPES.join(", ")}.` },
      { status: 400 },
    );
  }
  const input = (body.input ?? "").trim();
  if (!input && type !== "content" && type !== "digest") {
    return NextResponse.json({ error: "Give the job something to do (input)." }, { status: 400 });
  }
  const job = newBackendJob(type, workerTitle(type, input || type), input, {
    kind: body.scheduleId ? "schedule" : "worker",
    runAt: body.runAt ?? null,
    ...(body.scheduleId ? { scheduleId: body.scheduleId } : {}),
  });
  await addBackendJob(job);
  return NextResponse.json({ job }, { status: 201 });
}

/** DELETE /api/jobs?id=… — cancel/remove a queued backend job. */
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Pass ?id=…." }, { status: 400 });
  const job = await getBackendJob(id);
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  if (job.status !== "queued") {
    return NextResponse.json({ error: `Job is ${job.status} — only a queued job can be removed.` }, { status: 409 });
  }
  await updateBackendJob(id, { status: "cancelled", finishedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true, id });
}

/**
 * Execute one backend job inline. Research needs a provider key;
 * without it the job fails honestly. Posting here is draft-only —
 * this path never posts to YouTube/Instagram (no connected account
 * is assumed and no video file is attached).
 */
async function runBackendJob(
  type: WorkerType,
  input: string,
  locale: Locale,
): Promise<{ ok: boolean; text: string; sources?: { title: string; url: string }[] }> {
  const hi = locale === "hi";
  if (type === "research") {
    const callModel = buildResearchCallModel();
    if (!callModel) {
      return { ok: false, text: hi ? "Research ke liye model key nahi mili (Groq/OpenRouter key server par nahi hai)." : "No model key found for research (no Groq/OpenRouter key on the server)." };
    }
    const research = await runDeepResearch({ question: input, detected: detectChatLanguage(input), callModel });
    if (!research.ok || !research.reply) return { ok: false, text: research.detail ?? "research:failed" };
    return { ok: true, text: research.reply, sources: research.sources.map((s) => ({ title: s.title, url: s.url })) };
  }
  if (type === "content") {
    return { ok: true, text: formatContentPack(buildContentPack(), locale) };
  }
  if (type === "analytics") {
    return { ok: true, text: buildChannelSummary({ locale, memories: [] }) };
  }
  if (type === "digest") {
    return { ok: true, text: buildMorningDigest({ locale, memories: [] }) };
  }
  if (type === "monitor") {
    const found = await searchWithRealSources(input);
    const text = found.text?.trim() ?? "";
    if (!text && found.sources.length === 0) {
      return { ok: false, text: hi ? `Monitor: "${input}" par koi bharosemand jaankari nahi mili.` : `Monitor: no reliable information found for "${input}".` };
    }
    return { ok: true, text: text.slice(0, 1500), sources: found.sources.map((s) => ({ title: s.title, url: s.url })) };
  }
  if (type === "posting") {
    const pack = buildContentPack();
    const first = pack.items[0];
    return {
      ok: true,
      text: hi
        ? `📝 Draft taiyaar hai — "${first.title}".\nPost nahi hua — backend job se post nahi hota; account connect + autonomous posting on hone par bhi video file chahiye.`
        : `📝 Draft ready — "${first.title}".\nNot posted — a backend job never posts by itself; even with a connected account and autonomous posting on, a video file is needed.`,
    };
  }
  return { ok: false, text: `Unknown worker type: ${type}` };
}
