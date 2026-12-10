/**
 * Zaara backend jobs store — server-side job list for /api/jobs and /api/cron.
 *
 * HONEST LIMIT, read this first: there is NO Vercel KV / database on
 * the free plan, so this store is a JSON file on the server's local
 * disk (ZAARA_JOBS_FILE env, default /tmp/zaara-jobs.json). On Vercel
 * serverless that disk is EPHEMERAL and PER-INSTANCE — a job saved by
 * one request may not be visible to the next request on another
 * instance, and everything is wiped on redeploy. So:
 * - The device copy (localStorage, lib/workers.ts) is the source of
 *   truth the user sees; this file is a best-effort server queue.
 * - True 24x7 background work needs a real cron trigger + a real
 *   store; /api/cron is the trigger stub (see that route). Until SANNI
 *   enables the free Hobby cron in the Vercel dashboard AND a durable
 *   store exists, backend jobs run when the app is open or when the
 *   cron fires — never silently in the background on their own.
 *
 * No secrets here. Job inputs are user text only.
 */

import { promises as fs } from "fs";
import path from "path";
import type { WorkerJob, WorkerType } from "./workers";

export interface BackendJob extends WorkerJob {
  /** "worker" = run through the worker system; "schedule" = from a device schedule. */
  kind: "worker" | "schedule";
  /** ISO time to run at (null = run ASAP when the trigger fires). */
  runAt: string | null;
  /** Schedule id this job came from, if any. */
  scheduleId?: string;
}

const JOBS_FILE =
  process.env.ZAARA_JOBS_FILE ?? path.join(process.cwd(), ".zaara-jobs.json");

/** In-memory cache so rapid successive calls in one instance agree. */
let cache: BackendJob[] | null = null;

async function loadFile(): Promise<BackendJob[]> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(JOBS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as BackendJob[];
    cache = Array.isArray(parsed) ? parsed : [];
  } catch {
    cache = [];
  }
  return cache;
}

async function saveFile(jobs: BackendJob[]): Promise<void> {
  cache = jobs;
  try {
    await fs.writeFile(JOBS_FILE, JSON.stringify(jobs, null, 2), "utf-8");
  } catch {
    // Disk write failed (read-only fs) — the in-memory cache still
    // serves this instance; the job is lost on redeploy. Honest, and
    // the device copy in localStorage is unaffected.
  }
}

export async function listBackendJobs(): Promise<BackendJob[]> {
  const jobs = await loadFile();
  return [...jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getBackendJob(id: string): Promise<BackendJob | undefined> {
  const jobs = await loadFile();
  return jobs.find((j) => j.id === id);
}

export async function addBackendJob(job: BackendJob): Promise<BackendJob> {
  const jobs = await loadFile();
  jobs.push(job);
  await saveFile(jobs);
  return job;
}

export async function updateBackendJob(id: string, patch: Partial<BackendJob>): Promise<BackendJob | null> {
  const jobs = await loadFile();
  const job = jobs.find((j) => j.id === id);
  if (!job) return null;
  Object.assign(job, patch);
  await saveFile(jobs);
  return job;
}

/** Jobs that are queued and whose runAt has passed (or is null). */
export async function dueBackendJobs(now = new Date()): Promise<BackendJob[]> {
  const jobs = await loadFile();
  const nowIso = now.toISOString();
  return jobs.filter((j) => j.status === "queued" && (!j.runAt || j.runAt <= nowIso));
}

export function newBackendJob(type: WorkerType, title: string, input: string, opts?: { kind?: "worker" | "schedule"; runAt?: string | null; scheduleId?: string }): BackendJob {
  return {
    id: `bjob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    kind: opts?.kind ?? "worker",
    type,
    title: title.slice(0, 120) || type,
    status: "queued",
    progress: 0,
    input: input.slice(0, 1000),
    runAt: opts?.runAt ?? null,
    ...(opts?.scheduleId ? { scheduleId: opts.scheduleId } : {}),
    createdAt: new Date().toISOString(),
  };
}
