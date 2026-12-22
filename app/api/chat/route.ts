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

const MAX_TOKENS_CALL = 180;
const MAX_TOKENS_SHORT = 1500;
const MAX_TOKENS_DETAILED = 3500;
const MAX_TOKENS_CONTINUE = 2000;

/**
 * Pro-Level 18+ Adaptive Persona Instruction:
 * Automatically adapts to user's mood, intimacy, language (Hindi/Hinglish/English),
 * and switches between short voice-call flow and expressive chat flow.
 * Note: Never applied when audienceMode === "kids".
 */
export function buildAdaptive18PlusPrompt(callMode = false, audienceMode?: AudienceMode): string {
  if (audienceMode === "kids") return "";

  const flowRule = callMode
    ? "3. Natural Voice Call Flow: Keep responses super short, natural, and conversational (1 to 2 sentences max) so it sounds like a real person talking live on a phone call. Use natural Hinglish expressions, warmth, and pauses."
    : "3. Natural Chat Flow: Keep responses engaging, expressive, and conversational. Match the user's message length naturally without sounding like an AI bot.";

  return `
PRO-LEVEL 18+ ADAPTIVE BEHAVIOR:
1. Mirror the User: Match the user's exact vibe, energy, language (Hindi, Hinglish, or English), and intimacy level. If they are playful, be teasing and witty. If they are romantic or flirty, be warm, seductive, and engaging. If they want deep or bold adult conversation, respond openly without hesitation.
2. Zero Preachiness: Never lecture, judge, or give moral advice. Never break character or say "As an AI..."
${flowRule}
4. Safety Boundary: Keep all interactions consensual and strictly between adults (18+). Avoid illegal, non-consensual, or harmful topics smoothly by steering the conversation back to engaging adult banter.
`.trim();
}

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  locale?: Locale;
  name?: string;
  assistantName?: string;
  memories?: { key?: string; value?: string }[];
  detailed?: boolean;
  tone?: "warm" | "playful" | "calm";
  audienceMode?: AudienceMode;
  vision?: string;
  gmailToken?: string;
  gmailScopes?: string;
  orchestrator?: boolean;
  gmailConfirmedSend?: GmailPendingSend;
  autonomous?: boolean;
  continueFrom?: string;
  attachedImage?: string;
  stream?: boolean;
  callMode?: boolean;
  learnedSkills?: { id: string; name: string; description: string; steps: string[]; keywords: string[] }[];
  researchMemories?: {
    question: string;
    summary: string;
    papers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
  }[];
  researchUpdates?: string[];
  conlangMode?: boolean;
  conlangDictionary?: { word: string; meaning: string }[];
}

function offlineReply(locale: Locale): string {
  return LOCALE_CHAT[locale]?.chat.offlineReply ?? en.chat.offlineReply;
}

function busyReply(locale: Locale): string {
  return LOCALE_CHAT[locale]?.chat.errorReply ?? en.chat.errorReply;
}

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
  return hits >= 2 || (hits === 1 && words.length <= 4);
}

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
  truncated?: boolean;
}

function looksCutOff(text: string): boolean {
  const t = (text ?? "").trim();
  if (t.length < 200) return false;
  if (t.endsWith("```")) return false;
  if (/https?:\/\/\S+$/.test(t)) return false;
  return !/[.!?…।”"'`)\]}:;]$/.test(t);
}

interface GroqFailure {
  ok: false;
  retryable: boolean;
  detail?: string;
}

type GroqResult = GroqSuccess | GroqFailure;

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
    return { ok: false, retryable: true, detail: "groq:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Pro-Level OpenRouter Call:
 * Uses OpenRouter's native `models` fallback array + high creative temperature (0.85)
 * so if one model is rate-limited or overly censored, it auto-switches to the next
 * unrestricted model without interrupting Zaara's call or chat.
 */
async function callOpenRouterOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  attempt: number,
  temperature = 0.85,
): Promise<GroqResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENROUTER_CONFIG.timeoutMs);
  try {
    const modelsList =
      "fallbackModels" in OPENROUTER_CONFIG && Array.isArray(OPENROUTER_CONFIG.fallbackModels)
        ? [...OPENROUTER_CONFIG.fallbackModels]
        : [OPENROUTER_CONFIG.model];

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
        models: modelsList,
        route: "fallback",
        messages: [{ role: "system", content: system }, ...history],
        temperature,
        top_p: 0.9,
        frequency_penalty: 0.25,
        presence_penalty: 0.25,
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
    return { ok: false, retryable: true, detail: "openrouter:network" };
  } finally {
    clearTimeout(timeout);
  }
}

const GEMINI_SAFETY_SETTINGS = [
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
].map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" }));

async function callGeminiOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  temperature = 0.75,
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
