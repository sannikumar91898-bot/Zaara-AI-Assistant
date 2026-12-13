import { NextRequest, NextResponse } from "next/server";
import {
  AI_CONVERSATION_ENGINE_LABELS,
  AI_CONVERSATION_PARTNER_NAME,
  aiConversationEngineFallbacks,
  aiConversationScriptPure,
  aiConversationScriptRule,
  buildAiConversationPrompt,
  cleanAiConversationReply,
  normalizeAiConversationRequest,
  planAiConversationEngines,
  stripForeignScript,
  type AiConversationEngineId,
  type AiConversationSpeaker,
} from "@/lib/ai-conversation";
import { CHAT_CONFIG, GEMINI_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "@/lib/config";
import { rateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * /api/ai-conversation — Zaara ⇄ Noor AI-to-AI conversation.
 *
 * Engines (SANNI's ask: "Gemini ye sab se, dono ko ek saath laao"):
 * Zaara runs on Gemini; Noor runs on a DIFFERENT free engine — Groq
 * Free first, then OpenRouter free — when those server keys exist.
 * With only one key connected both share it and the response/UI say
 * "same engine" honestly; the actual engine used is returned on
 * every turn. Key values never leave the server.
 *
 * POST generates exactly ONE turn per request (turn cap 2–12 in
 * lib/ai-conversation, history must match the turn index, rate
 * limited). Script purity: Hindi must be Devanagari only (an Urdu-
 * script leak was seen live), Chinese Han only, etc. An impure
 * reply is retried once with a correction, then foreign-script
 * characters are stripped; a reply still in the wrong script is an
 * honest failure, never shown.
 */

function availableEngines() {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    groq: Boolean(process.env.GROQ_API_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
  };
}

/** GET — which engines are connected (booleans + labels only, no keys). */
export async function GET() {
  const available = availableEngines();
  const plan = planAiConversationEngines(available);
  return NextResponse.json({ ok: true, available, engines: plan });
}

interface EngineResult {
  ok: boolean;
  text: string;
}

async function callGemini(system: string, user: string): Promise<EngineResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, text: "" };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_CONFIG.timeoutMs);
  try {
    const res = await fetch(
      `${GEMINI_CONFIG.apiUrl}/${GEMINI_CONFIG.model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature: 0.85, maxOutputTokens: 400 },
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) return { ok: false, text: "" };
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("")
      .trim();
    return { ok: Boolean(text), text };
  } catch {
    return { ok: false, text: "" };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible(
  engine: "groq" | "openrouter",
  system: string,
  user: string,
): Promise<EngineResult> {
  const key =
    engine === "groq" ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
  if (!key) return { ok: false, text: "" };
  const config = engine === "groq" ? CHAT_CONFIG : OPENROUTER_CONFIG;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const res = await fetch(config.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        ...(engine === "openrouter"
          ? { "HTTP-Referer": SITE_URL, "X-Title": "Zaara" }
          : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.85,
        max_tokens: 400,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, text: "" };
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = (data.choices?.[0]?.message?.content ?? "").trim();
    return { ok: Boolean(text), text };
  } catch {
    return { ok: false, text: "" };
  } finally {
    clearTimeout(timeout);
  }
}

function callEngine(
  engine: AiConversationEngineId,
  system: string,
  user: string,
): Promise<EngineResult> {
  return engine === "gemini"
    ? callGemini(system, user)
    : callOpenAiCompatible(engine, system, user);
}

export async function POST(req: NextRequest) {
  if (rateLimited(req, "ai-conversation", 24, 10 * 60_000)) {
    return NextResponse.json(
      { ok: false, error: "Too many conversation turns — please wait a little." },
      { status: 429 },
    );
  }
  const body = await req.json().catch(() => null);
  const request = normalizeAiConversationRequest(body);
  if (!request) {
    return NextResponse.json(
      { ok: false, error: "That conversation request is not valid." },
      { status: 400 },
    );
  }
  const available = availableEngines();
  const plan = planAiConversationEngines(available);
  if (!plan.zaara || !plan.noor) {
    return NextResponse.json(
      { ok: false, error: "No AI engine is connected on the server yet." },
      { status: 503 },
    );
  }
  const { system, user, speaker, language } =
    buildAiConversationPrompt(request);
  const planned = speaker === "zaara" ? plan.zaara : plan.noor;
  const order = [
    planned,
    ...aiConversationEngineFallbacks(speaker).filter((e) => e !== planned),
  ].filter((e) => available[e]);

  let text = "";
  let usedEngine: AiConversationEngineId | null = null;
  for (const engine of order) {
    const first = await callEngine(engine, system, user);
    if (!first.ok) continue;
    let candidate = cleanAiConversationReply(first.text);
    if (candidate && !aiConversationScriptPure(candidate, language.id)) {
      // One correction retry on the same engine, then strip leaks.
      const retry = await callEngine(
        engine,
        system,
        `${user}\n\nYour last reply used the wrong script. Rewrite it now in ${aiConversationScriptRule(language.id)}. Reply with the corrected line only.`,
      );
      if (retry.ok) {
        const fixed = cleanAiConversationReply(retry.text);
        if (fixed) candidate = fixed;
      }
      if (!aiConversationScriptPure(candidate, language.id)) {
        candidate = stripForeignScript(candidate, language.id);
      }
    }
    if (candidate && aiConversationScriptPure(candidate, language.id)) {
      text = candidate;
      usedEngine = engine;
      break;
    }
    // Wrong-script reply on this engine — try the next engine rather
    // than ever showing Urdu script as "Hindi" (or similar leaks).
  }
  if (!text || !usedEngine) {
    return NextResponse.json(
      { ok: false, error: "The conversation could not continue just now." },
      { status: 502 },
    );
  }
  const speakerName: Record<AiConversationSpeaker, string> = {
    zaara: "Zaara",
    noor: AI_CONVERSATION_PARTNER_NAME,
  };
  return NextResponse.json({
    ok: true,
    turn: {
      speaker,
      name: speakerName[speaker],
      languageId: language.id,
      text,
      engineLabel: AI_CONVERSATION_ENGINE_LABELS[usedEngine],
    },
    engines: plan,
    turnIndex: request.turnIndex,
    maxTurns: request.maxTurns,
    done: request.turnIndex === request.maxTurns - 1,
  });
}
