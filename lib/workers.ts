/**
 * Zaara multi-worker system — Workers build (2026-12-10).
 *
 * SANNI's ask (voice call): Zaara should spawn workers on demand like
 * Muse does — split a big job into parallel sub-tasks and run them
 * herself, with NO artificial limit on how many workers/jobs can exist.
 *
 * "Unlimited" — plain words: there is NO total limit on workers or jobs
 * over time. The ONLY guard is a concurrency guard: at any one instant
 * at most MAX_RUNNING_WORKERS (5) run side by side on the free Vercel
 * tier; the rest wait in a queue and start as slots free up. Like a
 * shop with 5 counters but unlimited customers in line — nobody is
 * turned away, they just wait their turn. This guard exists purely so
 * the free server does not crash and the free Groq quota does not burn
 * in one burst. It is NOT a product limit SANNI set, and it never
 * rejects a job.
 *
 * Safety boundaries — ALWAYS ON, even for workers (see lib/autonomous.ts):
 * no money spend, no account delete, no password/OTP/bank, no trading,
 * no voice cloning, no real phone calls, no fake citations/prices/views,
 * and NO sending/emailing/posting without the user's explicit yes for
 * that action. A posting worker returns a DRAFT + NOT_CONNECTED guidance
 * unless the account is connected AND autonomous posting was enabled —
 * it never fakes "posted".
 *
 * Persistence — local-first, V1 rule:
 * - Server registry: in-memory Map for this server session (Vercel
 *   serverless has no shared disk; see lib/server-jobs.ts for the
 *   file-backed backend-jobs store, which is also per-instance).
 * - Device copy: the client keeps its job list in localStorage
 *   (WORKER_JOBS_STORAGE_KEY) so past jobs and their last-known status
 *   survive reloads. Memory facts a worker produces are saved with the
 *   existing local memory (lib/db/memory saveFact) on the device.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 */

