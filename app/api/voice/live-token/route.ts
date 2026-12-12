import { NextRequest, NextResponse } from "next/server";
import { GEMINI_LIVE_CONFIG } from "@/lib/config";
import {
  buildTokenMintBody,
  shapeLiveTokenResponse,
} from "@/lib/gemini-live-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/voice/live-token — mint a Gemini Live ephemeral token.
 *
 * GEMINI LIVE CALL MODE 2026-12-12. The browser connects straight
 * to Google's Live WebSocket (audio never touches our server), but
 * SANNI's GEMINI_API_KEY must never reach the browser. So this
 * route — server-side only — exchanges the key for a single-use,
 * short-lived ephemeral token (2 minutes to start a session,
 * 30 minutes of messages) and returns ONLY that token plus public
 * config (model + voice names). The key is read from the env, sent
 * in the x-goog-api-key header to Google, and appears in no
 * response, log or file.
 *
 * Honest failures: no key -> 503 live-unavailable/no-key; Google
 * quota/rate-limit -> 503 live-unavailable/quota; anything else ->
 * 502 live-failed. The client falls back to the classic call mode
 * on any of these — never a dead call screen.
 *
 * Abuse guard: tokens spend SANNI's free-tier quota, so minting is
 * rate-limited per IP (in-memory; Vercel instances are ephemeral,
 * so this is a speed bump, not a wall — single-use 30-minute
 * tokens bound the damage either way).
 */

const AUTH_TOKENS_URL =
  "https://generativelanguage.googleapis.com/v1beta/auth_tokens";

const mintLog = new Map<string, number[]>();
const MINT_LIMIT = 6;
const MINT_WINDOW_MS = 10 * 60 * 1000;

function mintAllowed(ip: string, now: number): boolean {
  const recent = (mintLog.get(ip) ?? []).filter(
    (at) => now - at < MINT_WINDOW_MS,
  );
  if (recent.length >= MINT_LIMIT) {
    mintLog.set(ip, recent);
    return false;
  }
  recent.push(now);
  mintLog.set(ip, recent);
  return true;
}

export async function GET() {
  return NextResponse.json({
    live: Boolean(process.env.GEMINI_API_KEY),
    model: GEMINI_LIVE_CONFIG.model,
    fallbackModel: GEMINI_LIVE_CONFIG.fallbackModel,
    voiceName: GEMINI_LIVE_CONFIG.voiceName,
    note: "Gemini Live speech-to-speech call. POST mints a single-use ephemeral token; the API key stays server-side.",
  });
}

export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "live-unavailable", reason: "no-key" },
      { status: 503 },
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!mintAllowed(ip, Date.now())) {
    return NextResponse.json(
      { error: "live-unavailable", reason: "rate-limited" },
      { status: 429 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    GEMINI_LIVE_CONFIG.tokenTimeoutMs,
  );
  try {
    const res = await fetch(AUTH_TOKENS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify(buildTokenMintBody(Date.now())),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Never echo Google's body back — it can quote request details.
      const quota = res.status === 429 || res.status === 403;
      return NextResponse.json(
        {
          error: quota ? "live-unavailable" : "live-failed",
          reason: quota ? "quota" : `upstream-${res.status}`,
        },
        { status: quota ? 503 : 502 },
      );
    }

    const shaped = shapeLiveTokenResponse(
      await res.json().catch(() => null),
      GEMINI_LIVE_CONFIG.model,
      GEMINI_LIVE_CONFIG.fallbackModel,
      GEMINI_LIVE_CONFIG.voiceName,
    );
    if (!shaped) {
      return NextResponse.json(
        { error: "live-failed", reason: "bad-token-response" },
        { status: 502 },
      );
    }
    return NextResponse.json(shaped);
  } catch {
    return NextResponse.json(
      { error: "live-failed", reason: "network" },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
