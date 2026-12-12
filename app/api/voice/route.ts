import { NextRequest, NextResponse } from "next/server";
import { ELEVENLABS_CONFIG, GEMINI_CONFIG, GEMINI_TTS_CONFIG } from "@/lib/config";
import { VOICE_LANG } from "@/lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** TTS is quick, but give it room on slow networks. */
export const maxDuration = 30;

const ELEVENLABS_TTS_URL = "https://api.elevenlabs.io/v1/text-to-speech";

/**
 * GET /api/voice?locale=hi — voice settings.
 * Zaara's spoken voice is server-generated: Gemini TTS (Sulafat, warm
 * female prebuilt voice) first, ElevenLabs (Meher/Rachel) as fallback,
 * and the browser's free speechSynthesis as the client's last resort.
 * Listening (SpeechRecognition) is always the browser's. No voice is
 * ever cloned — Sulafat, Meher and Rachel are all stock library
 * voices, never copies of a real person.
 */
export async function GET(req: NextRequest) {
  const localeParam = req.nextUrl.searchParams.get("locale");
  const locale: "hi" | "en" = localeParam === "en" ? "en" : "hi";
  return NextResponse.json({
    locale,
    langTag: VOICE_LANG[locale],
    engine: "gemini-tts-first",
    speechRecognition: "browser",
    speechSynthesis: "server (Gemini Sulafat, then ElevenLabs), browser fallback",
    voiceSelection: "Sulafat (Gemini warm female prebuilt voice)",
    cloning: "never — no real person's voice is copied",
    serverAudio: true,
    note: "Voice audio is generated on the server (Gemini TTS first, ElevenLabs fallback). Listening stays in the browser.",
  });
}

/**
 * One provider attempt. "unavailable" means the voice simply cannot
 * speak right now (no key, bad/expired key, free quota exhausted) —
 * the client treats it like "no key" and falls back. "failed" means
 * a genuine upstream/network failure.
 */
type VoiceAttempt =
  | { ok: true; buf: ArrayBuffer; contentType: string }
  | { ok: false; kind: "unavailable" | "failed"; reason?: string };

/**
 * Downsample 16-bit mono PCM (linear interpolation) — STUTTER FIX
 * 2026-12-12. Gemini returns 24kHz PCM = 48KB per second of speech;
 * at 16kHz it is 32KB/s, a third less to download on a mobile
 * connection, with no audible loss for a speaking voice. Smaller
 * audio = Zaara starts sooner and prefetches stay ahead of playback.
 */
function downsamplePcm16(pcm: Buffer, fromRate: number, toRate: number): Buffer {
  if (fromRate <= toRate) return pcm;
  const inSamples = Math.floor(pcm.length / 2);
  const outSamples = Math.floor((inSamples * toRate) / fromRate);
  const out = Buffer.alloc(outSamples * 2);
  for (let i = 0; i < outSamples; i++) {
    const pos = (i * fromRate) / toRate;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = pcm.readInt16LE(idx * 2);
    const b = idx + 1 < inSamples ? pcm.readInt16LE((idx + 1) * 2) : a;
    out.writeInt16LE(Math.round(a + (b - a) * frac), i * 2);
  }
  return out;
}

/** Wrap raw 16-bit mono PCM in a WAV container the browser can play. */
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2; // mono, 16-bit
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Gemini TTS — Zaara's primary voice since 2026-12-12 (SANNI's
 * decision: ElevenLabs' free quota ran out, and his Gemini key is
 * already in Vercel from Google AI Studio). Same GEMINI_API_KEY as
 * chat/vision — the key lives only in the server env, never in code
 * or chat. Voice: Sulafat (warm female prebuilt voice, no cloning).
 * Gemini returns base64 PCM inside JSON, so it is WAV-wrapped here
 * before the browser ever sees it. Free-tier limits apply; if the
 * primary model name is not found (404) the fallback model is tried
 * once, so a Google model rename does not silence Zaara.
 */