import { CHAT_CONFIG, GEMINI_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "./config";
import { canAutonomousAction } from "./autonomous";
import { buildChannelSummary, buildContentPack, formatContentPack } from "./content";
import { detectAnalyticsIntent, detectContentIntent } from "./content";
import { detectChatLanguage } from "./orchestrator";
import type { ModelCallResult, ModelMessage, ToolDefinition } from "./orchestrator";
import type { Locale } from "@/lib/types";
import { instagramStatus, youtubeStatus } from "./publish";
import { ensureCitations, needsDeepResearch, runDeepResearch } from "./research";
import { searchWithRealSources } from "./search";
import { buildMorningDigest } from "./ultron";
import type { DomainId } from "./domain-router";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type WorkerType = "research" | "content" | "monitor" | "posting" | "digest" | "analytics" | "superbrain" | "self-research" | "science-lab";

export type JobStatus = "queued" | "running" | "done" | "failed" | "cancelled";

export interface WorkerJob {
  id: string;
  type: WorkerType;
  /** Short human title, e.g. "Research: monsoon". */
  title: string;
  status: JobStatus;
  /** 0–100. */
  progress: number;
  /** The job's input — free text the worker was given. */
  input: string;
  /** Final result text (reply-ready), when done. */
  result?: string;
  /** Real cited sources, research/monitor jobs only — never invented. */
  sources?: { title: string; url: string }[];
  /** Honest failure reason, when failed. */
  error?: string;
  /** Super-Brain only: current real phase (planning/searching/…). */
  phase?: string;
  /** Super-Brain only: the honest plan steps, English chrome. */
  steps?: string[];
  /** Super-Brain only: short spoken-style summary of the result. */
  summary?: string;
  /** Super-Brain only: facts to write back to shared memory. */
  facts?: { key: string; value: string }[];
  /** Cooperative cancel flag — a running Super-Brain checks it
   *  between phases and stops, clearing any partial result. */
  cancelRequested?: boolean;
  /** Super-Brain only: a newly learned skill to save on the device. */
  learnedSkill?: {
    name: string;
    description: string;
    steps: string[];
    codeSnippet?: string;
    keywords: string[];
    /** Skill Vault domain tag (Co-Pilot Engine 5). */
    domain?: DomainId;
  };
  /** Super-Brain only: id of a saved skill the swarm reused. */
  reusedSkillId?: string;
  /** Scientific research only: finding to save in on-device research memory. */
  researchMemory?: {
    question: string;
    summary: string;
    papers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
  };
  /**
   * Self-Research only: one topic's daily update outcome. The
   * client records it on the device (topic stamps + dedupe memory
   * + research memory) — the server never writes device storage.
   * ok:false means every source failed; nothing is marked checked.
   */
  researchUpdate?: {
    ok: boolean;
    topicId: string;
    topicName: string;
    newPapers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
    summary: string;
    answered: string[];
    failed: string[];
    checkedAt: number;
  };
  /**
   * Science Lab only: one lab round's Discovery Report outcome.
   * The client records it on the device (topic stamps + dedupe +
   * saved report + research memory) — server never writes device
   * storage. ok:false = every source failed; nothing recorded.
   */
  labReport?: {
    ok: boolean;
    topicId: string;
    topicName: string;
    newPapers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
    report: string;
    answered: string[];
    failed: string[];
    checkedAt: number;
  };
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

/** Small summary shape the chat API returns to the client. */
export interface JobSummary {
  id: string;
  type: WorkerType;
  title: string;
  status: JobStatus;
  progress: number;
}

/**
 * Concurrency guard — see the header. 5 run at once on the free tier;
 * the rest queue. This is a crash/quota guard, NOT a limit on how many
 * workers Zaara may create in total.
 */
export const MAX_RUNNING_WORKERS = 5;

export function jobSummary(job: WorkerJob): JobSummary {
  return { id: job.id, type: job.type, title: job.title, status: job.status, progress: job.progress };
}

function newJobId(): string {
  return `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/* ------------------------------------------------------------------ */
/* Server registry — in-memory, this server session only               */
/* ------------------------------------------------------------------ */

const registry = new Map<string, WorkerJob>();
/** FIFO queue of job ids waiting for a free slot. */
const queue: string[] = [];
let runningCount = 0;

export function createJob(type: WorkerType, title: string, input: string): WorkerJob {
  const job: WorkerJob = {
    id: newJobId(),
    type,
    title: title.slice(0, 120) || type,
    status: "queued",
    progress: 0,
    // Self-research input is JSON carrying the dedupe memory
    // (seen paper titles) — it needs more room than a chat ask.
    input: input.slice(0, type === "self-research" || type === "science-lab" ? 6000 : 1000),
    createdAt: new Date().toISOString(),
  };
  registry.set(job.id, job);
  queue.push(job.id);
  return job;
}

export function getJob(id: string): WorkerJob | undefined {
  return registry.get(id);
}

export function listJobs(): WorkerJob[] {
  return [...registry.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Cancel a job. Queued: removed at once. Running Super-Brain:
 * cooperative cancel — the flag is set and the pipeline stops at
 * the next phase boundary, clearing any partial result (true
 * deletion: a cancelled task leaves nothing behind). Other running
 * jobs finish; they are never killed mid-call.
 */
export function cancelJob(id: string): boolean {
  const job = registry.get(id);
  if (!job) return false;
  if (job.status === "running" && job.type === "superbrain") {
    job.cancelRequested = true;
    return true;
  }
  if (job.status === "queued") {
    job.status = "cancelled";
    job.finishedAt = new Date().toISOString();
    const at = queue.indexOf(id);
    if (at >= 0) queue.splice(at, 1);
    return true;
  }
  return false;
}

function setJob(job: WorkerJob, patch: Partial<WorkerJob>): void {
  Object.assign(job, patch);
}

/* ------------------------------------------------------------------ */
/* Worker context — what a worker may use                              */
/* ------------------------------------------------------------------ */

export interface WorkerContext {
  locale: Locale;
  /** Autonomous mode on SANNI's device (default OFF). */
  autonomousOn?: boolean;
  /** Autonomous posting enabled for YouTube / Instagram (default false — SANNI enables it once). */
  autonomousPostingEnabled?: boolean;
  /** Memories from the device, so results can be written back as facts. */
  memories?: { key: string; value: string }[];
  /** Previous monitor summary, to compare "what changed". */
  prevSummary?: string;
  /** Provider call for research (Groq → OpenRouter). Without it, the research worker fails honestly. */
  callModel?: (messages: ModelMessage[], tools: ToolDefinition[]) => Promise<ModelCallResult>;
  /**
   * Facts the worker produced — the caller (chat route / client) saves
   * them to the device memory. The server itself never writes to the
   * user's device storage; it hands the facts back.
   */
  onFact?: (key: string, value: string) => void;
  /** Super-Brain context: who is asking (kids guard) + first name. */
  audienceMode?: string;
  userName?: string;
  /** Super-Brain: skills Zaara already learned on this device. */
  learnedSkills?: {
    id: string;
    name: string;
    description: string;
    steps: string[];
    keywords: string[];
    domain?: DomainId;
  }[];
  /** Research System: past findings recalled on this device (RAG-lite). */
  researchMemories?: {
    question: string;
    summary: string;
    papers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
  }[];
}

/* ------------------------------------------------------------------ */
/* Model call — Gemini main, Groq Free backup, OpenRouter free next  */
/* ------------------------------------------------------------------ */

/**
 * Build a low-temperature (0.3, careful/factual) provider call for
 * research workers. Returns null when no provider key exists — the
 * research worker then fails honestly instead of inventing an answer.
 * Same OpenAI-compatible shape as the chat route's provider calls.
 */
export function buildResearchCallModel(temperature = 0.3): ((messages: ModelMessage[], tools: ToolDefinition[]) => Promise<ModelCallResult>) | null {
  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  // FIX (live failure 2026-12-12): Gemini was NOT a swarm provider,
  // so on a Gemini-only deployment a hard task detected as swarm
  // work fell through to the heavy inline chat path and died with a
  // connection error instead of ack + background swarm. Gemini now
  // powers the Super-Brain too — same key SANNI already set.
  if (!groqKey && !openRouterKey && !geminiKey) return null;
  const callOnce = async (
    apiUrl: string,
    apiKey: string,
    model: string,
    extraHeaders: Record<string, string>,
    messages: ModelMessage[],
    tools: ToolDefinition[],
  ): Promise<ModelCallResult> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CHAT_CONFIG.timeoutMs);
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...extraHeaders,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: 3500,
          ...(tools.length ? { tools, tool_choice: "auto" } : {}),
        }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false, retryable: res.status === 429 || res.status >= 500, detail: `worker-model:${res.status}` };
      const data = (await res.json()) as {
        choices?: { message?: { content?: string; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[];
      };
      const msg = data.choices?.[0]?.message;
      const toolCalls = (msg?.tool_calls ?? []).map((c) => {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(c.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          args = {};
        }
        return { id: c.id, name: c.function.name, args };
      });
      return { ok: true, content: msg?.content ?? "", toolCalls };
    } catch {
      return { ok: false, retryable: true, detail: "worker-model:network" };
    } finally {
      clearTimeout(timeout);
    }
  };
  const callGemini = async (messages: ModelMessage[]): Promise<ModelCallResult> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GEMINI_CONFIG.timeoutMs);
    try {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: typeof m.content === "string" ? m.content : JSON.stringify(m.content) }],
        }));
      const res = await fetch(`${GEMINI_CONFIG.apiUrl}/${GEMINI_CONFIG.model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey as string },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents: contents.length ? contents : [{ role: "user", parts: [{ text: "Namaste" }] }],
          generationConfig: { temperature, maxOutputTokens: 3500 },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        return { ok: false, retryable: res.status === 429 || res.status >= 500, detail: `worker-model:gemini:${res.status}` };
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const content = (data.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("").trim();
      if (!content) return { ok: false, retryable: true, detail: "worker-model:gemini:empty" };
      return { ok: true, content, toolCalls: [] };
    } catch {
      return { ok: false, retryable: true, detail: "worker-model:gemini:network" };
    } finally {
      clearTimeout(timeout);
    }
  };
  return async (messages, tools) => {
    // Phase 6 engine order: Gemini main -> Groq Free -> OpenRouter free.
    // Gemini has no tool shape here, so tool rounds start at Groq;
    // plain rounds try Gemini first and fall through on quota/failure.
    if (geminiKey && tools.length === 0) {
      const r = await callGemini(messages);
      if (r.ok) return r;
    }
    if (groqKey) {
      const r = await callOnce(CHAT_CONFIG.apiUrl, groqKey, CHAT_CONFIG.model, {}, messages, tools);
      if (r.ok) return r;
    }
    if (openRouterKey) {
      const r = await callOnce(
        OPENROUTER_CONFIG.apiUrl,
        openRouterKey,
        OPENROUTER_CONFIG.model,
        { "HTTP-Referer": SITE_URL, "X-Title": "Zaara" },
        messages,
        tools,
      );
      if (r.ok) return r;
    }
    if (geminiKey) return callGemini(messages);
    return { ok: false, retryable: true, detail: "worker-model:no-provider" };
  };
}

/* ------------------------------------------------------------------ */
/* Job execution — one handler per worker type                         */
/* ------------------------------------------------------------------ */

const WORKER_LABELS: Record<WorkerType, string> = {
  superbrain: "Deep think",
  "self-research": "Research update",
  "science-lab": "Science Lab",
  research: "Research",
  content: "Content",
  monitor: "Monitor",
  posting: "Posting",
  digest: "Digest",
  analytics: "Analytics",
};

export function workerTitle(type: WorkerType, input: string): string {
  const short = input.trim().replace(/\s+/g, " ").slice(0, 60) || type;
  return `${WORKER_LABELS[type]}: ${short}`;
}

/** Word-overlap ratio, 0–1 — used by the monitor to say "kuch naya nahi". */
function overlapRatio(a: string, b: string): number {
  const words = (s: string) =>
    new Set(s.toLowerCase().replace(/[^a-z\u0900-\u097F0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 3));
  const setA = words(a);
  const setB = words(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const w of setA) if (setB.has(w)) shared++;
  return shared / Math.max(setA.size, setB.size);
}

async function executeWorkerJob(job: WorkerJob, ctx: WorkerContext): Promise<void> {
  const hi = ctx.locale === "hi";
  setJob(job, { status: "running", progress: 10, startedAt: new Date().toISOString() });
  try {
    if (job.type === "superbrain") {
      // Dual-Brain: the Async Super-Brain pipeline (Planner + Deep
      // Search + Code Execution + Shared Memory). Imported lazily
      // so this module stays light for the other worker types.
      const { runSuperBrain } = await import("./super-brain-run");
      await runSuperBrain(job, ctx, setJob);
      return;
    }

    if (job.type === "self-research") {
      // Self-Research daily update (2026-12-12): newest real papers
      // for one saved topic, deduped against what the device has
      // already seen. No model call — citations come only from the
      // APIs (PubMed / arXiv / Semantic Scholar). Input is JSON
      // from the device ({topicId,name,query,domain,seenPaperKeys});
      // a plain topic name still works as a one-off check.
      setJob(job, { progress: 30 });
      const { runTopicUpdate, queryForTopicName, domainForTopicName } =
        await import("./self-research");
      let topic: {
        id: string;
        name: string;
        query: string;
        domain: DomainId;
        seenPaperKeys: string[];
      };
      try {
        const parsed = JSON.parse(job.input) as Partial<typeof topic>;
        topic = {
          id: String(parsed.id ?? "topic_adhoc"),
          name: String(parsed.name ?? job.input).slice(0, 80),
          query: String(parsed.query ?? queryForTopicName(String(parsed.name ?? job.input))).slice(0, 120),
          domain: (parsed.domain ?? domainForTopicName(String(parsed.name ?? job.input))) as DomainId,
          seenPaperKeys: Array.isArray(parsed.seenPaperKeys)
            ? parsed.seenPaperKeys.map(String).slice(0, 200)
            : [],
        };
      } catch {
        topic = {
          id: "topic_adhoc",
          name: job.input.slice(0, 80),
          query: queryForTopicName(job.input),
          domain: domainForTopicName(job.input),
          seenPaperKeys: [],
        };
      }
      const update = await runTopicUpdate(topic, { locale: hi ? "hi" : "en" });
      setJob(job, {
        status: "done",
        progress: 100,
        result: update.summary,
        sources: update.newPapers.map((p) => ({ title: p.title, url: p.url })),
        researchUpdate: update,
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    if (job.type === "science-lab") {
      // Autonomous Science Lab round (Phase 3): one due queue topic
      // against real sources only, deduped, Discovery Report with
      // the top finding in the 4-part decision format. No model
      // call — citations come only from PubMed/arXiv/Semantic
      // Scholar. Input JSON from device ({id,name,query,domain,
      // seenPaperKeys}); plain topic name works as one-off.
      setJob(job, { progress: 30 });
      const { runLabRound } = await import("./science-lab");
      const { queryForTopicName, domainForTopicName } = await import("./self-research");
      let topic: { id: string; name: string; query: string; domain: DomainId; seenPaperKeys: string[] };
      try {
        const parsed = JSON.parse(job.input) as Partial<typeof topic>;
        const name = String(parsed.name ?? job.input).slice(0, 80);
        topic = {
          id: String(parsed.id ?? "lab_adhoc"),
          name,
          query: String(parsed.query ?? queryForTopicName(name)).slice(0, 120),
          domain: (parsed.domain ?? domainForTopicName(name)) as DomainId,
          seenPaperKeys: Array.isArray(parsed.seenPaperKeys) ? parsed.seenPaperKeys.map(String).slice(0, 200) : [],
        };
      } catch {
        topic = { id: "lab_adhoc", name: job.input.slice(0, 80), query: queryForTopicName(job.input), domain: domainForTopicName(job.input), seenPaperKeys: [] };
      }
      const round = await runLabRound(topic, { locale: hi ? "hi" : "en" });
      setJob(job, {
        status: "done",
        progress: 100,
        result: round.report,
        sources: round.newPapers.map((p) => ({ title: p.title, url: p.url })),
        labReport: round,
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    if (job.type === "research") {
      if (!ctx.callModel) {
        throw new Error(
          hi
            ? "Research worker ko model key nahi mili (Groq/OpenRouter key server par nahi hai) — isliye research nahi ho payi, koi jawab man se nahi banaya."
            : "The research worker found no model key (no Groq/OpenRouter key on the server), so the research could not run — no answer was invented.",
        );
      }
      setJob(job, { progress: 30 });
      const research = await runDeepResearch({
        question: job.input,
        detected: detectChatLanguage(job.input),
        callModel: ctx.callModel,
      });
      if (!research.ok || !research.reply) {
        throw new Error(research.detail ?? "research:failed");
      }
      setJob(job, {
        status: "done",
        progress: 100,
        result: ensureCitations(research.reply, research.sources),
        sources: research.sources.map((s) => ({ title: s.title, url: s.url })),
        finishedAt: new Date().toISOString(),
      });
      ctx.onFact?.(`worker research: ${job.input.slice(0, 60)}`, research.reply.slice(0, 300));
      return;
    }

    if (job.type === "content") {
      const pack = buildContentPack();
      setJob(job, {
        status: "done",
        progress: 100,
        result: formatContentPack(pack, ctx.locale),
        finishedAt: new Date().toISOString(),
      });
      return;
    }

    if (job.type === "analytics") {
      const summary = buildChannelSummary({ locale: ctx.locale, memories: ctx.memories ?? [] });
      setJob(job, { status: "done", progress: 100, result: summary, finishedAt: new Date().toISOString() });
      return;
    }

    if (job.type === "digest") {
      const digest = buildMorningDigest({
        locale: ctx.locale,
        memories: ctx.memories ?? [],
      });
      setJob(job, { status: "done", progress: 100, result: digest, finishedAt: new Date().toISOString() });
      return;
    }

    if (job.type === "monitor") {
      setJob(job, { progress: 40 });
      const found = await searchWithRealSources(job.input);
      const text = found.text?.trim() ?? "";
      const sources = found.sources.map((s) => ({ title: s.title, url: s.url }));
      let result: string;
      if (!text && sources.length === 0) {
        result = hi
          ? `Monitor: "${job.input}" par abhi koi bharosemand jaankari nahi mili — main andaze se kuch nahi bata rahi. Agli baar phir check karungi.`
          : `Monitor: no reliable information found for "${job.input}" right now — I am not guessing. I will check again next time.`;
      } else if (ctx.prevSummary && overlapRatio(text, ctx.prevSummary) > 0.7) {
        result = hi
          ? `Monitor: "${job.input}" par koi naya badlav nahi dikha — pehle wali jaankari abhi bhi wahi hai.`
          : `Monitor: no new change found for "${job.input}" — the earlier information still stands.`;
      } else {
        result =
          (hi ? `Monitor — "${job.input}" par taaza jaankari:\n` : `Monitor — fresh information on "${job.input}":\n`) +
          text.slice(0, 1200);
        if (sources.length) {
          result += `\n\nSources:\n${sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join("\n")}`;
        }
      }
      setJob(job, {
        status: "done",
        progress: 100,
        result,
        sources,
        finishedAt: new Date().toISOString(),
      });
      ctx.onFact?.(`worker monitor: ${job.input.slice(0, 60)}`, result.slice(0, 300));
      return;
    }

    if (job.type === "posting") {
      // Posting worker: DRAFT first, gate second. It never claims
      // "posted" without a connected account + autonomous posting ON.
      // (No video file reaches a worker yet, so even a connected
      // account gets an honest "no-video-file" until a file is given.)
      const platform: "youtube" | "instagram" = /instagram|insta|reel/i.test(job.input) ? "instagram" : "youtube";
      const status = platform === "youtube" ? youtubeStatus() : instagramStatus();
      const gate = canAutonomousAction(platform === "youtube" ? "youtube-upload" : "instagram-post", {
        autonomousOn: ctx.autonomousOn === true,
        connected: status.connected,
        autonomousPostingEnabled: ctx.autonomousPostingEnabled === true,
        todaysCount: 0,
      });
      const pack = buildContentPack();
      const first =
        pack.items.find((i) => (platform === "youtube" ? i.kind === "short" : i.kind === "reel")) ?? pack.items[0];
      const draft =
        (hi ? `📝 Draft taiyaar hai — ${platform === "youtube" ? "YouTube Short" : "Instagram Reel"}: "${first.title}"\nScript: ${first.script}\nHashtags: ${first.hashtags.join(" ")}` : `📝 Draft ready — ${platform === "youtube" ? "YouTube Short" : "Instagram Reel"}: "${first.title}"\nScript: ${first.script}\nHashtags: ${first.hashtags.join(" ")}`);
      const result = gate.allowed
        ? `${draft}\n\n${hi ? "Video file abhi worker tak nahi aayi — file do, phir upload kar dungi." : "No video file reached the worker yet — give me the file and I'll upload it."}`
        : `${draft}\n\n${hi ? `Post nahi hua — ${gate.reason}` : `Not posted — ${gate.reason}`}${status.connectStep ? `\n${status.connectStep}` : ""}`;
      setJob(job, { status: "done", progress: 100, result, finishedAt: new Date().toISOString() });
      return;
    }

    throw new Error(`unknown worker type: ${job.type}`);
  } catch (err) {
    setJob(job, {
      status: "failed",
      progress: 100,
      error: err instanceof Error ? err.message : "worker failed",
      finishedAt: new Date().toISOString(),
    });
  }
}

/**
 * Run queued jobs with the concurrency guard: at most
 * MAX_RUNNING_WORKERS at once; the rest stay queued and start as
 * slots free up. Jobs are never rejected for the guard — they wait.
 */
export async function pumpQueue(ctx: WorkerContext): Promise<void> {
  while (runningCount < MAX_RUNNING_WORKERS && queue.length > 0) {
    const id = queue.shift();
    if (!id) break;
    const job = registry.get(id);
    if (!job || job.status !== "queued") continue;
    runningCount++;
    void executeWorkerJob(job, ctx).finally(() => {
      runningCount--;
      void pumpQueue(ctx);
    });
  }
}

/**
 * Run a set of jobs in parallel (fan-out). Unlimited total jobs —
 * the guard only limits how many run at the same instant. Resolves
 * when every job finishes (done/failed/cancelled).
 */
export async function runJobsParallel(jobs: WorkerJob[], ctx: WorkerContext): Promise<WorkerJob[]> {
  for (const job of jobs) {
    if (!queue.includes(job.id) && job.status === "queued") queue.push(job.id);
  }
  await pumpQueue(ctx);
  // Wait until all of these jobs leave queued/running.
  for (;;) {
    const pending = jobs.some((j) => {
      const cur = registry.get(j.id);
      return cur && (cur.status === "queued" || cur.status === "running");
    });
    if (!pending) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  return jobs.map((j) => registry.get(j.id) ?? j);
}

/* ------------------------------------------------------------------ */
/* Fan-out — split one chat request into parallel worker jobs          */
/* ------------------------------------------------------------------ */

export interface FanOutSpec {
  type: WorkerType;
  input: string;
}

const MONITOR_WORDS = [
  "nazar rakho", "nazar rakhna", "monitor karo", "monitor karna", "khabar rakhna",
  "dekhte rehna", "track karo", "track karna", "watch karo", "updates dena",
];

/** True when the user explicitly asks to split the work ("3 hisso me baanto", "parallel me karo", "alag alag workers"). */
export function detectSplitCommand(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  return (
    lower.includes("hisso me") ||
    lower.includes("hissso me") ||
    lower.includes("hisson me") ||
    lower.includes("alag alag") ||
    lower.includes("parallel") ||
    lower.includes("ek saath") ||
    lower.includes("workers se") ||
    lower.includes("worker se") ||
    lower.includes("baant kar") ||
    lower.includes("bant kar") ||
    lower.includes("divide kar") ||
    lower.includes("split kar")
  );
}

export function detectMonitorIntent(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  return MONITOR_WORDS.some((w) => lower.includes(w));
}

/**
 * Detect the distinct worker-able intents in one message. Returns one
 * spec per intent. A fan-out needs 2+ specs; a single spec just takes
 * the normal single-intent branch in the chat route.
 */
export function detectFanOut(text: string): FanOutSpec[] {
  const specs: FanOutSpec[] = [];
  if (needsDeepResearch(text)) specs.push({ type: "research", input: text });
  if (detectContentIntent(text)) specs.push({ type: "content", input: text });
  if (detectAnalyticsIntent(text)) specs.push({ type: "analytics", input: text });
  if (detectMonitorIntent(text)) specs.push({ type: "monitor", input: text });
  if (/subah ki briefing|morning digest|good morning/i.test(text)) specs.push({ type: "digest", input: text });
  return specs;
}

/** Combine finished jobs into one chat reply, each part labelled. */
export function combineJobResults(jobs: WorkerJob[], locale: Locale): string {
  const hi = locale === "hi";
  const parts: string[] = [];
  parts.push(hi ? `✅ ${jobs.length} workers ne kaam poora kiya:` : `✅ ${jobs.length} workers finished the job:`);
  jobs.forEach((job, i) => {
    parts.push("");
    parts.push(`${i + 1}. ${workerTitle(job.type, job.input)} — ${job.status === "done" ? (hi ? "ho gaya" : "done") : job.status === "failed" ? `${hi ? "nahi ho paya" : "failed"}: ${job.error ?? ""}` : job.status}`);
    if (job.status === "done" && job.result) parts.push(job.result);
  });
  return parts.join("\n");
}

/* ------------------------------------------------------------------ */
/* Device persistence — jobs + schedules (localStorage, V1 rule)       */
/* ------------------------------------------------------------------ */

export const WORKER_JOBS_STORAGE_KEY = "zaara.worker-jobs.v1";
export const SCHEDULES_STORAGE_KEY = "zaara.schedules.v1";
const MAX_STORED_JOBS = 50;

function readStorage(key: string): string | null {
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      return localStorage.getItem(key);
    }
  } catch {
    return null;
  }
  return null;
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
  } catch {
    // Storage full/blocked — the list just does not persist.
  }
}

export function loadStoredJobs(): WorkerJob[] {
  try {
    const raw = readStorage(WORKER_JOBS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkerJob[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_STORED_JOBS) : [];
  } catch {
    return [];
  }
}

/** Merge server job states into the device list (server wins on status). */
export function saveStoredJobs(jobs: WorkerJob[]): void {
  const byId = new Map<string, WorkerJob>();
  for (const j of loadStoredJobs()) byId.set(j.id, j);
  for (const j of jobs) byId.set(j.id, j);
  const merged = [...byId.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_STORED_JOBS);
  writeStorage(WORKER_JOBS_STORAGE_KEY, JSON.stringify(merged));
}

/**
 * True-deletion helpers for the device job copy (SANNI rule
 * 2026-12-12: "Delete karne ke baad yaad na rahe system se").
 * Unlike saveStoredJobs (which merges), these REMOVE: jobs whose
 * input/result/title contains the needle are deleted outright, and
 * an empty list removes the storage key itself — no shell remains.
 */
export function removeStoredJobsContaining(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = loadStoredJobs();
  const after = before.filter(
    (j) =>
      !`${j.title} ${j.input} ${j.result ?? ""} ${j.summary ?? ""}`
        .toLowerCase()
        .includes(clean),
  );
  if (after.length !== before.length) {
    if (after.length === 0) {
      try {
        if (typeof window !== "undefined") localStorage.removeItem(WORKER_JOBS_STORAGE_KEY);
      } catch { /* best-effort */ }
    } else {
      writeStorage(WORKER_JOBS_STORAGE_KEY, JSON.stringify(after));
    }
  }
  return before.length - after.length;
}

/** Remove every stored job copy and the key itself (clear all). */
export function clearStoredJobs(): void {
  try {
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      localStorage.removeItem(WORKER_JOBS_STORAGE_KEY);
    }
  } catch { /* best-effort */ }
}

/* ------------------------------------------------------------------ */
/* Schedules — "roz subah 8 baje mujhe X ki khabar do"                */
/* ------------------------------------------------------------------ */

export type ScheduleAction = "research" | "monitor" | "digest" | "content";

export interface Schedule {
  id: string;
  /** What to check / report, e.g. "Sensex ki khabar". */
  topic: string;
  action: ScheduleAction;
  /** "HH:MM" 24-hour, device local time. */
  time: string;
  /** Daily in V1 — weekly/monthly later. */
  frequency: "daily";
  createdAt: string;
  /** ISO date (YYYY-MM-DD) it last ran — one run per day max. */
  lastRunDate?: string;
}

/**
 * Parse a schedule command. Matches "roz subah 8 baje mujhe X ki
 * khabar do", "har roz shaam 7 baje X batao", "daily 9 am ...".
 * Returns null when it is not a schedule command.
 */
export function parseScheduleCommand(text: string): Omit<Schedule, "id" | "createdAt"> | null {
  const lower = (text ?? "").toLowerCase();
  const hasDaily = /roz|daily|har din|every day|pratidin/.test(lower);
  if (!hasDaily) return null;
  // Time: "8 baje", "8:30 baje", "9 am", "7 pm", "subah 8", "shaam 7".
  const timeMatch =
    lower.match(/(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm)/) ??
    lower.match(/(subah|shaam|dopahar|raat)\s+(\d{1,2})/);
  if (!timeMatch) return null;
  let hour: number;
  let minute = 0;
  let meridiem: string | null = null;
  if (timeMatch[3] === "baje" || timeMatch[3] === "am" || timeMatch[3] === "pm") {
    hour = Number(timeMatch[1]);
    minute = timeMatch[2] ? Number(timeMatch[2]) : 0;
    meridiem = timeMatch[3];
  } else {
    const part = timeMatch[1];
    hour = Number(timeMatch[2]);
    meridiem = part === "subah" || part === "dopahar" ? "am" : "pm";
    if (part === "dopahar" && hour < 12) hour += 12;
  }
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  // Topic: strip the schedule words, keep the rest.
  let topic = text
    .replace(/roz|daily|har din|every day|pratidin/gi, "")
    .replace(/(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm)/gi, "")
    .replace(/(subah|shaam|dopahar|raat)\s+(\d{1,2})/gi, "")
    .replace(/mujhe|batao|bata do|de do|khabar do|khabar|bhej do|yaad dila|reminder/gi, "")
    .replace(/[.,!?]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!topic) topic = lower.includes("rashifal") ? "Aaj ka Rashifal" : "Subah ki khabar";
  const action: ScheduleAction = /research|khoj|jaankari/i.test(topic)
    ? "research"
    : /rashifal|digest|briefing|subah/i.test(topic)
      ? "digest"
      : /content|pack|shorts|reel/i.test(topic)
        ? "content"
        : "monitor";
  return { topic: topic.slice(0, 200), action, time, frequency: "daily" };
}

export function loadSchedules(): Schedule[] {
  try {
    const raw = readStorage(SCHEDULES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Schedule[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSchedules(list: Schedule[]): void {
  writeStorage(SCHEDULES_STORAGE_KEY, JSON.stringify(list));
}

export function addSchedule(s: Omit<Schedule, "id" | "createdAt">): Schedule {
  const item: Schedule = { ...s, id: `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString() };
  saveSchedules([...loadSchedules(), item]);
  return item;
}

export function deleteSchedule(id: string): void {
  saveSchedules(loadSchedules().filter((s) => s.id !== id));
}

export function markScheduleRun(id: string, dateStr: string): void {
  saveSchedules(loadSchedules().map((s) => (s.id === id ? { ...s, lastRunDate: dateStr } : s)));
}

/** Schedules whose time has passed today and that have not run today. */
export function dueSchedules(now = new Date()): Schedule[] {
  const today = now.toISOString().slice(0, 10);
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return loadSchedules().filter((s) => s.frequency === "daily" && s.time <= hhmm && s.lastRunDate !== today);
}

/**
 * Next occurrence of a daily "HH:MM" time as an ISO string — today
 * when the time is still ahead, otherwise tomorrow. The server cron
 * runs jobs whose runAt has passed, so a schedule saved at 22:00 for
 * 08:00 must point at tomorrow 08:00, never today 08:00 (already gone).
 */
export function nextOccurrenceISO(time: string, from = new Date()): string {
  const [h, m] = time.split(":").map((n) => Number(n));
  const next = new Date(from);
  next.setHours(Number.isFinite(h) ? h : 8, Number.isFinite(m) ? m : 0, 0, 0);
  if (next.getTime() <= from.getTime()) next.setDate(next.getDate() + 1);
  return next.toISOString();
}

/** A schedule action is itself a worker type — same four words. */
export function scheduleActionToWorkerType(action: ScheduleAction): WorkerType {
  return action;
}

/**
 * Mirror a device schedule into the server job queue (POST /api/jobs)
 * so the daily Vercel cron can run it even when the app is closed.
 * Best-effort: returns false when the server is unreachable or
 * rejects it — the device schedule is the source of truth and still
 * runs when the app opens. Never throws. The server marks the job
 * kind "schedule" (see /api/jobs) and the cron re-creates tomorrow's
 * job after each run, so a daily schedule keeps recurring.
 */
export async function mirrorScheduleToServer(schedule: Schedule): Promise<boolean> {
  try {
    if (typeof fetch === "undefined") return false;
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: scheduleActionToWorkerType(schedule.action),
        input: schedule.topic,
        runAt: nextOccurrenceISO(schedule.time),
        scheduleId: schedule.id,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Cancel the server-side jobs for one schedule (best-effort, used
 * when the user deletes a schedule — otherwise the server copy would
 * keep running every day). Returns the number cancelled.
 */
export async function cancelServerScheduleJobs(scheduleId: string): Promise<number> {
  try {
    if (typeof fetch === "undefined") return 0;
    const res = await fetch("/api/jobs");
    if (!res.ok) return 0;
    const data = (await res.json()) as { jobs?: { id: string; status: string; scheduleId?: string }[] };
    const queued = (data.jobs ?? []).filter((j) => j.scheduleId === scheduleId && j.status === "queued");
    let cancelled = 0;
    for (const job of queued) {
      try {
        const del = await fetch(`/api/jobs?id=${encodeURIComponent(job.id)}`, { method: "DELETE" });
        if (del.ok) cancelled++;
      } catch {
        // One failed cancel must not block the rest.
      }
    }
    return cancelled;
  } catch {
    return 0;
  }
}

export function scheduleReply(s: Schedule, locale: Locale): string {
  return locale === "hi"
    ? `⏰ Schedule save kar diya — roz ${s.time} baje: "${s.topic}". Ek imaandaar baat: ye tab chalega jab Zaara khuli hogi (app/site open ho) — free plan par peeche se khud-ba-khud chalne wala server cron abhi nahi hai. Jab bhi tum app khologe us samay ke baad, main turant kar dungi.`
    : `⏰ Schedule saved — every day at ${s.time}: "${s.topic}". One honest note: it runs when Zaara is open (app/site open) — there is no behind-the-scenes server cron on the free plan yet. Whenever you open the app after that time, I'll do it right away.`;
}
