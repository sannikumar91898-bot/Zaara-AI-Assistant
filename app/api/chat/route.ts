import { NextRequest, NextResponse } from "next/server";
import { CHAT_CONFIG } from "@/lib/config";
import { isDetailedRequest, systemPromptFor } from "@/lib/persona";
import { checkSafetyDetail, emergencyReply, medicalReply, selfHarmReply, supportReply } from "@/lib/safety";
import { looksLikeHindi } from "@/lib/utils";
import hi from "@/locales/hi.json";
import en from "@/locales/en.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Retryable upstream statuses: rate limit / overload / bad gateway. */
const RETRYABLE_STATUS = new Set([429, 500, 502, 503]);
/** Retry waits: 800ms, then 1800ms (max 2 retries). */
const RETRY_DELAYS_MS = [800, 1800];
const MAX_TOKENS_SHORT = 800;
const MAX_TOKENS_DETAILED = 1500;

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  locale?: "hi" | "en";
  name?: string;
  detailed?: boolean;
}

function offlineReply(locale: "hi" | "en"): string {
  return locale === "hi" ? hi.chat.offlineReply : en.chat.offlineReply;
}

/** Calm, honest message when the AI service is busy/overloaded. */
function busyReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Abhi server thoda busy hai, isliye jawab nahi aa paya. Thodi der me phir koshish karein — aapka message surakshit hai."
    : "The service is a little busy right now, so no reply came through. Please try again in a moment — your message is safe.";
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

/** Detect the reply language from the user's own words. */
function detectLocale(text: string): "hi" | "en" {
  return looksLikeHindi(text) || looksLikeRomanHindi(text) ? "hi" : "en";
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
}

interface GroqFailure {
  ok: false;
  retryable: boolean;
}

type GroqResult = GroqSuccess | GroqFailure;

/** One Groq call with its own 25s timeout. Retries happen in the caller. */
async function callGroqOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
  attempt: number,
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
        temperature: 0.7,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Store the delay before the body is consumed, for the retry loop.
      const delay = retryDelayMs(res, attempt);
      const retryable = RETRYABLE_STATUS.has(res.status);
      return { ok: false, retryable, delayMs: delay } as GroqFailure & { delayMs: number };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, retryable: false };
    return { ok: true, reply };
  } catch {
    // Network error / timeout: retryable — the service may just be slow.
    return { ok: false, retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * POST /api/chat — Zaara's brain.
 * With GROQ_API_KEY set: live reply from the free-tier provider, with
 * retry + backoff on 429/502/503.
 * Without it, or when Groq stays down: an honest offline reply
 * (never a fake AI answer, never a claim of being live).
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

  // Language: explicit locale wins; otherwise detect from the user's words
  // (Devanagari via looksLikeHindi, Roman Hinglish via word list).
  const locale: "hi" | "en" =
    body.locale === "hi" || body.locale === "en"
      ? body.locale
      : lastUser
        ? detectLocale(lastUser.content)
        : "en";

  // Sensitive topics are answered locally, with care.
  // Emergency first (112 / hospital, act now), then self-harm (14416),
  // then other medical questions, then everyday distress (gentle support).
  if (lastUser) {
    const check = checkSafetyDetail(lastUser.content);
    if (check.flag === "self-harm") {
      return NextResponse.json({ reply: selfHarmReply(locale), offline: true });
    }
    if (check.urgent) {
      return NextResponse.json({ reply: emergencyReply(locale), offline: true });
    }
    if (check.flag === "medical") {
      return NextResponse.json({ reply: medicalReply(locale), offline: true });
    }
    if (check.needsSupport) {
      return NextResponse.json({ reply: supportReply(locale), offline: true });
    }
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ reply: offlineReply(locale), offline: true });
  }

  // Short by default; detailed (structured, research-style) when the user
  // asked for it — either flagged by the client or detected here.
  const detailed =
    body.detailed === true || (lastUser ? isDetailedRequest(lastUser.content) : false);
  const system = systemPromptFor(locale, { name: body.name, detailed });
  const history = incoming.slice(-CHAT_CONFIG.maxMessagesSent);
  const maxTokens = detailed ? MAX_TOKENS_DETAILED : MAX_TOKENS_SHORT;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const result = await callGroqOnce(apiKey, system, history, maxTokens, attempt);
    if (result.ok) {
      return NextResponse.json({ reply: result.reply, offline: false, model: CHAT_CONFIG.model });
    }
    if (!result.retryable || attempt === RETRY_DELAYS_MS.length) {
      break;
    }
    const delay =
      "delayMs" in result && typeof result.delayMs === "number"
        ? result.delayMs
        : RETRY_DELAYS_MS[attempt];
    await sleep(delay);
  }

  // Groq failed after retries (or failed non-retryably): honest, calm fallback.
  return NextResponse.json({ reply: busyReply(locale), offline: true });
}
