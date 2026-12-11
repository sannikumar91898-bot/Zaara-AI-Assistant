import { NextRequest, NextResponse } from "next/server";
import { ELEVENLABS_CONFIG } from "@/lib/config";
import { VOICE_LANG } from "@/lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** ElevenLabs TTS is quick, but give it room on slow networks. */
export const maxDuration = 30;

const ELEVENLABS_TTS_URL = "https://api.elevenlabs.io/v1/text-to-speech";

/**
 * GET /api/voice?locale=hi — voice settings for the browser voice.
 * V1 uses the browser's free speech synthesis and recognition; there is
 * no server-side voice generation and no cloned voice. This route only
 * reports which language tag the browser should use, and states honestly
 * what the server does (nothing) and does not do (no audio, no cloning).
 */
export async function GET(req: NextRequest) {
  const localeParam = req.nextUrl.searchParams.get("locale");
  const locale: "hi" | "en" = localeParam === "en" ? "en" : "hi";
  return NextResponse.json({
    locale,
    langTag: VOICE_LANG[locale],
    engine: "browser",
    speechRecognition: "browser",
    speechSynthesis: "browser",
    voiceSelection: "female-preferred system voice when available, otherwise the browser default",
    cloning: "never — no real person's voice is copied",
    serverAudio: false,
    note: "Voice is generated in the browser (speechSynthesis / SpeechRecognition). No audio is sent to a server in V1.",
  });
}

/**
 * POST /api/voice { text, locale } -> audio/mpeg — Rachel's voice for
 * English, Meher's for Hindi (ElevenLabs). The key lives only in the
 * server env var ELEVENLABS_API_KEY (set it in Vercel, never in code or
 * chat). Without the key this answers 503 and the client falls back to
 * the browser voice. Text is capped at 2000 chars to protect the free
 * quota (~10k chars/month).
 *
 * P0 FIX 2026-12-11 (QA audit: "/api/voice 502"): a bare 502 hid the
 * real cause. Upstream failures are now classified — a bad/expired key
 * (401) and an exhausted free quota (429) both answer 503
 * voice-unavailable, so the client treats them like "no key" (browser
 * TTS fallback, no broken call UI). Only a genuine network failure or
 * an upstream 5xx still answers 502.
 */
export async function POST(req: NextRequest) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "voice-unavailable" }, { status: 503 });
  }
  let body: { text?: string; locale?: string };
  try {
    body = (await req.json()) as { text?: string; locale?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const text = (body.text ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!text) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const voiceId =
    body.locale === "hi" ? ELEVENLABS_CONFIG.hindiVoiceId : ELEVENLABS_CONFIG.voiceId;
  let res: Response;
  try {
    res = await fetch(
      `${ELEVENLABS_TTS_URL}/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": key,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: ELEVENLABS_CONFIG.modelId,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      },
    );
  } catch {
    return NextResponse.json({ error: "voice-failed" }, { status: 502 });
  }
  if (res.status === 401) {
    // Bad or expired key — same honest answer as "no key": the client
    // falls back to the browser voice. Never a 502 for this.
    return NextResponse.json({ error: "voice-unavailable", reason: "bad-key" }, { status: 503 });
  }
  if (res.status === 429) {
    // Free quota exhausted (~10k chars/month) — browser TTS fallback,
    // and the key is fine, so this is temporary, not broken.
    return NextResponse.json({ error: "voice-unavailable", reason: "quota" }, { status: 503 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: "voice-failed" }, { status: 502 });
  }
  const buf = await res.arrayBuffer();
  if (!buf.byteLength) {
    return NextResponse.json({ error: "voice-failed" }, { status: 502 });
  }
  return new NextResponse(buf, {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
  });
}
