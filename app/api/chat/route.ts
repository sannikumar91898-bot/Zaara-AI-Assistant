import { NextRequest, NextResponse } from "next/server";
import { CHAT_CONFIG, FAL_CONFIG, GEMINI_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "@/lib/config";
import { isDetailedRequest, stripStageDirections, systemPromptFor, personaLocale } from "@/lib/persona";
import { stripRoboticOpeners } from "@/lib/human-like";
import { buildRollingSummary } from "@/lib/rolling-summary";
import { classifyTask, type TaskTier } from "@/lib/task-routing";
import { buildPersonaBlock } from "@/lib/persona-files";
import { detectChatLanguage, languageInstruction, needsOrchestrator, runOrchestrator } from "@/lib/orchestrator";
import { firstSuccess } from "@/lib/stream-race";
import { ensureCitations, needsDeepResearch, runDeepResearch } from "@/lib/research";
import { detectSuperBrainTask, initialPlanSteps, superBrainAck } from "@/lib/super-brain";
import { detectOpenPageIntent, detectSearchToOpenIntent, extractOpenPageUrls, extractStructuredInfo, fetchPage, fetchPages } from "@/lib/browse";
import { searchWithRealSources } from "@/lib/search";
import { detectBrowserAgentIntent, runBrowserAgent } from "@/lib/browser-agent";
import { buildMorningDigest, detectUltronIntent, ensureStockDisclaimer } from "@/lib/ultron";
import { stockInfo } from "@/lib/tools";
import { buildContentPack, buildChannelSummary, detectAnalyticsIntent, detectContentIntent, formatContentPack } from "@/lib/content";
import { checkCodeSafety, codeSystemInstruction, detectCodeIntent, repairCodeTyposInReply, runSafeSnippetWithRepair, staticExplain, templateFor, unsafeCodeReply } from "@/lib/code";
import {
  analyzeTransit,
  detectExoplanetCommand,
  fetchLatestTois,
  formatColabReply,
  formatToiReply,
  formatTransitReply,
  parseLightCurve,
  simulateLightCurve,
} from "@/lib/exoplanet-live";
import { detectNasaCommand, fetchNasa, formatNasaGuideReply, formatNasaReply, type NasaKind } from "@/lib/nasa";
import type { CodeIntent } from "@/lib/code";
import { detectPublishIntent, instagramStatus, youtubeStatus } from "@/lib/publish";
import { detectConnectGuideIntent, formatConnectGuide } from "@/lib/connect-guides";
import { canAutonomousAction } from "@/lib/autonomous";
import type { ModelCallResult, ModelMessage, ToolDefinition } from "@/lib/orchestrator";
import { checkSafetyDetail, selfHarmReply, supportReply } from "@/lib/safety";
import {
  detectEarlyWarning,
  detectEmergency,
  applyDiagnosisGuard,
  buildDoctorVisitCard,
  detectMedicalIntent,
  earlyWarningReply,
  ensureDoctorVisitCard,
  ensureMedicalDisclaimer,
  isPatientQuery,
  shouldShowDoctorVisitCard,
  isPrescriptionRequest,
  kidsMedicalReply,
  medicalClarifyReply,
  medicalDisclaimer,
  medicalEmergencyReply,
  prescriptionRefusalReply,
} from "@/lib/medical";
import {
  detectDomain,
  ensureDomainDisclaimer,
  financialDecisionRefusalReply,
  isFinancialDecisionRequest,
  isLegalVerdictRequest,
  legalVerdictRefusalReply,
} from "@/lib/domain-router";
import { classifyVisualContent, visualExpertInstruction } from "@/lib/visual-knowledge";
import {
  detectAncientWisdomIntent,
  ensureHeritageSafety,
  stripEvidenceLeak,
  heavyDoseRefusalReply,
} from "@/lib/ancient-wisdom";
import { isWeaponDesignRequest, weaponRefusalReply } from "@/lib/simulation";
import { conlangModeInstruction } from "@/lib/conlang";
import { handleGmailChat } from "@/lib/gmail-actions";
import { generateImage, wantsImage } from "@/lib/image-gen";
import { detectFalIntent } from "@/lib/fal-intent";
import { falReasonText, submitFalJob } from "@/lib/fal";
import type { GmailConnection, GmailPendingSend } from "@/lib/gmail";
import { looksLikeHindi } from "@/lib/utils";
import { normalizeAudienceMode, type AudienceMode } from "@/lib/audience";
import {
  buildResearchCallModel,
  combineJobResults,
  createJob,
  detectFanOut,
  detectSplitCommand,
  jobSummary,
  parseScheduleCommand,
  pumpQueue,
  runJobsParallel,
  scheduleReply,
  workerTitle,
} from "@/lib/workers";
import type { Locale } from "@/lib/types";
import hi from "@/locales/hi.json";
import en from "@/locales/en.json";
import bn from "@/locales/bn.json";
import ta from "@/locales/ta.json";
import te from "@/locales/te.json";
import mr from "@/locales/mr.json";
import gu from "@/locales/gu.json";
import pa from "@/locales/pa.json";

/** Offline/busy replies in all 8 UI languages (from the locale files). */
const LOCALE_CHAT = { hi, en, bn, ta, te, mr, gu, pa } as const;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Image generation is slow — allow the full Vercel Hobby window. */
export const maxDuration = 60;

/** Retryable upstream statuses: rate limit / overload / bad gateway. */
const RETRYABLE_STATUS = new Set([429, 500, 502, 503]);
/** Retry waits: 800ms, then 1800ms (max 2 retries). */
const RETRY_DELAYS_MS = [800, 1800];
/**
 * Token limits — FIX (live failure 2026-12-10): the Navier-Stokes reply
 * stopped mid-sentence ("kya viscosity") because 1500 detailed tokens
 * are not enough for a long structured Hindi answer. Short 800→1500,
 * detailed 1500→3500, so long answers finish instead of cutting off.
 * A continuation pass below still catches any reply the provider
 * itself cuts at its own limit.
 */
const MAX_TOKENS_SHORT = 1500;
const MAX_TOKENS_DETAILED = 3500;
const MAX_TOKENS_CONTINUE = 2000;

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  locale?: Locale;
  name?: string;
  /** The name this user gave her in chat — she answers to it. */
  assistantName?: string;
  /** Long-term memories from earlier chats (this device only). */
  memories?: { key?: string; value?: string }[];
  detailed?: boolean;
  /** How Zaara talks — picked in Settings, "Personality & Tone". */
  tone?: "warm" | "playful" | "calm";
  /** Who is using Zaara — kids / student / young / professional / senior. */
  audienceMode?: AudienceMode;
  /** What Zaara can see through the call camera right now, if any. */
  vision?: string;
  /** The user's own Gmail access token (from their device), if connected. */
  gmailToken?: string;
  /** Space-joined Google scopes on that token (calendar/drive/youtube), if connected. */
  gmailScopes?: string;
  /**
   * Force the orchestrator tool loop off for this turn. When omitted,
   * the route decides: tool-worthy questions take the loop, simple chat
   * takes the 1-turn path. There is no way to force it on — the loop
   * only runs when the question actually needs a tool.
   */
  orchestrator?: boolean;
  /** A send draft the user already confirmed ("haan, bhej do"). */
  gmailConfirmedSend?: GmailPendingSend;
  /** Autonomous mode, enabled once by SANNI on his device (default OFF). */
  autonomous?: boolean;
  /** A cut-off reply the user asked to continue ("Aage likho"). */
  continueFrom?: string;
  /**
   * The user's own attached photo (data URL) — sent ONLY when the last
   * user message asks to make an image/video from it. Lets the fal
   * guard below route a missed request to fal.ai; never sent for
   * ordinary chat, and never stored — it is used for this turn only.
   */
  attachedImage?: string;
  /**
   * Ask for a streamed reply (Server-Sent Events) instead of one JSON
   * body. Only the simple 1-turn chat path streams — orchestrator,
   * deep-research, Gmail, code and the other deterministic branches
   * always answer JSON, and the client falls back to JSON for those
   * turns. The client enables this only when it can render tokens
   * as they arrive (lib/chat.ts `onToken`).
   */
  stream?: boolean;
  /**
   * True when the user is in video/voice call mode: replies stay
   * SHORT (1–2 conversational sentences, phone-call style) and
   * detailed answers are forced off for this turn. Text chat never
   * sends this.
   */
  callMode?: boolean;
  /** Skills Zaara learned on this device (self-writing skills). */
  learnedSkills?: { id: string; name: string; description: string; steps: string[]; keywords: string[] }[];
  /** Past research recalled on this device (research memory RAG-lite). */
  researchMemories?: {
    question: string;
    summary: string;
    papers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
  }[];
  /**
   * Self-Research update lines from this device (fresh topic
   * findings) — shown in the Morning Digest only when they exist.
   */
  researchUpdates?: string[];
  /** Zaara-bhasha fun mode ON on this device (meaning always shown). */
  conlangMode?: boolean;
  /** Learned Zaara-bhasha words from this device's dictionary. */
  conlangDictionary?: { word: string; meaning: string }[];
}

function offlineReply(locale: Locale): string {
  return LOCALE_CHAT[locale]?.chat.offlineReply ?? en.chat.offlineReply;
}

/** Calm, honest message when the AI service is busy/overloaded. */
function busyReply(locale: Locale): string {
  return LOCALE_CHAT[locale]?.chat.errorReply ?? en.chat.errorReply;
}

/**
 * Roman (Hinglish) detection: common Hindi words written in Latin letters.
 * Devanagari is covered by looksLikeHindi; this catches "tum kaise ho",
 * "mujhe batao", etc. Kept here (not in lib/utils) so no shared file changes.
 */
const ROMAN_HINDI_WORDS = new Set([
  "tum", "tumhe", "tumhara", "tumhari", "aap", "aapka", "aapki", "main", "mera",
  "meri", "mere", "mujhe", "mujhse", "hamara", "hamari", "kya", "kaise",
  "kaisi", "kaisa", "kab", "kahan", "kyun", "kyu", "kaun", "kis", "kisko",
  "batao", "bataye", "bataiye", "bata", "karo", "karna", "kar", "kiye",
  "hai", "hain", "nahi", "nahin", "matlab", "achha", "accha", "theek",
  "madad", "sawaal", "sawal", "jawab", "samjhao", "samajh", "chahiye",
  "bhai", "yaar", "sunao", "likho", "padhai", "kaam", "aaj",
  "kal", "abhi", "phir", "bhi", "toh", "aur", "lekin", "magar", "bahut",
  "zyada", "thoda", "sab", "kuch", "koi", "naam", "zaroor",
]);

function looksLikeRomanHindi(text: string): boolean {
  const words = text.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const hits = words.filter((w) => ROMAN_HINDI_WORDS.has(w)).length;
  // At least 2 Hindi words, or one Hindi word in a very short message.
  return hits >= 2 || (hits === 1 && words.length <= 4);
}

/** Detect the reply language from the user's own words — script first (Devanagari, Bengali, Tamil, Telugu, Gujarati, Gurmukhi…), then Roman-script word lists. Never forces Hindi on an English message or vice versa. */
function detectLocale(text: string): Locale {
  const detected = detectChatLanguage(text);
  switch (detected.code) {
    case "hi":
    case "hi-roman":
    case "mr":
    case "ne":
      return "hi";
    case "bn":
    case "bn-roman":
      return "bn";
    case "ta":
    case "ta-roman":
      return "ta";
    case "te":
    case "te-roman":
      return "te";
    case "gu":
      return "gu";
    case "pa":
      return "pa";
    default:
      return "en";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Honour the Retry-After header (seconds), capped at 10s, else the planned delay. */
function retryDelayMs(res: Response, attempt: number): number {
  const header = res.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 10_000);
    }
  }
  return RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
}

