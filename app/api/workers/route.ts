import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/lib/types";
import {
  buildResearchCallModel,
  cancelJob,
  createJob,
  getJob,
  jobSummary,
  listJobs,
  pumpQueue,
  workerTitle,
  type WorkerJob,
  type WorkerType,
} from "@/lib/workers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WORKER_TYPES: WorkerType[] = ["research", "content", "monitor", "posting", "digest", "analytics"];

/**
 * GET /api/workers — list jobs in this server session's registry.
 * GET /api/workers?id=… — one job.
 * The device keeps its own copy in localStorage (lib/workers.ts) —
 * this registry is per server session and does not survive redeploy.
 */
export async function GET(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const job = getJob(id);
    if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    return NextResponse.json({ job });
  }
  return NextResponse.json({ jobs: listJobs().map(jobSummary) });
}

interface CreateWorkerBody {
  type?: string;
  input?: string;
  locale?: Locale;
  autonomous?: boolean;
  autonomousPostingEnabled?: boolean;
  prevSummary?: string;
}

/**
 * POST /api/workers — spawn a worker. Zaara herself calls this from
 * chat fan-out, and the Workers page calls it too. There is NO total
 * limit on jobs — the concurrency guard (max 5 running at once) only
 * queues the rest; a queued job is never rejected.
 * Returns the job immediately (queued/running); poll GET for results.
 */
export async function POST(req: NextRequest) {
  let body: CreateWorkerBody;
  try {
    body = (await req.json()) as CreateWorkerBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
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
    return NextResponse.json({ error: "Give the worker something to do (input)." }, { status: 400 });
  }
  const locale = body.locale === "en" ? "en" : "hi";
  const job: WorkerJob = createJob(type, workerTitle(type, input || type), input);
  const callModel = type === "research" ? buildResearchCallModel() : undefined;
  // Fire-and-forget: the job runs in the background of this server
  // session; the client polls GET /api/workers?id=… for the result.
  void pumpQueue({
    locale,
    autonomousOn: body.autonomous === true,
    autonomousPostingEnabled: body.autonomousPostingEnabled === true,
    ...(body.prevSummary ? { prevSummary: body.prevSummary } : {}),
    ...(callModel ? { callModel } : {}),
  });
  return NextResponse.json({ job: jobSummary(job) }, { status: 202 });
}

/** DELETE /api/workers?id=… — cancel a queued job. */
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Pass ?id=…." }, { status: 400 });
  if (!cancelJob(id)) {
    const job = getJob(id);
    if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    return NextResponse.json({ error: `Job is ${job.status} — only a queued job can be cancelled.` }, { status: 409 });
  }
  return NextResponse.json({ ok: true, id });
}