async function tryGeminiTts(text: string): Promise<VoiceAttempt> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, kind: "unavailable", reason: "no-key" };
  const models = [...new Set([GEMINI_TTS_CONFIG.model, GEMINI_TTS_CONFIG.fallbackModel])];
  let last: VoiceAttempt = { ok: false, kind: "failed" };
  for (const model of models) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GEMINI_TTS_CONFIG.timeoutMs);
    try {
      const res = await fetch(`${GEMINI_CONFIG.apiUrl}/${model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: GEMINI_TTS_CONFIG.voiceName },
              },
            },
          },
        }),
        signal: controller.signal,
      });
      if (res.status === 404) {
        // Model name not found — try the fallback model once.
        last = { ok: false, kind: "failed", reason: "model-not-found" };
        continue;
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        // Bad/expired key (Gemini answers 400 API_KEY_INVALID) — same
        // honest answer as "no key". Never a 502 for this.
        return { ok: false, kind: "unavailable", reason: "bad-key" };
      }
      if (res.status === 429) {
        // Free-tier quota exhausted — temporary, not broken.
        return { ok: false, kind: "unavailable", reason: "quota" };
      }
      if (!res.ok) {
        return { ok: false, kind: "failed" };
      }
      const data = (await res.json()) as {
        candidates?: {
          content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
        }[];
      };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const base64 = part?.inlineData?.data;
      if (!base64) return { ok: false, kind: "failed" };
      const pcm = Buffer.from(base64, "base64");
      if (!pcm.length) return { ok: false, kind: "failed" };
      const rateMatch = /rate=(\d+)/.exec(part?.inlineData?.mimeType ?? "");
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      // 24kHz → 16kHz: a third less audio to download per chunk
      // (stutter fix — see downsamplePcm16).
      const wav =
        sampleRate > 16000
          ? pcmToWav(downsamplePcm16(pcm, sampleRate, 16000), 16000)
          : pcmToWav(pcm, sampleRate);
      return {
        ok: true,
        buf: wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer,
        contentType: "audio/wav",
      };
    } catch {
      return { ok: false, kind: "failed" };
    } finally {
      clearTimeout(timeout);
    }
  }
  return last;
}

/**
 * ElevenLabs TTS — the fallback voice (Meher for Hindi, Rachel for
 * English). The key lives only in the server env var
 * ELEVENLABS_API_KEY. Classification is the P0 fix from 2026-12-11:
 * bad/expired key (401) and exhausted free quota (429) are
 * "unavailable", never a bare 502.
 */
async function tryElevenLabsTts(text: string, locale?: string): Promise<VoiceAttempt> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return { ok: false, kind: "unavailable", reason: "no-key" };
  const voiceId =
    locale === "hi" ? ELEVENLABS_CONFIG.hindiVoiceId : ELEVENLABS_CONFIG.voiceId;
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
    return { ok: false, kind: "failed" };
  }
  if (res.status === 401) {
    return { ok: false, kind: "unavailable", reason: "bad-key" };
  }
  if (res.status === 429) {
    return { ok: false, kind: "unavailable", reason: "quota" };
  }
  if (!res.ok) {
    return { ok: false, kind: "failed" };
  }
  const buf = await res.arrayBuffer();
  if (!buf.byteLength) {
    return { ok: false, kind: "failed" };
  }
  return { ok: true, buf, contentType: "audio/mpeg" };
}

/**
 * POST /api/voice { text, locale } -> audio — Gemini TTS (Sulafat)
 * first, ElevenLabs (Meher/Rachel) as fallback. Text is capped at
 * 2000 chars to protect the free quotas. When neither provider can
 * speak because of keys/quota this answers 503 voice-unavailable and
 * the client falls back to the browser voice — Zaara never goes
 * silent and never shows a broken call UI. Only genuine upstream
 * failures answer 502.
 */
export async function POST(req: NextRequest) {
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

  const gemini = await tryGeminiTts(text);
  if (gemini.ok) {
    return new NextResponse(gemini.buf, {
      headers: { "Content-Type": gemini.contentType, "Cache-Control": "no-store" },
    });
  }

  const eleven = await tryElevenLabsTts(text, body.locale);
  if (eleven.ok) {
    return new NextResponse(eleven.buf, {
      headers: { "Content-Type": eleven.contentType, "Cache-Control": "no-store" },
    });
  }

  if (gemini.kind === "unavailable" && eleven.kind === "unavailable") {
    return NextResponse.json(
      { error: "voice-unavailable", reason: gemini.reason ?? eleven.reason },
      { status: 503 },
    );
  }
  return NextResponse.json({ error: "voice-failed" }, { status: 502 });
}
