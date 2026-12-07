import { NextRequest, NextResponse } from "next/server";
import { VOICE_LANG } from "@/lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