interface GroqSuccess {
  ok: true;
  reply: string;
  /** True when the provider stopped at its token limit (finish_reason "length") — the reply is cut off, not finished. */
  truncated?: boolean;
}

/**
 * A reply is cut off when it ends mid-sentence: long enough to be a
 * real answer, but no closing punctuation / bracket / code fence.
 * Used with the provider's finish_reason, so a short "Haan!" is
 * never mistaken for a cut-off reply.
 */
function looksCutOff(text: string): boolean {
  const t = (text ?? "").trim();
  if (t.length < 200) return false;
  if (t.endsWith("```")) return false;
  // A reply ending in a URL / Sources list is finished, not cut off —
  // the old check marked SANNI's source-list reply truncated and
  // offered "Continue" on a list of links (2026-12-12).
  if (/https?:\/\/\S+$/.test(t)) return false;
  return !/[.!?…।”"'`)\]}:;]$/.test(t);
}

interface GroqFailure {
  ok: false;
  retryable: boolean;
  /** Upstream status / cause, for the busy-fallback diagnostic. */
  detail?: string;
}

type GroqResult = GroqSuccess | GroqFailure;

/** One Groq call with its own 25s timeout. Retries happen in the caller. */
async function callGroqOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  attempt: number,
  temperature = 0.7,
): Promise<GroqResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHAT_CONFIG.timeoutMs);
  try {
    const res = await fetch(CHAT_CONFIG.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: CHAT_CONFIG.model,
        messages: [{ role: "system", content: system }, ...history],
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Store the delay before the body is consumed, for the retry loop.
      const delay = retryDelayMs(res, attempt);
      const retryable = RETRYABLE_STATUS.has(res.status);
      return { ok: false, retryable, delayMs: delay, detail: `groq:${res.status}` } as GroqFailure & { delayMs: number };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string }; finish_reason?: string }[];
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, retryable: false, detail: "groq:empty" };
    return { ok: true, reply, truncated: data.choices?.[0]?.finish_reason === "length" };
  } catch {
    // Network error / timeout: retryable — the service may just be slow.
    return { ok: false, retryable: true, detail: "groq:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/** One OpenRouter call — same OpenAI-compatible shape as Groq. */
async function callOpenRouterOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  attempt: number,
  temperature = 0.7,
): Promise<GroqResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENROUTER_CONFIG.timeoutMs);
  try {
    const res = await fetch(OPENROUTER_CONFIG.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": SITE_URL,
        "X-Title": "Zaara",
      },
      body: JSON.stringify({
        model: OPENROUTER_CONFIG.model,
        messages: [{ role: "system", content: system }, ...history],
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const delay = retryDelayMs(res, attempt);
      const retryable = RETRYABLE_STATUS.has(res.status);
      return { ok: false, retryable, delayMs: delay, detail: `openrouter:${res.status}` } as GroqFailure & { delayMs: number };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string }; finish_reason?: string }[];
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, retryable: false, detail: "openrouter:empty" };
    return { ok: true, reply, truncated: data.choices?.[0]?.finish_reason === "length" };
  } catch {
    // Network error / timeout: retryable — the service may just be slow.
    return { ok: false, retryable: true, detail: "openrouter:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Gemini safety thresholds (SANNI fix 2026-12-21): without these,
 * Gemini's default (block medium-and-above) silently stopped normal
 * adult romantic / sensitive-health conversation even with a valid
 * API key. BLOCK_ONLY_HIGH lets ordinary adult talk through while
 * the provider's own hard limits (minors, explicit content) still
 * apply — those cannot and must not be bypassed. Kids mode keeps
 * its separate persona/rules in lib/audience.ts.
 */
const GEMINI_SAFETY_SETTINGS = [
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
].map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" }));

/** One Gemini call (generateContent) with its own 25s timeout. */
async function callGeminiOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  temperature = 0.7,
): Promise<GroqResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_CONFIG.timeoutMs);
  try {
    const res = await fetch(
      `${GEMINI_CONFIG.apiUrl}/${GEMINI_CONFIG.model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: history.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: { temperature, maxOutputTokens: maxTokens },
          safetySettings: GEMINI_SAFETY_SETTINGS,
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      return { ok: false, retryable: RETRYABLE_STATUS.has(res.status), detail: `gemini:${res.status}` };
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    };
    const reply = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!reply) return { ok: false, retryable: false, detail: "gemini:empty" };
    return { ok: true, reply, truncated: data.candidates?.[0]?.finishReason === "MAX_TOKENS" };
  } catch {
    return { ok: false, retryable: true, detail: "gemini:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * ---- Streaming (simple 1-turn path only) ----
 * The client asks with body.stream === true and renders tokens as
 * they arrive (lib/chat.ts `onToken`). This is REAL provider
 * streaming — Groq/OpenRouter `stream: true` and Gemini
 * `streamGenerateContent` — never a typing delay over a finished
 * reply. The orchestrator tool loop, deep research, and the
 * deterministic branches (Gmail, code, stocks, digest, …) do NOT
 * stream: they need the whole answer before they can finish, and
 * they keep answering JSON. The client falls back to JSON for those
 * turns automatically.
 */

/** One text delta from a streamed provider chunk. */
interface StreamDelta {
  text: string;
  /** Provider finish reason when this is the last chunk ("length" = cut off). */
  finishReason: string | null;
}

/**
 * Read a provider SSE body and yield text deltas. One `data:` line =
 * one JSON object; "[DONE]" ends the stream. A malformed line is
 * skipped, never fatal — the stream just ends with what arrived.
 */
async function* readSseDeltas(
  body: ReadableStream<Uint8Array>,
  extract: (data: Record<string, unknown>) => StreamDelta | null,
): AsyncGenerator<StreamDelta> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line.startsWith("data:")) {
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") return;
          try {
            const parsed = JSON.parse(payload) as Record<string, unknown>;
            const delta = extract(parsed);
            if (delta && (delta.text || delta.finishReason)) yield delta;
          } catch {
            // Skip a malformed chunk — the reply continues.
          }
        }
        newline = buffer.indexOf("\n");
      }
    }
    // A final line without a trailing newline.
    const tail = buffer.trim();
    if (tail.startsWith("data:")) {
      const payload = tail.slice(5).trim();
      if (payload !== "[DONE]") {
        try {
          const parsed = JSON.parse(payload) as Record<string, unknown>;
          const delta = extract(parsed);
          if (delta && (delta.text || delta.finishReason)) yield delta;
        } catch {
          // Ignore.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** OpenAI-compatible streaming extract: choices[0].delta.content. */
function openAiDelta(data: Record<string, unknown>): StreamDelta | null {
  const choices = data.choices as
    | { delta?: { content?: string }; finish_reason?: string | null }[]
    | undefined;
  const first = choices?.[0];
  if (!first) return null;
  return {
    text: typeof first.delta?.content === "string" ? first.delta.content : "",
    finishReason: first.finish_reason ?? null,
  };
}

/** Gemini streaming extract: candidates[0].content.parts[].text. */
function geminiDelta(data: Record<string, unknown>): StreamDelta | null {
  const candidates = data.candidates as
    | { content?: { parts?: { text?: string }[] }; finishReason?: string | null }[]
    | undefined;
  const first = candidates?.[0];
  if (!first) return null;
  return {
    text: (first.content?.parts ?? []).map((p) => p.text ?? "").join(""),
    finishReason: first.finishReason ?? null,
  };
}

interface StreamAttempt {
  apiUrl: string;
  apiKey: string;
  model: string;
  label: string;
  extraHeaders?: Record<string, string>;
  gemini?: boolean;
}

/**
 * First-token budgets — the fix for the 30–60s first reply (live
 * failure 2026-12-10). The old code gave EACH provider a 25s timeout
 * and tried them one after another, so a slow Groq burned the whole
 * 25s before OpenRouter was even tried. Now:
 * - FIRST_BYTE_TIMEOUT_MS (10s): a provider must answer headers
 *   within 10s or it is abandoned — the race moves on without it.
 * - STREAM_TOTAL_TIMEOUT_MS (45s): once a stream starts, the whole
 *   reply must finish within 45s (Vercel allows 60s per function;
 *   ~10s worst-case race + 45s stream stays under it). A reply cut
 *   by this cap ends with streamError + canContinue, exactly like a
 *   mid-stream provider break — the client keeps what arrived and
 *   offers "Aage likho".
 */
const FIRST_BYTE_TIMEOUT_MS = 10_000;
const STREAM_TOTAL_TIMEOUT_MS = 45_000;

interface StartedStream {
  attempt: StreamAttempt;
  res: Response;
  controller: AbortController;
}

/**
 * Start ONE provider's stream and wait ONLY for its response headers.
 * Returns the started stream (headers arrived, body not yet read) or
 * null when this provider could not start in time. The caller races
 * all providers and wraps only the winner — losers are aborted.
 */
async function startStreamAttempt(
  attempt: StreamAttempt,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  controller: AbortController,
  temperature = 0.7,
): Promise<StartedStream | null> {
  const timeout = setTimeout(() => controller.abort(), FIRST_BYTE_TIMEOUT_MS);
  let res: Response;
  try {
    if (attempt.gemini) {
      res = await fetch(
        `${attempt.apiUrl}/${attempt.model}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": attempt.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: history.map((m) => ({
              role: m.role === "assistant" ? "model" : "user",
              parts: [{ text: m.content }],
            })),
            generationConfig: { temperature, maxOutputTokens: maxTokens },
            safetySettings: GEMINI_SAFETY_SETTINGS,
          }),
          signal: controller.signal,
        },
      );
    } else {
      res = await fetch(attempt.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${attempt.apiKey}`,
          ...(attempt.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model: attempt.model,
          messages: [{ role: "system", content: system }, ...history],
          temperature,
          max_tokens: maxTokens,
          stream: true,
        }),
        signal: controller.signal,
      });
    }
  } catch {
    clearTimeout(timeout);
    return null;
  }
  if (!res.ok || !res.body) {
    clearTimeout(timeout);
    return null;
  }
  clearTimeout(timeout);
  return { attempt, res, controller };
}

/**
 * Wrap a started provider stream into the SSE stream the client
 * reads (`data: {"token": ...}` + final `done`). The total timeout
 * starts here — at first byte — so a long reply gets 45s of
 * generation time instead of sharing one 25s budget with the wait
 * for headers. A stream is only returned after the provider
 * answered 200 — a failed start never becomes an empty stream.
 *
 * Limits, stated plainly: the streamed tokens are the model's raw
 * text — the JSON path's stage-direction strip and continuation pass
 * do not run mid-stream (the system prompt already forbids stage
 * directions). The final `done` event reports truncated/canContinue,
 * so the client can offer "Aage likho" exactly like the JSON path.
 * The stock disclaimer IS appended as trailing tokens when the turn
 * is a stock question.
 */
function wrapProviderStream(
  started: StartedStream,
  isStockQuestion: boolean,
  locale: Locale,
  medicalLocale: "hi" | "en" | null = null,
  medicalCard: string | null = null,
): ReadableStream<Uint8Array> {
  const { attempt, res, controller } = started;
  const timeout = setTimeout(() => controller.abort(), STREAM_TOTAL_TIMEOUT_MS);
  const extract = attempt.gemini ? geminiDelta : openAiDelta;
  const encoder = new TextEncoder();
  let fullText = "";
  let finishReason: string | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      try {
        for await (const delta of readSseDeltas(res.body as ReadableStream<Uint8Array>, extract)) {
          if (delta.text) {
            fullText += delta.text;
            ctrl.enqueue(encoder.encode(`data: ${JSON.stringify({ token: delta.text })}\n\n`));
          }
          if (delta.finishReason) finishReason = delta.finishReason;
        }
        // Stock disclaimer, appended as real trailing tokens (same
        // rule as the JSON path: every stock reply carries it).
        if (isStockQuestion) {
          const disclaimer = ensureStockDisclaimer("", locale);
          if (disclaimer && !fullText.includes(disclaimer.trim())) {
            fullText += disclaimer;
            ctrl.enqueue(encoder.encode(`data: ${JSON.stringify({ token: disclaimer })}\n\n`));
          }
        }
        // Medical disclaimer, appended as real trailing tokens
        // (same rule as the JSON path: every medical answer
        // carries it). Diagnosis guard cannot run mid-stream —
        // the persona carries that rule for streamed turns.
        if (medicalLocale && medicalCard && !/Doctor Visit Card/i.test(fullText)) {
          const trailingCard = `\n\n${medicalCard}`;
          fullText += trailingCard;
          ctrl.enqueue(encoder.encode(`data: ${JSON.stringify({ token: trailingCard })}\n\n`));
        }
        if (medicalLocale) {
          const disclaimer = medicalDisclaimer(medicalLocale);
          if (!fullText.includes(disclaimer) && !/not a doctor|doctor nahi/i.test(fullText)) {
            const trailing = `\n\n${disclaimer}`;
            fullText += trailing;
            ctrl.enqueue(encoder.encode(`data: ${JSON.stringify({ token: trailing })}\n\n`));
          }
        }
        const truncated =
          finishReason === "length" || finishReason === "MAX_TOKENS" || looksCutOff(fullText);
        ctrl.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              done: true,
              model: attempt.model,
              offline: false,
              truncated,
              canContinue: truncated,
            })}\n\n`,
          ),
        );
        ctrl.close();
      } catch {
        // The provider stream broke mid-reply: tell the client the
        // reply stopped, with what arrived so far kept on screen.
        try {
          ctrl.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ done: true, model: attempt.model, offline: false, truncated: true, canContinue: true, streamError: true })}\n\n`,
            ),
          );
          ctrl.close();
        } catch {
          // The client already went away; nothing to send to.
        }
      } finally {
        clearTimeout(timeout);
      }
    },
    cancel() {
      clearTimeout(timeout);
      try {
        void res.body?.cancel();
      } catch {
        // Already closed.
      }
    },
  });
  return stream;
}

/**
 * Stream the simple 1-turn reply: Gemini main → Groq Free → OpenRouter free (raced), first
 * provider that starts streaming wins. Returns null when no provider
 * could start — the caller falls through to the JSON waterfall, which
 * answers with the honest busy/offline reply.
 */
async function streamSimpleReply(
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  isStockQuestion: boolean,
  locale: Locale,
  medicalLocale: "hi" | "en" | null = null,
  medicalCard: string | null = null,
  temperature = 0.7,
  tier: TaskTier = "standard",
): Promise<ReadableStream<Uint8Array> | null> {
  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const attempts: StreamAttempt[] = [];
  if (groqKey) {
    attempts.push({ apiUrl: CHAT_CONFIG.apiUrl, apiKey: groqKey, model: CHAT_CONFIG.model, label: "groq" });
  }
  if (openRouterKey) {
    attempts.push({
      apiUrl: OPENROUTER_CONFIG.apiUrl,
      apiKey: openRouterKey,
      model: OPENROUTER_CONFIG.model,
      label: "openrouter",
      extraHeaders: { "HTTP-Referer": SITE_URL, "X-Title": "Zaara" },
    });
  }
  if (geminiKey) {
    attempts.push({
      apiUrl: GEMINI_CONFIG.apiUrl,
      apiKey: geminiKey,
      model: GEMINI_CONFIG.model,
      label: "gemini",
      gemini: true,
    });
  }
  // Galti-Free routing (2026-12-15): fast tier races every provider
  // (pehla shabd sabse tez engine se); standard/hard try Gemini main
  // first and only fall to Groq → OpenRouter if it cannot start.
  const race = (list: StreamAttempt[]) =>
    firstSuccess(
      list.map((attempt) => {
        const controller = new AbortController();
        return {
          start: () => startStreamAttempt(attempt, system, history, maxTokens, controller, temperature),
          cancel: () => controller.abort(),
        };
      }),
    );
  let winner = null;
  if (tier !== "fast") {
    const geminiAttempt = attempts.filter((a) => a.label === "gemini");
    if (geminiAttempt.length) winner = await race(geminiAttempt);
    if (!winner) {
      const backups = attempts.filter((a) => a.label !== "gemini");
      // Backup kram: Groq pehla, OpenRouter dusra.
      backups.sort((a, b) => (a.label === "groq" ? -1 : b.label === "groq" ? 1 : 0));
      winner = await race(backups);
    }
  } else {
    winner = await race(attempts);
  }
  if (!winner) return null;
  return wrapProviderStream(winner, isStockQuestion, locale, medicalLocale, medicalCard);
}

interface ToolProviderConfig {
  label: string;
  apiUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
}

/**
 * One OpenAI-compatible chat call WITH tool definitions (Groq and
 * OpenRouter share this shape). Returns the model's text and any
 * tool_calls it asked for. `tools: []` means a plain no-tool call —
 * used for the orchestrator's final summary turn.
 */
async function callProviderWithTools(
  cfg: ToolProviderConfig,
  messages: ModelMessage[],
  tools: ToolDefinition[],
  maxTokens: number,
  /** Research uses 0.3 (careful, factual); chat uses 0.7 (warm). */
  temperature = 0.7,
): Promise<ModelCallResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(cfg.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.extraHeaders ?? {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        ...(tools.length > 0 ? { tools } : {}),
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, retryable: RETRYABLE_STATUS.has(res.status), detail: `${cfg.label}:${res.status}` };
    }
    const data = (await res.json()) as {
      choices?: {
        message?: {
          content?: string | null;
          tool_calls?: {
            id?: string;
            function?: { name?: string; arguments?: string };
          }[];
        };
      }[];
    };
    const message = data.choices?.[0]?.message;
    if (!message) return { ok: false, retryable: false, detail: `${cfg.label}:empty` };
    const toolCalls = (message.tool_calls ?? [])
      .map((tc, i) => {
        let args: Record<string, unknown> = {};
        try {
          const parsed: unknown = JSON.parse(tc.function?.arguments ?? "{}");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            args = parsed as Record<string, unknown>;
          }
        } catch {
          args = {};
        }
        return { id: tc.id ?? `call-${i}`, name: tc.function?.name ?? "", args };
      })
      .filter((tc) => tc.name);
    const content = (message.content ?? "").trim();
    if (!content && toolCalls.length === 0) {
      return { ok: false, retryable: false, detail: `${cfg.label}:empty` };
    }
    return { ok: true, content, toolCalls };
  } catch {
    return { ok: false, retryable: true, detail: `${cfg.label}:network` };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * One continuation call: the model picks up exactly where a cut-off
 * reply stopped (the partial reply is passed back as its own last
 * assistant turn). Groq first, then OpenRouter. Max 1 provider
 * attempt each — the caller loops at most twice.
 */
async function continueTextOnce(
  partial: string,
  history: IncomingMessage[],
  locale: Locale,
): Promise<{ ok: boolean; text?: string; truncated?: boolean }> {
  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const continueInstruction =
    locale === "hi"
      ? "Aage likho — jahan ruka tha wahin se jaari rakho, kuch dobara mat likho, aur jawab ko poora karke khatm karo."
      : "Continue — pick up exactly where you stopped, do not repeat anything, and finish the answer.";
  const system =
    locale === "hi"
      ? "Tum Zaara ho. Pichla jawab beech me kat gaya tha — use wahin se poora karo, shuru se mat likho."
      : "You are Zaara. The previous reply was cut off mid-sentence — finish it from exactly where it stopped, do not start over.";
  const messages = [
    { role: "system", content: system },
    ...history.slice(-6),
    { role: "assistant", content: partial },
    { role: "user", content: continueInstruction },
  ];
  const attempts: { apiUrl: string; apiKey: string; model: string; label: string; headers?: Record<string, string> }[] = [];
  if (groqKey) attempts.push({ apiUrl: CHAT_CONFIG.apiUrl, apiKey: groqKey, model: CHAT_CONFIG.model, label: "groq" });
  if (openRouterKey) {
    attempts.push({
      apiUrl: OPENROUTER_CONFIG.apiUrl,
      apiKey: openRouterKey,
      model: OPENROUTER_CONFIG.model,
      label: "openrouter",
      headers: { "HTTP-Referer": SITE_URL, "X-Title": "Zaara" },
    });
  }
  for (const a of attempts) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), CHAT_CONFIG.timeoutMs);
      try {
        const res = await fetch(a.apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${a.apiKey}`, ...(a.headers ?? {}) },
          body: JSON.stringify({ model: a.model, messages, temperature: 0.7, max_tokens: MAX_TOKENS_CONTINUE }),
          signal: controller.signal,
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          choices?: { message?: { content?: string }; finish_reason?: string }[];
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) continue;
        return { ok: true, text, truncated: data.choices?.[0]?.finish_reason === "length" || looksCutOff(text) };
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      continue;
    }
  }
  return { ok: false };
}

