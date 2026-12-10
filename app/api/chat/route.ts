import { NextRequest, NextResponse } from "next/server";
import { CHAT_CONFIG, GEMINI_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "@/lib/config";
import { isDetailedRequest, stripStageDirections, systemPromptFor } from "@/lib/persona";
import { buildPersonaBlock } from "@/lib/persona-files";
import { detectChatLanguage, languageInstruction, needsOrchestrator, runOrchestrator } from "@/lib/orchestrator";
import { ensureCitations, needsDeepResearch, runDeepResearch } from "@/lib/research";
import { buildMorningDigest, detectUltronIntent, ensureStockDisclaimer } from "@/lib/ultron";
import { stockInfo } from "@/lib/tools";
import { buildContentPack, buildChannelSummary, detectAnalyticsIntent, detectContentIntent, formatContentPack } from "@/lib/content";
import { detectPublishIntent, instagramStatus, youtubeStatus } from "@/lib/publish";
import { canAutonomousAction } from "@/lib/autonomous";
import type { ModelCallResult, ModelMessage, ToolDefinition } from "@/lib/orchestrator";
import { checkSafetyDetail, emergencyReply, medicalReply, selfHarmReply, supportReply } from "@/lib/safety";
import { handleGmailChat } from "@/lib/gmail-actions";
import { generateImage, wantsImage } from "@/lib/image-gen";
import type { GmailPendingSend } from "@/lib/gmail";
import { looksLikeHindi } from "@/lib/utils";
import hi from "@/locales/hi.json";
import en from "@/locales/en.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Image generation is slow — allow the full Vercel Hobby window. */
export const maxDuration = 60;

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
  /** The name this user gave her in chat — she answers to it. */
  assistantName?: string;
  /** Long-term memories from earlier chats (this device only). */
  memories?: { key?: string; value?: string }[];
  detailed?: boolean;
  /** How Zaara talks — picked in Settings, "Personality & Tone". */
  tone?: "warm" | "playful" | "calm";
  /** What Zaara can see through the call camera right now, if any. */
  vision?: string;
  /** The user's own Gmail access token (from their device), if connected. */
  gmailToken?: string;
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
      return { ok: false, retryable, delayMs: delay, detail: `groq:${res.status}` } as GroqFailure & { delayMs: number };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, retryable: false, detail: "groq:empty" };
    return { ok: true, reply };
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
        temperature: 0.7,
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
      choices?: { message?: { content?: string } }[];
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, retryable: false, detail: "openrouter:empty" };
    return { ok: true, reply };
  } catch {
    // Network error / timeout: retryable — the service may just be slow.
    return { ok: false, retryable: true, detail: "openrouter:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/** One Gemini call (generateContent) with its own 25s timeout. */
async function callGeminiOnce(
  apiKey: string,
  system: string,
  history: IncomingMessage[],
  maxTokens: number,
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
          generationConfig: { temperature: 0.7, maxOutputTokens: maxTokens },
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      return { ok: false, retryable: RETRYABLE_STATUS.has(res.status), detail: `gemini:${res.status}` };
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const reply = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!reply) return { ok: false, retryable: false, detail: "gemini:empty" };
    return { ok: true, reply };
  } catch {
    return { ok: false, retryable: true, detail: "gemini:network" };
  } finally {
    clearTimeout(timeout);
  }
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
 * POST /api/chat — Zaara's brain.
 * Provider order: Groq first (if GROQ_API_KEY is set), then OpenRouter
 * (if OPENROUTER_API_KEY is set), then Gemini backup (if GEMINI_API_KEY
 * is set), then an honest offline reply.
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

  // Language: explicit locale wins; otherwise detect from the user's words
  // (Devanagari via looksLikeHindi, Roman Hinglish via word list).
  const locale: "hi" | "en" =
    body.locale === "hi" || body.locale === "en"
      ? body.locale
      : lastUser
        ? detectLocale(lastUser.content)
        : "en";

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

  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!groqKey && !openRouterKey && !geminiKey) {
    return NextResponse.json({ reply: offlineReply(locale), offline: true });
  }

  // Short by default; detailed (structured, research-style) when the user
  // asked for it — either flagged by the client or detected here.
  const detailed =
    body.detailed === true || (lastUser ? isDetailedRequest(lastUser.content) : false);
  const tone = body.tone === "playful" || body.tone === "calm" ? body.tone : "warm";
  const system = systemPromptFor(locale, {
    name: body.name,
    assistantName: body.assistantName,
    memories: (body.memories ?? [])
      .filter((m) => m?.key && m?.value)
      .map((m) => ({ key: m.key as string, value: m.value as string })),
    detailed,
    tone,
    vision: body.vision?.trim().slice(0, 500),
  });
  // Step 3 persona files (OpenJarvis SOUL.md / USER.md / MEMORY.md
  // pattern): the same facts, restated as a short structured block so
  // the model treats them as identity, not just a list. The server
  // stores nothing — this block lives only inside this one request.
  const personaBlock = buildPersonaBlock({
    name: body.name,
    assistantName: body.assistantName,
    locale,
    tone,
    memories: (body.memories ?? [])
      .filter((m) => m?.key && m?.value)
      .map((m) => ({ key: m.key as string, value: m.value as string })),
  });
  const systemWithPersona = `${system}\n\n${personaBlock}`;
  const history = incoming.slice(-CHAT_CONFIG.maxMessagesSent);
  const maxTokens = detailed ? MAX_TOKENS_DETAILED : MAX_TOKENS_SHORT;

  // Language of this turn, detected from the user's own words — not
  // hard-coded to Hindi/English. The UI locale stays hi/en; this only
  // decides the reply language. For languages outside hi/en (and for
  // Roman Hinglish), the simple path gets the same instruction.
  const detected = lastUser ? detectChatLanguage(lastUser.content) : detectChatLanguage("");
  const systemForChat =
    detected.code === "en" || detected.code === "hi"
      ? systemWithPersona
      : `${systemWithPersona}\n${languageInstruction(detected)}`;

  // 0a) Deep Research (Step 2) — multi-hop research with real
  // citations, low temperature (0.3). Runs before the orchestrator:
  // a research question gets cited sources, not just a tool-loop
  // answer. If no source is found, it falls through to the
  // orchestrator/simple path with an honest reply — never a fake
  // citation.
  if (lastUser && body.orchestrator !== false && needsDeepResearch(lastUser.content) && (groqKey || openRouterKey)) {
    const researchCallModel = async (
      messages: ModelMessage[],
      tools: ToolDefinition[],
    ): Promise<ModelCallResult> => {
      const researchMaxTokens = MAX_TOKENS_DETAILED;
      if (groqKey) {
        const r = await callProviderWithTools(
          { label: "groq", apiUrl: CHAT_CONFIG.apiUrl, apiKey: groqKey, model: CHAT_CONFIG.model, timeoutMs: CHAT_CONFIG.timeoutMs },
          messages,
          tools,
          researchMaxTokens,
          0.3,
        );
        if (r.ok) return r;
      }
      if (openRouterKey) {
        return callProviderWithTools(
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
          researchMaxTokens,
          0.3,
        );
      }
      return { ok: false, retryable: true, detail: "research:no-provider" };
    };
    const research = await runDeepResearch({
      question: lastUser.content,
      detected,
      callModel: researchCallModel,
    });
    if (research.ok && research.reply) {
      return NextResponse.json({
        // FIX (live failure 2026-12-10): enforce citations server-side
        // — even if the model dropped [1]/[2] or the Sources list, the
        // reply leaves here with the real Sources list attached.
        reply: ensureCitations(stripStageDirections(research.reply), research.sources),
        offline: false,
        model: groqKey ? CHAT_CONFIG.model : OPENROUTER_CONFIG.model,
        mode: "deep-research",
        turns: research.hops,
        toolsUsed: ["web_search"],
        language: detected.code,
        sources: research.sources.map((s) => ({ title: s.title, url: s.url })),
        hops: research.hops,
      });
    }
    // No sources / final call failed — fall through to orchestrator.
  }

  // 0) Orchestrator tool loop (Step 1) — only for questions that need
  // a tool (maths, memory, web, research). Simple chat skips it and
  // takes the 1-turn path below, to save tokens. If the loop fails,
  // it falls through to the normal provider waterfall — the user
  // still gets an answer, never an orchestrator error.
  if (lastUser && body.orchestrator !== false && needsOrchestrator(lastUser.content, detailed) && (groqKey || openRouterKey)) {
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
      memories: (body.memories ?? [])
        .filter((m) => m?.key && m?.value)
        .map((m) => ({ key: m.key as string, value: m.value as string })),
      detected,
      maxTokens,
      callModel,
    });
    if (orch.ok && orch.reply) {
      return NextResponse.json({
        reply: applyStockDisclaimer(stripStageDirections(orch.reply)),
        offline: false,
        model: orchestratorModel,
        mode: "orchestrator",
        turns: orch.turns,
        toolsUsed: orch.toolsUsed,
        language: detected.code,
        ...(orch.truncated ? { truncated: true } : {}),
      });
    }
    // Loop failed — fall through to the simple provider waterfall.
  }

  // 1) Groq first, with retry + backoff.
  const providerDetails: string[] = [];
  if (groqKey) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      const result = await callGroqOnce(groqKey, systemForChat, history, maxTokens, attempt);
      if (result.ok) {
        return NextResponse.json({ reply: applyStockDisclaimer(stripStageDirections(result.reply)), offline: false, model: CHAT_CONFIG.model });
      }
      if (result.detail) providerDetails.push(result.detail);
      if (!result.retryable || attempt === RETRY_DELAYS_MS.length) {
        break;
      }
      const delay =
        "delayMs" in result && typeof result.delayMs === "number"
          ? result.delayMs
          : RETRY_DELAYS_MS[attempt];
      await sleep(delay);
    }
  }

  // 2) OpenRouter next — SANNI's key (2026-12-08). This is the model that
  // can talk romance freely where Gemini's filter refuses.
  if (openRouterKey) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      const result = await callOpenRouterOnce(openRouterKey, systemForChat, history, maxTokens, attempt);
      if (result.ok) {
        return NextResponse.json({
          reply: applyStockDisclaimer(stripStageDirections(result.reply)),
          offline: false,
          model: OPENROUTER_CONFIG.model,
        });
      }
      if (result.detail) providerDetails.push(result.detail);
      if (!result.retryable || attempt === RETRY_DELAYS_MS.length) {
        break;
      }
      const delay =
        "delayMs" in result && typeof result.delayMs === "number"
          ? result.delayMs
          : RETRY_DELAYS_MS[attempt];
      await sleep(delay);
    }
  }

  // 3) Gemini backup — e.g. when Groq signup is blocked or Groq stays down.
  if (geminiKey) {
    const geminiResult = await callGeminiOnce(geminiKey, systemForChat, history, maxTokens);
    if (geminiResult.ok) {
      return NextResponse.json({
        reply: applyStockDisclaimer(stripStageDirections(geminiResult.reply)),
        offline: false,
        model: GEMINI_CONFIG.model,
      });
    }
    if (geminiResult.detail) providerDetails.push(geminiResult.detail);
  }

  // All providers failed (or no usable key): honest, calm fallback.
  // The detail names the failing provider(s) so a failed reply can be diagnosed.
  return NextResponse.json({
    reply: busyReply(locale),
    offline: true,
    detail: providerDetails.join(" ") || "no-keys",
  });
}
