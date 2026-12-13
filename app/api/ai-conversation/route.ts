import { NextRequest, NextResponse } from "next/server";
import {
  AI_CONVERSATION_PARTNER_NAME,
  buildAiConversationPrompt,
  cleanAiConversationReply,
  normalizeAiConversationRequest,
} from "@/lib/ai-conversation";
import { rateLimited } from "@/lib/rate-limit";
import { buildResearchCallModel } from "@/lib/workers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/ai-conversation — exactly ONE turn of the Zaara ⇄ Noor
 * AI-to-AI conversation per request.
 *
 * Cost guards: the agreed turn count is capped (2–12) in
 * lib/ai-conversation, a turn index at/beyond it is refused, history
 * must match the turn index exactly, replies are short, and this
 * route is rate-limited per IP. There is no server-side loop — the
 * client asks for each turn and its Stop button ends everything.
 * Model keys stay in server env (Gemini main, Groq/OpenRouter free
 * backup via buildResearchCallModel). No key = honest failure.
 */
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
  const callModel = buildResearchCallModel(0.85);
  if (!callModel) {
    return NextResponse.json(
      { ok: false, error: "No AI engine is connected on the server yet." },
      { status: 503 },
    );
  }
  const { system, user, speaker, language } =
    buildAiConversationPrompt(request);
  const result = await callModel(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    [],
  );
  const text = result.ok ? cleanAiConversationReply(result.content ?? "") : "";
  if (!text) {
    return NextResponse.json(
      { ok: false, error: "The conversation could not continue just now." },
      { status: 502 },
    );
  }
  return NextResponse.json({
    ok: true,
    turn: {
      speaker,
      name: speaker === "zaara" ? "Zaara" : AI_CONVERSATION_PARTNER_NAME,
      languageId: language.id,
      text,
    },
    turnIndex: request.turnIndex,
    maxTurns: request.maxTurns,
    done: request.turnIndex === request.maxTurns - 1,
  });
}