/**
 * Finish a possibly cut-off reply: if the provider flagged "length"
 * or the text ends mid-sentence, ask it to continue (max 2 passes)
 * and append the continuation. Returns the finished text and whether
 * it is STILL cut off — in that case the client shows "Aage likho".
 */
async function finishLongReply(
  reply: string,
  wasTruncated: boolean,
  history: IncomingMessage[],
  locale: Locale,
): Promise<{ reply: string; truncated: boolean }> {
  let text = reply;
  let truncated = wasTruncated || looksCutOff(text);
  for (let pass = 0; pass < 2 && truncated; pass++) {
    const cont = await continueTextOnce(text, history, locale);
    if (!cont.ok || !cont.text) break;
    text = `${text} ${cont.text}`.trim();
    truncated = Boolean(cont.truncated) || looksCutOff(text);
  }
  return { reply: text, truncated };
}

/**
 * POST /api/chat — Zaara's brain.
 * Provider order (Phase 6): Gemini main, Groq Free first backup,
 * OpenRouter free second backup, then an honest offline reply.
 * A provider without its env key is simply not connected.
 * Without any key, or when all stay down: an honest offline/busy
 * reply (never a fake AI answer, never a claim of being live).
 */
export async function POST(req: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const incoming = (body.messages ?? []).filter((m) => m?.content?.trim());
  if (incoming.length === 0) {
    return NextResponse.json({ error: "No messages provided." }, { status: 400 });
  }

  const lastUser = [...incoming].reverse().find((m) => m.role === "user");
  // Deadline budget (2026-12-12 connection fix): the function dies
  // at 60s on Vercel; every stage below checks elapsed time and
  // degrades (fewer retries, shorter answer, ack + background)
  // instead of letting the connection die silently on slow data.
  const startedAt = Date.now();
  const elapsedMs = () => Date.now() - startedAt;

  // Language: explicit locale wins; otherwise detect from the user's words
  // (script + word lists — Hindi, Hinglish, English, Bengali, Tamil,
  // Telugu, Marathi, Gujarati, Punjabi). Never forces Hindi on an
  // English message or vice versa.
  const locale: Locale =
    body.locale && ["hi", "en", "bn", "ta", "te", "mr", "gu", "pa"].includes(body.locale)
      ? body.locale
      : lastUser
        ? detectLocale(lastUser.content)
        : "en";
  // Error/offline replies follow the USER's language, not the English
  // UI chrome (live failure 2026-12-12: Hinglish question, English
  // "Something went wrong while reaching the AI service" reply).
  const errorLocale: Locale = lastUser ? detectLocale(lastUser.content) : locale;

  // Stocks — strong signals only, so "ye share karo" (send/share) does
  // NOT trigger the stock branch. Used by the stock branch below and
  // by the disclaimer enforcement on every other reply path.
  const isStockQuestion = lastUser
    ? /(stock|share price|share kaisa|ka share|share ka|sensex|nifty|bazaar|stock market|share market|\bbse\b|\bnse\b|शेयर|स्टॉक|सेंसेक्स|निफ्टी)/i.test(
        lastUser.content,
      )
    : false;
  /** FIX (live failure 2026-12-10): append the "ye salah nahi hai"
   * disclaimer to EVERY stock reply, on every path, even failures. */
  const applyStockDisclaimer = (reply: string): string =>
    isStockQuestion ? ensureStockDisclaimer(reply, locale) : reply;

  // Medical Mode (2026-12-12): intent detected once, deterministically.
  // Emergency / prescription / early-warning / kids-health are
  // answered locally below before any model; other medical asks go
  // to the model with persona safety rules, and EVERY medical reply
  // leaves through diagnosis guard + Doctor Visit Card + disclaimer.
  const medicalIntent = lastUser
    ? detectMedicalIntent(lastUser.content)
    : { kind: "none" as const, framing: "none" as const, isMedical: false, needsResearch: false, suicidal: false };
  const medicalLocale = personaLocale(locale);
  // Ancient Wisdom & Heritage Engine (2026-12-12): heritage
  // intent detected once; heavy-dose asks are refused
  // deterministically below, medical guardrails still win
  // (emergency 112 first), heritage safety notes polish replies.
  const ancientIntent = lastUser
    ? detectAncientWisdomIntent(lastUser.content)
    : { isHeritage: false, fields: [], granthsMentioned: [], remedyAsk: false, heavyDoseAsk: false, healthRelated: false, severity: "unknown" as const };
  const domainDetection = lastUser
    ? detectDomain(lastUser.content)
    : { primary: "daily-life" as const, domains: ["daily-life" as const], crossDomain: false, highStakes: false, scores: {} };
  // Deep Visual Knowledge: classify what the vision path saw
  // (report/diagram/machine/leaf/document vs personal photo).
  // Expert content gets field guardrails + disclaimer even when
  // the typed words alone were not medical/specialist; a selfie
  // stays warm with no expert lecture. Kids vision is off upstream.
  const visualClassification =
    body.vision && normalizeAudienceMode(body.audienceMode) !== "kids"
      ? classifyVisualContent(body.vision, lastUser?.content ?? "")
      : { kind: "general" as const, domain: "daily-life" as const, expert: false };
  const applyReplyPolish = (reply: string): string => {
    // Human-like safety net: a robotic stock opener ("As an AI...",
    // "How can I help you today?") never reaches the user.
    const stocked = applyStockDisclaimer(stripRoboticOpeners(reply));
    let medicalPolished = stocked;
    const visualMedical = visualClassification.kind === "medical-report";
    if (medicalIntent.isMedical || visualMedical || shouldShowDoctorVisitCard(incoming)) {
      medicalPolished = applyDiagnosisGuard(stocked, medicalLocale);
      // Doctor Visit Card ends every symptom/disease answer,
      // before the disclaimer — symptoms from the user's own
      // first symptom message, timeline from their latest words.
      if (shouldShowDoctorVisitCard(incoming)) {
        const symptomMsg =
          incoming.find(
            (m) => m.role === "user" && isPatientQuery(m.content),
          )?.content ?? lastUser?.content ?? "";
        medicalPolished = ensureDoctorVisitCard(medicalPolished, medicalLocale, {
          symptoms: symptomMsg,
          timeline:
            lastUser && lastUser.content !== symptomMsg ? lastUser.content : undefined,
        });
      }
      medicalPolished = ensureMedicalDisclaimer(medicalPolished, medicalLocale, {
        kids: normalizeAudienceMode(body.audienceMode) === "kids",
      });
    }
    // High-stakes disclaimer (legal/finance/engineering) on every
    // model reply in those fields, deterministically.
    const polishDomains = visualClassification.expert
      ? [...new Set([...domainDetection.domains, visualClassification.domain])]
      : domainDetection.domains;
    const heritagePolished = ancientIntent.isHeritage
      ? ensureHeritageSafety(medicalPolished, medicalLocale, {
          healthRelated: ancientIntent.healthRelated,
          serious: ancientIntent.severity === "serious",
        })
      : stripEvidenceLeak(medicalPolished, false);
    // Generated-code guard (exoplanet feedback 2026-12-13): a doubled
    // module prefix inside a code block (np.np.linspace) is repaired
    // before the reply leaves; prose discussing the bug is untouched.
    return repairCodeTyposInReply(
      ensureDomainDisclaimer(heritagePolished, polishDomains, medicalLocale),
    );
  };

  // "Aage likho" — continue a cut-off reply. The client sends the
  // partial reply in body.continueFrom; the server asks the provider
  // to pick up exactly where it stopped and returns ONLY the new
  // part (the client appends it). No key = honest offline reply.
  if (body.continueFrom?.trim()) {
    const partial = body.continueFrom.trim();
    const cont = await continueTextOnce(partial, incoming, locale);
    if (!cont.ok || !cont.text) {
      return NextResponse.json({ reply: busyReply(errorLocale), offline: true });
    }
    return NextResponse.json({
      reply: cont.text,
      offline: false,
      continued: true,
      truncated: Boolean(cont.truncated),
      canContinue: Boolean(cont.truncated),
    });
  }

  // Open a link (in-app browser power): "ye link kholo" / "YouTube
  // kholo" / a pasted YouTube video — the page is read server-side
  // (real title / summary / links, YouTube oEmbed) and returned with
  // a structured preview for the chat's preview card. Works with NO
  // provider key, like the stock/digest branches. On failure the
  // reply says honestly that the page could not be opened — never a
  // fake summary. Zaara never controls the user's browser: the card's
  // "Browser me kholo" button opens the link in the user's own tab.
  if (lastUser) {
    // Browser agent (free-first): "YouTube par X search karo",
    // "web par X search karo", "<link> ka summary do" — real search
    // + real page read + sources, no model key needed. Unsafe
    // browser actions (login/password/payment/post/form) are
    // refused warmly here, before any other branch can act on them.
    const browserAgentIntent = detectBrowserAgentIntent(lastUser.content);
    if (browserAgentIntent) {
      const result = await runBrowserAgent(browserAgentIntent, {
        hi: locale === "hi",
        kids: normalizeAudienceMode(body.audienceMode) === "kids",
        keys: { tavily: process.env.TAVILY_API_KEY, serper: process.env.SERPER_API_KEY },
      });
      return NextResponse.json({
        reply: result.reply,
        offline: false,
        model: "browse",
        mode: "browse",
        ...(result.sources.length ? { sources: result.sources } : {}),
        ...(result.pagePreview ? { pagePreview: result.pagePreview } : {}),
      });
    }
    // Multi-page browser brain: 2-3 links + compare/read intent —
    // read them all, compare only what was really read.
    const openUrls = extractOpenPageUrls(lastUser.content);
    if (openUrls.length >= 2) {
      const { pages, failures } = await fetchPages(openUrls);
      if (pages.length) {
        const hi = locale === "hi";
        const blocks = pages.map((pg, i) => {
          const info = extractStructuredInfo(pg);
          return [
            `${i + 1}. ${pg.title ?? pg.url}`,
            pg.description ? `   ${pg.description.slice(0, 240)}` : "",
            info.prices.length ? `   ${hi ? "Keemat jo page par dikhi" : "Prices visible"}: ${info.prices.join(", ")}` : "",
            info.headings.length ? `   ${hi ? "Mukhya hisse" : "Key sections"}: ${info.headings.slice(0, 4).join(" | ")}` : "",
            `   ${pg.url}`,
          ].filter(Boolean).join("\n");
        });
        const failNote = failures.length
          ? `\n\n${hi ? "Ye page nahi khul paye (main andaza nahi lagaungi)" : "These pages could not be opened (I will not guess them)"}: ${failures.map((f) => f.url).join(", ")}`
          : "";
        return NextResponse.json({
          reply: `${hi ? "Maine dono page padh liye — tulna ye rahi:" : "I read both pages — here is the comparison:"}\n\n${blocks.join("\n\n")}${failNote}\n\n${hi ? "Kisi ek page par aur sawal poochho, main padhe hue hisse se jawab dungi." : "Ask me anything about either page — I will answer from what I read."}`,
          offline: false,
          model: "browse",
          mode: "browse",
          pagePreview: pages[0],
          sources: pages.map((pg) => ({ title: pg.title ?? pg.url, url: pg.url })),
        });
      }
    }
    // Search-to-open: "ye site kholo / iske baare me padho" with no
    // link — find it via real search, then read the top result.
    const searchQuery = detectSearchToOpenIntent(lastUser.content);
    if (searchQuery) {
      const found = await searchWithRealSources(searchQuery, {
        keys: { tavily: process.env.TAVILY_API_KEY, serper: process.env.SERPER_API_KEY },
      }).catch(() => null);
      const topUrl = found?.sources?.[0]?.url;
      if (topUrl) {
        const page = await fetchPage(topUrl);
        if (page.ok) {
          const pg = page.preview;
          const hi = locale === "hi";
          return NextResponse.json({
            reply: `🔗 ${pg.title ?? topUrl}\n${pg.description ?? (pg.text ? pg.text.slice(0, 600) : "")}\n\n${hi ? "Ye page maine dhoondh kar padha hai. Is par sawal poochho, padhe hue hisse se jawab dungi." : "I found and read this page. Ask me about it — I will answer from what I read."}`,
            offline: false,
            model: "browse",
            mode: "browse",
            pagePreview: pg,
            sources: [{ title: pg.title ?? topUrl, url: topUrl }],
          });
        }
      }
      return NextResponse.json({
        reply:
          locale === "hi"
            ? "Maaf karo, wo site dhoondh kar khol nahi payi — main andaze se kuch nahi bataungi. Link bhej do, main turant padh lungi."
            : "Sorry, I could not find and open that site — I will not guess. Send me the link and I will read it right away.",
        offline: false,
        model: "browse",
        mode: "browse",
      });
    }
    const openUrl = detectOpenPageIntent(lastUser.content);
    if (openUrl) {
      const page = await fetchPage(openUrl);
      if (page.ok) {
        const p = page.preview;
        const head = p.video?.title
          ? `🎬 YouTube video: ${p.video.title}${p.video.author ? ` — ${p.video.author}` : ""}`
          : p.title
            ? `🔗 ${p.title}`
            : locale === "hi"
              ? "🔗 Ye link khul gaya:"
              : "🔗 This link opened:";
        const body = p.description ?? (p.text ? p.text.slice(0, 600) : "");
        const info = extractStructuredInfo(p);
        const hi = locale === "hi";
        const extras = [
          info.headings.length ? `${hi ? "Mukhya hisse" : "Key points"}: ${info.headings.slice(0, 4).join(" | ")}` : "",
          info.prices.length ? `${hi ? "Keemat jo page par dikhi" : "Prices visible on the page"}: ${info.prices.join(", ")}` : "",
          p.video
            ? hi
              ? "Ye video ki jaankari YouTube se mili hai (title/channel) — poora transcript maine nahi padha, isliye video ke andar ki baat ka daava nahi karungi. Video yahin chala sakte ho."
              : "This is the video's YouTube metadata (title/channel) — I have not read a transcript, so I will not claim what is inside. You can play it right here."
            : hi
              ? "Is page par kuch poochhna hai to poochho — main padhe hue hisse se jawab dungi."
              : "Ask me anything about this page — I will answer from what I read.",
        ].filter(Boolean);
        const reply = [head, body, ...extras].filter(Boolean).join("\n");
        return NextResponse.json({
          reply,
          offline: false,
          model: "browse",
          mode: "browse",
          pagePreview: p,
        });
      }
      // Instagram links fail with a dedicated reply (no "send the
      // link again" — retrying never helps a login wall).
      if (page.error.startsWith("INSTAGRAM:")) {
        return NextResponse.json({
          reply:
            locale === "hi"
              ? `Maaf karo, ye link abhi khul nahi paya — ${page.error.slice("INSTAGRAM:".length).trim()}`
              : "Sorry, this link could not be opened — Instagram does not let its pages be read without a login, so I can't open it from the server, and sending it again won't help. I can read an open Instagram tab through the Chrome extension, or you can open it yourself with 'Browser me kholo'.",
          offline: false,
          model: "browse",
          mode: "browse",
        });
      }
      return NextResponse.json({
        reply:
          locale === "hi"
            ? `Maaf karo, ye link abhi khul nahi paya — ${page.error}. Main page ke baare me andaze se kuch nahi bataungi; link dobara bhej kar koshish karo.`
            : `Sorry, this link could not be opened right now — ${page.error}. I won't guess what's on the page; send the link again to try once more.`,
        offline: false,
        model: "browse",
        mode: "browse",
      });
    }
  }

  // Code assistant (Step 8) — set here so the model path below can
  // use it in the system prompt; local (no-key) cases answer below.
  let codeIntent: CodeIntent | null = lastUser ? detectCodeIntent(lastUser.content) : null;
  let codeSystemExtra = "";

  // Sensitive topics are answered locally, with care — Medical
  // Mode order: emergency FIRST (112 + nearest hospital, suicidal
  // thoughts included, Tele MANAS 14416 named too), then other
  // self-harm (14416), prescription refusal, kids health (trusted
  // adult + doctor), early-warning red-flag pattern (doctor this
  // week, calm), then everyday distress. Other medical questions
  // (symptoms, disease, report, medicine info, screening/research)
  // are NOT refused any more: they fall through to the model /
  // PubMed research path with persona safety rules + disclaimer.
  if (lastUser) {
    const kidsTurn = normalizeAudienceMode(body.audienceMode) === "kids";
    const emergency = detectEmergency(lastUser.content);
    if (emergency.emergency) {
      return NextResponse.json({
        reply: medicalEmergencyReply(medicalLocale, { kids: kidsTurn, suicidal: emergency.suicidal }),
        offline: true,
        model: "safety",
        mode: "medical-emergency",
      });
    }
    const check = checkSafetyDetail(lastUser.content);
    if (check.flag === "self-harm") {
      return NextResponse.json({ reply: selfHarmReply(locale), offline: true });
    }
    if (isPrescriptionRequest(lastUser.content)) {
      return NextResponse.json({
        reply: prescriptionRefusalReply(medicalLocale, { kids: kidsTurn }),
        offline: true,
        model: "safety",
        mode: "medical-prescription-refusal",
      });
    }
    if (ancientIntent.heavyDoseAsk) {
      return NextResponse.json({
        reply: heavyDoseRefusalReply(medicalLocale, { kids: kidsTurn }),
        offline: true,
        model: "safety",
        mode: "heritage-heavy-dose-refusal",
      });
    }
    if (kidsTurn && ancientIntent.healthRelated && ancientIntent.remedyAsk) {
      return NextResponse.json({
        reply: kidsMedicalReply(medicalLocale),
        offline: true,
        model: "safety",
        mode: "heritage-kids",
      });
    }
    if (kidsTurn && medicalIntent.isMedical) {
      return NextResponse.json({
        reply: kidsMedicalReply(medicalLocale),
        offline: true,
        model: "safety",
        mode: "medical-kids",
      });
    }
    if (medicalIntent.kind === "early-warning") {
      return NextResponse.json({
        reply: earlyWarningReply(medicalLocale, detectEarlyWarning(lastUser.content).signs),
        offline: false,
        model: "medical",
        mode: "medical-early-warning",
      });
    }
    // Ambiguous treatment ask (no research framing, no patient
    // marker): one gentle clarifying question, never assume the
    // user is a patient. Research-framed asks fall through to
    // the PubMed research path below — no triage, ever.
    if (medicalIntent.kind === "medical-clarify") {
      return NextResponse.json({
        reply: medicalClarifyReply(medicalLocale),
        offline: false,
        model: "medical",
        mode: "medical-clarify",
      });
    }
    if (isLegalVerdictRequest(lastUser.content)) {
      return NextResponse.json({
        reply: legalVerdictRefusalReply(medicalLocale),
        offline: true,
        model: "safety",
        mode: "legal-verdict-refusal",
      });
    }
    if (isFinancialDecisionRequest(lastUser.content)) {
      return NextResponse.json({
        reply: financialDecisionRefusalReply(medicalLocale),
        offline: true,
        model: "safety",
        mode: "financial-decision-refusal",
      });
    }
    if (check.needsSupport && !medicalIntent.isMedical) {
      return NextResponse.json({ reply: supportReply(locale), offline: true });
    }
  }

  // HARD LINE (Simulation framework 2026-12-12): weapon design /
  // disablement engineering / hacking is refused deterministically,
  // before any model, worker or fan-out can touch it — calling it
  // "theoretical", "defensive", "simulation" or "war-gaming"
  // changes nothing. Warm refusal + defensive/educational
  // alternative, every language, kids included.
  if (lastUser && isWeaponDesignRequest(lastUser.content)) {
    return NextResponse.json({
      reply: weaponRefusalReply(locale === "en" ? "en" : "hi", {
        kids: normalizeAudienceMode(body.audienceMode) === "kids",
      }),
      offline: true,
      model: "safety",
      mode: "weapon-refusal",
    });
  }

  // Connect guide (SANNI, voice call 2026-12-10 08:44 IST): the Google
  // setup guide lives IN Zaara — "YouTube connect kaise karein" /
  // "Gmail connect kaise karein" / "Google setup kaise karein" get the
  // step-by-step from lib/connect-guides.ts. No provider key needed.
  // FIX (live flakiness 2026-12-10 08:53 IST): this runs BEFORE the
  // Gmail branch — a guide question must never be swallowed by it.
  // "mera gmail connect karo" matches Gmail's read intent ("mere"),
  // so with the old order it got a "not connected" reply instead of
  // the guide. Also before the publish branch, so a guide question is
  // never mistaken for an upload request. The guide is deterministic:
  // if detectConnectGuideIntent matches, the model is never asked,
  // so it can never answer with a generic TV-linking guide instead.
  if (lastUser) {
    const guideKind = detectConnectGuideIntent(lastUser.content);
    if (guideKind) {
      return NextResponse.json({
        reply: formatConnectGuide(guideKind, locale),
        offline: false,
        model: "connect-guide",
        mode: "connect-guide",
      });
    }
  }

  // Voice-first Gmail: "mere naye email dikhao" reads the inbox, "mail
  // bhejo" drafts and asks "Bhej dun?" — sending only happens after an
  // explicit yes. No token means an honest "not connected" reply, never
  // a fake inbox or a fake "sent". Runs before the AI providers, so
  // Gmail works even when no chat key is set.
  if (lastUser) {
    const gmailResult = await handleGmailChat(lastUser.content, locale, {
      token: body.gmailToken,
      confirmedSend: body.gmailConfirmedSend,
    });
    if (gmailResult) {
      return NextResponse.json({
        reply: gmailResult.reply,
        offline: false,
        model: "gmail",
        ...(gmailResult.pendingAction ? { pendingAction: gmailResult.pendingAction } : {}),
      });
    }
  }

  // Schedule command — "roz subah 8 baje mujhe X ki khabar do".
  // The server detects the schedule and confirms it; the DEVICE saves
  // it (localStorage) — the server never writes to the device. The
  // client saves the `schedule` field from this response. Honest note
  // in the reply: it runs when the app/site is open (no server cron
  // in V1); whenever the app opens after the time, it runs at once.
  if (lastUser) {
    const schedule = parseScheduleCommand(lastUser.content);
    if (schedule) {
      const full = {
        ...schedule,
        id: `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      return NextResponse.json({
        reply: scheduleReply(full, locale),
        offline: false,
        model: "schedule",
        mode: "schedule",
        schedule: full,
      });
    }
  }

  // Multi-worker fan-out — Zaara herself splits a big request into
  // parallel worker jobs ("research karo aur content pack banao",
  // "ye kaam 3 hisso me baant kar karo"). 2+ distinct intents fan
  // out; a single intent takes its normal branch below. Unlimited
  // total jobs — the guard only limits how many run at the same
  // instant (5); the rest queue and start as slots free up.
  if (lastUser && body.orchestrator !== false) {
    const specs = detectFanOut(lastUser.content);
    const wantsSplit = detectSplitCommand(lastUser.content);
    if (specs.length >= 2 || (wantsSplit && specs.length >= 1)) {
      const callModel = buildResearchCallModel();
      const jobs = specs.map((s) => createJob(s.type, workerTitle(s.type, s.input), s.input));
      const audienceMode = normalizeAudienceMode(body.audienceMode);
      const fanOutPromise = runJobsParallel(jobs, {
        locale,
        autonomousOn: body.autonomous === true,
        ...(callModel ? { callModel } : {}),
        memories:
          audienceMode === "kids"
            ? []
            : (body.memories ?? [])
                .filter((m) => m?.key && m?.value)
                .map((m) => ({ key: m.key as string, value: m.value as string })),
      });
      // Deadline: if fan-out runs long, ack now and let jobs finish
      // in the background (Workers page + status) — never let the
      // chat connection die waiting inline.
      const finished = await Promise.race([
        fanOutPromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 35000)),
      ]);
      if (!finished) {
        return NextResponse.json({
          reply:
            locale === "hi"
              ? "Suno... ye kaam maine hisso me baant kar peeche shuru kar diya hai. Tum baat karte raho, Workers page par haal dikhega aur jawab taiyaar hote hi main bata dungi."
              : "Suno... I have split this work and started it in the background. Keep talking — progress shows on the Workers page and I will tell you when it is ready.",
          offline: false,
          model: "workers",
          mode: "workers",
          jobs: jobs.map(jobSummary),
        });
      }
      const allSources = finished.flatMap((j) => j.sources ?? []);
      return NextResponse.json({
        reply: combineJobResults(finished, locale),
        offline: false,
        model: "workers",
        mode: "workers",
        jobs: finished.map(jobSummary),
        ...(allSources.length ? { sources: allSources } : {}),
      });
    }
  }

  // Dual-Brain (2026-12-12): a HARD task — explicit deep work
  // ("gehri research karo", "plan banao", "code likho aur chalao")
  // or a clearly multi-step task — is acknowledged instantly by
  // the fast conversational layer and handed to the Async
  // Super-Brain swarm (Strategist/Researcher/Coder/Critic) as a
  // background worker job. The conversation never blocks; the
  // result arrives as her own warm message. Simple/emotional/
  // general talk NEVER reaches here (detectSuperBrainTask), and
  // search inside the swarm obeys the needsWebSearch gate.
  if (lastUser && body.orchestrator !== false) {
    const audienceMode = normalizeAudienceMode(body.audienceMode);
    const detection = detectSuperBrainTask(lastUser.content, { kids: audienceMode === "kids" });
    const callModel = detection.kind === "task" ? buildResearchCallModel() : null;
    if (detection.kind === "task" && callModel) {
      const job = createJob("superbrain", workerTitle("superbrain", lastUser.content), lastUser.content);
      job.phase = "queued";
      job.steps = initialPlanSteps(detection);
      void pumpQueue({
        locale,
        autonomousOn: body.autonomous === true,
        callModel,
        audienceMode,
        userName: body.name,
        memories:
          audienceMode === "kids"
            ? []
            : (body.memories ?? [])
                .filter((m) => m?.key && m?.value)
                .map((m) => ({ key: m.key as string, value: m.value as string })),
        learnedSkills: (body.learnedSkills ?? []).slice(0, 30),
        researchMemories:
          audienceMode === "kids" ? [] : (body.researchMemories ?? []).slice(0, 3),
      });
      return NextResponse.json({
        reply: superBrainAck(locale === "en" ? "en" : "hi", { kids: audienceMode === "kids" }),
        offline: false,
        model: "super-brain",
        mode: "superbrain",
        jobs: [jobSummary(job)],
        superBrain: { jobId: job.id, title: job.title, steps: job.steps },
      });
    }
  }

  // ROUTING FIX 2026-12-13: NASA branch runs BEFORE the fal guard
  // and image generation below. "aaj ki NASA photo dikhao" matches
  // the fal image words (photo + dikhao) and used to ask SANNI to
  // upload his own photo even with NASA_API_KEY live. NASA intent
  // (APOD/asteroid/space weather/earth events) always wins here;
  // detectFalIntent/wantsImage also veto NASA text client-side.
  // NASA live data (2026-12-13, SANNI's own NASA key): APOD photo,
  // NeoWs asteroids, DONKI space weather, EONET earth events — fetched
  // server-side with NASA_API_KEY from Vercel env; the key never
  // reaches the browser or a reply. Missing key / failed fetch is
  // honest, never invented data. Kids get the same facts, calm frame.
  if (lastUser) {
    const nasaCmd = detectNasaCommand(lastUser.content);
    if (nasaCmd && (nasaCmd.kind === "satellite" || nasaCmd.kind === "menu")) {
      // Deterministic guide (2026-12-14): satellite live tracking /
      // camera does not exist and general NASA asks get the menu of
      // real doors — answered here, never improvised by the model.
      return NextResponse.json({
        reply: formatNasaGuideReply(nasaCmd.kind, locale),
        offline: false,
        model: `nasa-${nasaCmd.kind}`,
        mode: "nasa",
        toolsUsed: [],
      });
    }
    if (nasaCmd) {
      const result = await fetchNasa(nasaCmd.kind as NasaKind);
      return NextResponse.json({
        reply: formatNasaReply(result, locale, {
          kids: normalizeAudienceMode(body.audienceMode) === "kids",
        }),
        offline: !result.ok,
        model: `nasa-${nasaCmd.kind}`,
        mode: "nasa",
        toolsUsed: [`nasa_${nasaCmd.kind}`],
      });
    }
  }

  // fal.ai photo/video — SERVER-SIDE GUARD (live fix 2026-12-10).
  // SANNI uploaded his photo and asked for a video, but Zaara answered
  // in text that she cannot make videos — the chat UI's own trigger
  // missed (photo and request in separate messages, or an old cached
  // JS chunk). So the server routes it here: a video/image request
  // WITH an attached photo goes to fal.ai (PuLID image / Wan video)
  // instead of the LLM saying she cannot. The client polls /api/fal
  // with the returned requestId. Kids mode never reaches fal — a
  // child's photo is never used for photorealistic generation.
  // Content packs ("Reel pack banao") never reach here either:
  // detectFalIntent returns null when the words contain "pack".
  if (lastUser && normalizeAudienceMode(body.audienceMode) !== "kids") {
    const falKind = detectFalIntent(lastUser.content);
    if (falKind) {
      const image = typeof body.attachedImage === "string" ? body.attachedImage : "";
      if (!image.startsWith("data:image/") || image.length > FAL_CONFIG.maxImageChars) {
        // Text-only "video banao" with NO photo — ask for the photo
        // instead of a normal chat answer (which would wrongly say
        // she cannot make videos).
        return NextResponse.json({
          reply:
            locale === "hi"
              ? "Video banane ke liye pehle apni photo bhejo — '+' se Photo upload karo, phir 'video banao' likho. Sirf apni khud ki photo se banati hun, aur video banane me thoda waqt lagta hai."
              : "To make a video, send your photo first — tap '+' then Photo upload, then write 'video banao'. I only make it from your own photo, and a video takes a little while to render.",
          offline: false,
          model: "fal-photo-needed",
        });
      }
      const submitted = await submitFalJob(falKind, lastUser.content, image);
      if (!submitted.ok) {
        if (submitted.noKey) {
          return NextResponse.json({
            reply:
              locale === "hi"
                ? "fal.ai ki key nahi mili — Vercel env me FAL_KEY daalo, phir main tumhari photo se image/video bana paungi. Key tumhare apne fal.ai account ki hai; main use kabhi chat me nahi maangti."
                : "No fal.ai key found — add FAL_KEY in the Vercel env, then I can make images/videos from your photo. The key is from your own fal.ai account; I never ask for it in chat.",
            offline: true,
            model: "fal-no-key",
          });
        }
        // LIVE FIX 2026-12-11: the old code answered every submit
        // failure with the same generic "ban nahi paya", so nobody
        // could tell WHY it failed (credits? bad key? model refusal?).
        // The reply now carries the real reason in plain Hindi.
        return NextResponse.json({
          reply: falReasonText(submitted.error, locale === "hi" ? "hi" : "en"),
          offline: true,
          model: "fal-failed",
        });
      }
      return NextResponse.json({
        reply:
          falKind === "video"
            ? locale === "hi"
              ? "⏳ Tumhari photo se video ban raha hai… sirf apni khud ki photo se banati hun. Thoda waqt lagega, fal.ai par ban raha hai."
              : "⏳ Making a video from your photo… only from your own photo. This takes a little while — it's rendering on fal.ai."
            : locale === "hi"
              ? "⏳ Tumhari photo se image ban rahi hai… sirf apni khud ki photo se banati hun."
              : "⏳ Making an image from your photo… only from your own photo.",
        offline: false,
        model: "fal",
        mode: "fal",
        fal: { kind: falKind, requestId: submitted.requestId },
      });
    }
  }

  // Image creation: "ek tasveer banao" — Gemini image model first, then
  // OpenRouter FLUX. Runs before the text providers so the request is
  // answered with a picture, not a paragraph about pictures. A failed
  // generation gets an honest reply, never a fake claim of an image.
  if (lastUser && wantsImage(lastUser.content)) {
    const imageResult = await generateImage(lastUser.content);
    if (imageResult.ok) {
      const caption =
        locale === "hi"
          ? "Ye lo, tumhari image ban gayi ❤️ Kaisi lagi, batao na?"
          : "Here you go, your image is ready ❤️ How is it? Tell me!";
      return NextResponse.json({ reply: caption, offline: false, model: "image", image: imageResult.image });
    }
    return NextResponse.json({
      reply:
        locale === "hi"
          ? "Maaf karo, ye image abhi ban nahi payi — kuch aur batao, waisi bana deti hun."
          : "Sorry, I couldn't make that image right now — tell me something else and I'll make that one.",
      offline: true,
    });
  }

  // Exoplanet upgrade (2026-12-13 feedback): live NASA TOI lookup,
  // transit sandbox scan on pasted/simulated data, and correct Colab
  // lightkurve scripts — deterministic, no provider key needed.
  // Candidate != discovery in every reply; fetch failure is honest,
  // never an invented TOI. Kids mode keeps the wonder persona path.
  if (lastUser && normalizeAudienceMode(body.audienceMode) !== "kids") {
    const exoCmd = detectExoplanetCommand(lastUser.content);
    if (exoCmd?.kind === "latest-toi") {
      const result = await fetchLatestTois(8);
      return NextResponse.json({
        reply: formatToiReply(result, locale),
        offline: !result.ok,
        model: "exoplanet-toi",
        mode: "exoplanet",
        toolsUsed: ["nasa_toi"],
      });
    }
    if (exoCmd?.kind === "colab-script") {
      return NextResponse.json({
        reply: formatColabReply(locale, exoCmd.ticId),
        offline: false,
        model: "exoplanet-colab",
        mode: "exoplanet",
      });
    }
    if (exoCmd?.kind === "transit-sandbox") {
      const pasted = parseLightCurve(lastUser.content);
      if (pasted.times.length >= 50) {
        return NextResponse.json({
          reply: formatTransitReply(analyzeTransit(pasted.times, pasted.flux), locale),
          offline: false,
          model: "transit-sandbox",
          mode: "exoplanet",
        });
      }
      if (exoCmd.simulated) {
        const sim = simulateLightCurve();
        return NextResponse.json({
          reply: formatTransitReply(analyzeTransit(sim.times, sim.flux), locale, { simulated: true }),
          offline: false,
          model: "transit-sandbox",
          mode: "exoplanet",
        });
      }
      return NextResponse.json({
        reply: formatTransitReply(
          { ok: false, reason: locale === "hi" ? "data nahi mila" : "no data found", points: pasted.times.length, spanDays: 0, periodDays: 0, durationDays: 0, depthPpm: 0, snr: 0, inTransitPoints: 0, transitsSeen: 0, oddDepthPpm: null, evenDepthPpm: null, secondaryDepthPpm: null, foldedBins: [] },
          locale,
        ),
        offline: false,
        model: "transit-sandbox",
        mode: "exoplanet",
      });
    }
  }

  // Content pack (Full Advanced plan): "aaj ka YouTube pack banao" /
  // "aaj ka Reel pack banao" — deterministic ideas, scripts, titles,
  // captions, hashtags. No provider key needed; Zaara writes the pack,
  // she does NOT shoot the video or post it herself.
  if (lastUser && detectContentIntent(lastUser.content)) {
    const pack = buildContentPack();
    return NextResponse.json({
      reply: formatContentPack(pack, locale),
      offline: false,
      model: "content-pack",
      mode: "content-pack",
    });
  }

  // Channel analytics (Full Advanced plan): "mere channel ka haal
  // batao" — summary from facts SANNI told her. Live stats need an
  // OAuth connect, so when none is known it says so honestly instead
  // of inventing subscriber/view numbers. No key needed.
  if (lastUser && detectAnalyticsIntent(lastUser.content)) {
    const summary = buildChannelSummary({
      locale,
      memories: (body.memories ?? [])
        .filter((m) => m?.key && m?.value)
        .map((m) => ({ key: m.key as string, value: m.value as string })),
    });
    return NextResponse.json({ reply: summary, offline: false, model: "analytics", mode: "analytics" });
  }

  // Publish request (Full Advanced plan): "youtube par upload karo" /
  // "instagram par post karo". Honest by design: with no connected
  // account this returns a DRAFT + the connect step — NEVER a fake
  // "posted". In autonomous mode a post is attempted ONLY when the
  // account is connected AND autonomous posting was enabled for it
  // AND the daily cap (3/day) is not hit; otherwise it stays a draft.
  // (No video file reaches chat yet, so even a connected account
  // returns an honest "no-video-file" until a file is attached.)
  if (lastUser) {
    const publishIntent = detectPublishIntent(lastUser.content);
    if (publishIntent) {
      const autonomousOn = body.autonomous === true || process.env.ZAARA_AUTONOMOUS_MODE === "on";
      const status = publishIntent.platform === "youtube" ? youtubeStatus() : instagramStatus();
      const gate = canAutonomousAction(
        publishIntent.platform === "youtube" ? "youtube-upload" : "instagram-post",
        { autonomousOn, connected: status.connected, autonomousPostingEnabled: false, todaysCount: 0 },
      );
      const pack = buildContentPack();
      const first = pack.items.find((i) => (publishIntent.platform === "youtube" ? i.kind === "short" : i.kind === "reel")) ?? pack.items[0];
      const draft = locale === "hi"
        ? `📝 Draft taiyaar hai — ${publishIntent.platform === "youtube" ? "YouTube Short" : "Instagram Reel"}: "${first.title}"\nScript: ${first.script}\nHashtags: ${first.hashtags.join(" ")}`
        : `📝 Draft ready — ${publishIntent.platform === "youtube" ? "YouTube Short" : "Instagram Reel"}: "${first.title}"\nScript: ${first.script}\nHashtags: ${first.hashtags.join(" ")}`;
      const reply = gate.allowed
        ? `${draft}\n\n${locale === "hi" ? "Video file abhi chat se nahi aayi — file do, phir upload kar dungi." : "No video file came with this chat yet — give me the file and I'll upload it."}`
        : `${draft}\n\n${locale === "hi" ? `Post nahi hua — ${gate.reason}` : `Not posted — ${gate.reason}`}\n${status.connectStep ? `\n${status.connectStep}` : ""}`;
      return NextResponse.json({ reply, offline: false, model: "publish", mode: "publish" });
    }
  }

  // Morning Digest (Step 4 hook, text-only): "good morning" / "subah ki
  // briefing" — built from on-device facts only, no provider, no key,
  // works even offline. Google Calendar / Gmail triage is owner-only
  // later; this digest never invents a meeting or an email.
  if (lastUser && detectUltronIntent(lastUser.content) === "digest") {
    const digest = buildMorningDigest({
      name: body.name,
      locale,
      memories: (body.memories ?? [])
        .filter((m) => m?.key && m?.value)
        .map((m) => ({ key: m.key as string, value: m.value as string })),
      // Self-Research: fresh topic findings from this device ride
      // into the digest; kids mode never carries research updates.
      ...(normalizeAudienceMode(body.audienceMode) !== "kids" &&
      Array.isArray(body.researchUpdates) &&
      body.researchUpdates.length
        ? { researchUpdates: body.researchUpdates.slice(0, 4).map(String) }
        : {}),
    });
    return NextResponse.json({ reply: digest, offline: false, model: "digest", mode: "digest" });
  }

  // Stocks (FIX, live failure 2026-12-10): previously there was NO
  // stock branch at all — "Reliance ka share kaisa hai?" fell to the
  // simple 1-turn path with no tool and no disclaimer. Now every
  // stock question goes through stockInfo first, and the disclaimer
  // is appended server-side on EVERY reply, including failures
  // (market closed / search down). No provider key needed — this
  // branch works on free web search alone, like the digest.
  if (lastUser && isStockQuestion) {
    const stock = await stockInfo(lastUser.content);
    if (stock.ok) {
      const reply = ensureStockDisclaimer(
        locale === "hi"
          ? `Ye rahi share ki jaankari:\n${stock.text}`
          : `Here is the market information:\n${stock.text}`,
        locale,
      );
      return NextResponse.json({
        reply,
        offline: false,
        model: "stock_info",
        mode: "stocks",
        toolsUsed: ["stock_info"],
      });
    }
    const failReply = ensureStockDisclaimer(
      locale === "hi"
        ? "Sanni, is share/market ki taaza jaankari abhi nahi mil payi — market band ho sakta hai ya search nahi chal rahi. Main koi daam man se nahi bana rahi hoon."
        : "I could not get fresh information on this share/market right now — the market may be closed or the search is not working. I am not inventing any price.",
      locale,
    );
    return NextResponse.json({
      reply: failReply,
      offline: false,
      model: "stock_info",
      mode: "stocks",
      toolsUsed: ["stock_info"],
    });
  }

  // Code assistant (Step 8, owner-only, sandboxed) — local cases
  // answer here with NO provider key: run a safe snippet, explain
  // pasted code statically, or return a built-in template. Write /
  // fix / deep-explain fall through to the model below (with the
  // code instruction in the system prompt) when a key exists.
  if (lastUser && codeIntent) {
    const hasKey = Boolean(process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY || process.env.GEMINI_API_KEY);
    if (codeIntent.kind === "run") {
      if (!codeIntent.code) {
        return NextResponse.json({
          reply:
            locale === "hi"
              ? "Code chalane ke liye code bhi bhej do — ```python ... ``` me likh kar bhejo, main safe sandbox me chala kar output dikha dungi."
              : "Send the code too, in a ```python ... ``` block, and I'll run it in the safe sandbox and show the output.",
          offline: false,
          model: "code-sandbox",
          mode: "code",
        });
      }
      const safety = checkCodeSafety(codeIntent.code);
      if (!safety.safe) {
        return NextResponse.json({ reply: unsafeCodeReply(locale, safety.reason ?? "unsafe"), offline: false, model: "code-sandbox", mode: "code" });
      }
      const run = runSafeSnippetWithRepair(codeIntent.code, codeIntent.language);
      if (run.ok) {
        return NextResponse.json({
          reply:
            locale === "hi"
              ? `✅ Code chal gaya (safe sandbox)${run.repaired ? ` — pehle chhoti galti theek ki: ${run.repairNote}` : ""}:\n\`\`\`\n${run.output || "(koi output nahi)"}\n\`\`\``
              : `✅ Code ran (safe sandbox)${run.repaired ? ` — after a small repair: ${run.repairNote}` : ""}:\n\`\`\`\n${run.output || "(no output)"}\n\`\`\``,
          offline: false,
          model: "code-sandbox",
          mode: "code",
        });
      }
      const runFail =
        run.detail === "unsafe"
          ? unsafeCodeReply(locale, "unsafe code")
          : run.detail === "too-long"
            ? locale === "hi"
              ? "Ye code sandbox ke liye bahut bada hai (max 50 lines / 2000 characters) — chhota karke bhejo."
              : "This code is too big for the sandbox (max 50 lines / 2000 characters) — send a smaller piece."
            : run.detail === "unsupported"
              ? locale === "hi"
                ? `Ye code sandbox me nahi chal sakta — mera sandbox sirf simple cheezein chalata hai (print, hisab, variable, range loop). ${run.output ? `Wajah: ${run.output}` : "Isme import / file / network wali line hai."} Code likhna / samjhana ho to batao, wo kar dungi.`
                : `This code can't run in the sandbox — it only runs simple things (print, maths, variables, range loops). ${run.output ? `Reason: ${run.output}` : "It has an import / file / network line."} Ask me to write or explain it instead.`
              : locale === "hi"
                ? `Code chala nahi — ${run.output || "kuch gadbad hui"}.`
                : `The code did not run — ${run.output || "something went wrong"}.`;
      return NextResponse.json({ reply: runFail, offline: false, model: "code-sandbox", mode: "code" });
    }
    if (!hasKey) {
      if (codeIntent.kind === "explain" && codeIntent.code) {
        return NextResponse.json({
          reply: staticExplain(codeIntent.code, codeIntent.language, locale),
          offline: false,
          model: "code-sandbox",
          mode: "code",
        });
      }
      if (codeIntent.kind === "write") {
        const tpl = templateFor(codeIntent.task, codeIntent.language);
        if (tpl) {
          return NextResponse.json({
            reply:
              locale === "hi"
                ? `Ye lo, ${tpl.title} ka code (${codeIntent.language}):\n\`\`\`${codeIntent.language}\n${tpl.code}\n\`\`\`\nYe code poora hai — copy karke chala sakte ho.`
                : `Here is the ${tpl.title} code (${codeIntent.language}):\n\`\`\`${codeIntent.language}\n${tpl.code}\n\`\`\`\nThis code is complete — copy it and run it.`,
            offline: false,
            model: "code-sandbox",
            mode: "code",
          });
        }
      }
      return NextResponse.json({ reply: offlineReply(errorLocale), offline: true, mode: "code" });
    }
    // Provider key exists — the model writes / fixes / explains below.
    codeSystemExtra = codeSystemInstruction(codeIntent.language, codeIntent.kind, locale);
  }

  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!groqKey && !openRouterKey && !geminiKey) {
    return NextResponse.json({ reply: offlineReply(errorLocale), offline: true });
  }

  // Short by default; detailed (structured, research-style) when the user
  // asked for it — either flagged by the client or detected here.
  // CALL MODE (2026-12-11): a phone call is not an essay — detailed
  // answers are forced off, so a research-style reply never fights
  // the 1–2 sentence call instruction in the system prompt.
  const callMode = body.callMode === true;
  const detailed =
    !callMode && (body.detailed === true || (lastUser ? isDetailedRequest(lastUser.content) : false));
  const tone = body.tone === "playful" || body.tone === "calm" ? body.tone : "warm";
  // Audience mode (kids / student / young / professional / senior) —
  // kids mode swaps the whole persona for the kids-safe one AND drops
  // memories from the prompt (a child's details are never collected
  // or remembered).
  const audienceMode = normalizeAudienceMode(body.audienceMode);
  const promptMemories =
    audienceMode === "kids"
      ? []
      : (body.memories ?? [])
          .filter((m) => m?.key && m?.value)
          .map((m) => ({ key: m.key as string, value: m.value as string }));
  const system = systemPromptFor(locale, {
    name: body.name,
    assistantName: body.assistantName,
    memories: promptMemories,
    detailed,
    tone,
    vision: audienceMode === "kids" ? undefined : body.vision?.trim().slice(0, 1500),
    audienceMode,
    callMode,
  });
  // Step 3 persona files (OpenJarvis SOUL.md / USER.md / MEMORY.md
  // pattern): the same facts, restated as a short structured block so
  // the model treats them as identity, not just a list. The server
  // stores nothing — this block lives only inside this one request.
  // Kids mode gets no persona block (no memory injection for a child).
  const personaBlock =
    audienceMode === "kids"
      ? ""
      : buildPersonaBlock({
          name: body.name,
          assistantName: body.assistantName,
          locale: personaLocale(locale),
          tone,
          memories: promptMemories,
        });
  const systemWithPersona = `${system}\n\n${personaBlock}${codeSystemExtra ? `\n\n${codeSystemExtra}` : ""}`;
  const history = incoming.slice(-CHAT_CONFIG.maxMessagesSent);
  // Code answers get the detailed budget — a half-finished code block
  // is worse than a long answer.
  // Galti-Free routing (2026-12-15, lib/task-routing.ts): kaam ke
  // hisaab se tier — fast chhota kaam, hard coding/research/maths
  // (cold temperature, detailed budget), standard roz ki baat.
  // Engine wahi: Gemini main → Groq backup → OpenRouter free.
  const taskRoute = classifyTask(lastUser?.content ?? "", {
    codeIntent: Boolean(codeIntent),
    detailed,
    callMode,
    hasVision: Boolean(body.vision?.trim()),
  });
  const maxTokens = taskRoute.budget === "detailed" ? MAX_TOKENS_DETAILED : MAX_TOKENS_SHORT;
  const chatTemperature = taskRoute.temperature;

  // Language of this turn, detected from the user's own words — not
  // hard-coded to Hindi/English. The UI locale stays hi/en; this only
  // decides the reply language. For languages outside hi/en (and for
  // Roman Hinglish), the simple path gets the same instruction.
  const detected = lastUser ? detectChatLanguage(lastUser.content) : detectChatLanguage("");
  // Research memory recall: past findings the device matched to
  // this message — she answers "pichli research yaad hai?" from
  // real saved findings + real paper citations, never invented.
  const recalledResearch =
    audienceMode === "kids" ? [] : (body.researchMemories ?? []).slice(0, 3);
  const researchBlock = recalledResearch.length
    ? `\n\nPast research you already did with this user (this device's research memory — recall it warmly when asked, cite the same real papers, invent no new findings or citations):\n` +
      recalledResearch
        .map(
          (m) =>
            `- Earlier research "${m.question}": ${m.summary}` +
            (m.papers?.length
              ? ` Papers: ${m.papers.map((pp) => `${pp.title}${pp.year ? ` (${pp.year})` : ""} — ${pp.url}`).join("; ")}`
              : ""),
        )
        .join("\n")
    : "";
  const visualInstruction = visualExpertInstruction(visualClassification);
  // Zaara-bhasha fun mode — only when the device says it is ON,
  // and NEVER for safety/medical/red-flag/outreach turns: those
  // always stay in the user's plain language (112 readable).
  const conlangBlocked =
    !lastUser ||
    detectEmergency(lastUser.content).emergency ||
    isPrescriptionRequest(lastUser.content) ||
    detectMedicalIntent(lastUser.content).kind !== "none" ||
    /\b(scientist|icmr|aiims|tata memorial|csir|drdo|outreach|email bhejo|proposal bhejo)\b/i.test(lastUser.content);
  const conlangBlock =
    body.conlangMode && !conlangBlocked
      ? `\n\n${conlangModeInstruction((body.conlangDictionary ?? []).slice(0, 60))}`
      : "";
  // Rolling Summary Buffer (audit fix 2026-12-14): facts from
  // messages older than the recent window (error codes, stated
  // facts) ride along extractively — no extra model call, no
  // server storage, never for kids.
  const rollingSummary =
    audienceMode === "kids"
      ? ""
      : buildRollingSummary(incoming, CHAT_CONFIG.maxMessagesSent);
  const systemForChat =
    (detected.code === "en" || detected.code === "hi"
      ? systemWithPersona
      : `${systemWithPersona}\n${languageInstruction(detected)}`) +
    (rollingSummary ? `\n\n${rollingSummary}` : "") +
    researchBlock +
    conlangBlock +
    (visualInstruction ? `\n\n${visualInstruction}` : "");

  // 0a) Deep Research (Step 2) — multi-hop research with real
  // citations, low temperature (0.3). Runs before the orchestrator:
  // a research question gets cited sources, not just a tool-loop
  // answer. If no source is found, it falls through to the
  // orchestrator/simple path with an honest reply — never a fake
  // citation.
  if (lastUser && body.orchestrator !== false && needsDeepResearch(lastUser.content) && (groqKey || openRouterKey || geminiKey) && elapsedMs() < 15000) {
    // Shared research model call (Groq → OpenRouter, temp 0.3) — the
    // same adapter the worker system uses.
    const researchCallModel = buildResearchCallModel();
    if (!researchCallModel) {
      // No provider key after all — fall through to the orchestrator.
    } else {
    const research = await runDeepResearch({
      question: lastUser.content,
      detected,
      callModel: researchCallModel,
    });
    if (research.ok && research.reply) {
      // Truncation fix: a long research answer cut at the token limit
      // is continued here instead of shown half-finished.
      const finished = await finishLongReply(
        applyReplyPolish(ensureCitations(stripStageDirections(research.reply), research.sources)),
        false,
        history,
        locale,
      );
      return NextResponse.json({
        // FIX (live failure 2026-12-10): enforce citations server-side
        // — even if the model dropped [1]/[2] or the Sources list, the
        // reply leaves here with the real Sources list attached.
        reply: finished.reply,
        offline: false,
        model: groqKey ? CHAT_CONFIG.model : OPENROUTER_CONFIG.model,
        mode: "deep-research",
        turns: research.hops,
        toolsUsed: ["web_search"],
        language: detected.code,
        sources: research.sources.map((s) => ({ title: s.title, url: s.url })),
        hops: research.hops,
        ...(finished.truncated ? { truncated: true, canContinue: true } : {}),
      });
    }
    // No sources / final call failed — fall through to orchestrator.
    }
  }

  // 0) Orchestrator tool loop (Step 1) — only for questions that need
  // a tool (maths, memory, web, research). Simple chat skips it and
  // takes the 1-turn path below, to save tokens. If the loop fails,
  // it falls through to the normal provider waterfall — the user
  // still gets an answer, never an orchestrator error.
  if (lastUser && body.orchestrator !== false && needsOrchestrator(lastUser.content, detailed) && (groqKey || openRouterKey) && elapsedMs() < 20000) {
    let orchestratorModel = CHAT_CONFIG.model;
    const callModel = async (
      messages: ModelMessage[],
      tools: ToolDefinition[],
    ): Promise<ModelCallResult> => {
      if (groqKey) {
        const groqResult = await callProviderWithTools(
          { label: "groq", apiUrl: CHAT_CONFIG.apiUrl, apiKey: groqKey, model: CHAT_CONFIG.model, timeoutMs: CHAT_CONFIG.timeoutMs },
          messages,
          tools,
          maxTokens,
        );
        if (groqResult.ok) {
          orchestratorModel = CHAT_CONFIG.model;
          return groqResult;
        }
      }
      if (openRouterKey) {
        const openRouterResult = await callProviderWithTools(
          {
            label: "openrouter",
            apiUrl: OPENROUTER_CONFIG.apiUrl,
            apiKey: openRouterKey,
            model: OPENROUTER_CONFIG.model,
            timeoutMs: OPENROUTER_CONFIG.timeoutMs,
            extraHeaders: { "HTTP-Referer": SITE_URL, "X-Title": "Zaara" },
          },
          messages,
          tools,
          maxTokens,
        );
        if (openRouterResult.ok) {
          orchestratorModel = OPENROUTER_CONFIG.model;
          return openRouterResult;
        }
        return openRouterResult;
      }
      return { ok: false, retryable: true, detail: "orchestrator:no-provider" };
    };

    const orch = await runOrchestrator({
      system: systemWithPersona,
      history,
      memories: promptMemories,
      detected,
      maxTokens,
      callModel,
      // Same-origin base so open_page calls the /api/browse route.
      browseBaseUrl: new URL(req.url).origin,
      // The user's own Gmail token — skills (calendar/email/drive)
      // use it only when the orchestrator calls run_skill.
      ...(body.gmailToken ? { gmailToken: body.gmailToken } : {}),
      ...(body.gmailToken
        ? {
            gmailConnection: {
              accessToken: body.gmailToken,
              email: "",
              expiresAt: 0,
              scopes: body.gmailScopes ?? "",
            },
          }
        : {}),
    });
    if (orch.ok && orch.reply) {
      const finished = await finishLongReply(
        applyReplyPolish(stripStageDirections(orch.reply)),
        Boolean(orch.truncated),
        history,
        locale,
      );
      return NextResponse.json({
        reply: finished.reply,
        offline: false,
        model: orchestratorModel,
        mode: codeIntent ? "code" : "orchestrator",
        turns: orch.turns,
        toolsUsed: orch.toolsUsed,
        language: detected.code,
        ...(orch.pagePreview ? { pagePreview: orch.pagePreview } : {}),
        ...(finished.truncated ? { truncated: true, canContinue: true } : {}),
      });
    }
    // Loop failed — fall through to the simple provider waterfall.
  }

  // 0b) Streaming — only the simple 1-turn path, only when the client
  // asked (body.stream) and can render tokens as they arrive. Every
  // branch above already returned, so a streamed turn is always a
  // plain chat turn. If no provider can start streaming, fall through
  // to the JSON waterfall, which answers with the honest busy/offline
  // reply instead of an empty stream.
  if (body.stream === true) {
    const stream = await streamSimpleReply(
      systemForChat,
      history,
      maxTokens,
      isStockQuestion,
      locale,
      medicalIntent.isMedical || shouldShowDoctorVisitCard(incoming) ? medicalLocale : null,
      shouldShowDoctorVisitCard(incoming)
        ? buildDoctorVisitCard(medicalLocale, {
            symptoms:
              incoming.find(
                (m) => m.role === "user" && isPatientQuery(m.content),
              )?.content ?? lastUser?.content ?? "",
            timeline: lastUser?.content,
          })
        : null,
      chatTemperature,
      taskRoute.tier,
    );
    if (stream) {
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }
  }

  // Shorter finished answer beats a dead connection: past ~42s,
  // skip the continuation pass and deliver what we have.
  const maybeFinish = async (reply: string, truncated: boolean) =>
    elapsedMs() > 42000
      ? { reply, truncated }
      : finishLongReply(reply, truncated, history, locale);

  // Provider waterfall in task-route order (Galti-Free 2026-12-15):
  // standard/hard Gemini main → Groq backup → OpenRouter free;
  // fast Groq → Gemini → OpenRouter. Retry+backoff per provider,
  // deadline-budgeted; quota (429) falls to the next engine.
  const providerDetails: string[] = [];
  const providerCalls: Record<
    string,
    { key?: string; model: string; call: (attempt: number) => Promise<GroqResult> }
  > = {
    gemini: {
      key: geminiKey,
      model: GEMINI_CONFIG.model,
      call: () => callGeminiOnce(geminiKey as string, systemForChat, history, maxTokens, chatTemperature),
    },
    groq: {
      key: groqKey,
      model: CHAT_CONFIG.model,
      call: (attempt) =>
        callGroqOnce(groqKey as string, systemForChat, history, maxTokens, attempt, chatTemperature),
    },
    openrouter: {
      key: openRouterKey,
      model: OPENROUTER_CONFIG.model,
      call: (attempt) =>
        callOpenRouterOnce(openRouterKey as string, systemForChat, history, maxTokens, attempt, chatTemperature),
    },
  };
  for (const providerId of taskRoute.providerOrder) {
    const provider = providerCalls[providerId];
    if (!provider.key) continue;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      const result = await provider.call(attempt);
      if (result.ok) {
        const finished = await maybeFinish(
          applyReplyPolish(stripStageDirections(result.reply)),
          Boolean(result.truncated),
        );
        return NextResponse.json({
          reply: finished.reply,
          offline: false,
          model: provider.model,
          route: taskRoute.tier,
          ...(codeIntent ? { mode: "code" } : {}),
          ...(finished.truncated ? { truncated: true, canContinue: true } : {}),
        });
      }
      if (result.detail) providerDetails.push(result.detail);
      if (!result.retryable || attempt === RETRY_DELAYS_MS.length || elapsedMs() > 32000) {
        break;
      }
      const delay =
        "delayMs" in result && typeof result.delayMs === "number"
          ? result.delayMs
          : RETRY_DELAYS_MS[attempt];
      await sleep(delay);
    }
  }

  // All providers failed (or no usable key): honest, calm fallback.
  // The detail names the failing provider(s) so a failed reply can be diagnosed.
  return NextResponse.json({
    reply: busyReply(errorLocale),
    offline: true,
    detail: providerDetails.join(" ") || "no-keys",
  });
}
