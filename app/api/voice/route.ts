import { NextRequest, NextResponse } from "next/server";
import { Mp3Encoder } from "@breezystack/lamejs";
import { ELEVENLABS_CONFIG, GEMINI_CONFIG, GEMINI_TTS_CONFIG } from "@/lib/config";
import { fadePcm16Edges, resamplePcm16 } from "@/lib/audio-resample";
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
  | { ok: true; buf: ArrayBuffer; contentType: string; engine: string }
  | { ok: false; kind: "unavailable" | "failed"; reason?: string };

/**
 * Encode 16kHz mono PCM to MP3 — ROUND-2 STUTTER FIX 2026-12-12.
 * Uncompressed 16kHz WAV is 32KB per second of speech; on SANNI's
 * slow 4G (screenshots showed 2.98–130KB/s) chunk downloads fell
 * behind playback. MP3 at 32kbps is ~4KB/s — 8× smaller, equally
 * clear for a speaking voice. Pure-JS encoder (@breezystack/lamejs,
 * a maintained fork; the original lamejs crashes in Node) — no
 * ffmpeg needed on Vercel serverless. Measured locally: 10s of
 * speech encodes in ~0.5s (~50ms per second), valid MP3 frames.
 * Returns null on any encoder failure; the caller then serves WAV,
 * so compression can never silence Zaara.
 */
function encodeMp3(pcm: Buffer, sampleRate: number): Buffer | null {
  try {
    const encoder = new Mp3Encoder(1, sampleRate, 32);
    const samples = new Int16Array(
      pcm.buffer,
      pcm.byteOffset,
      Math.floor(pcm.length / 2),
    );
    const parts: Buffer[] = [];
    for (let i = 0; i < samples.length; i += 1152) {
      const data = encoder.encodeBuffer(samples.subarray(i, i + 1152));
      if (data.length) parts.push(Buffer.from(data));
    }
    const tail = encoder.flush();
    if (tail.length) parts.push(Buffer.from(tail));
    const mp3 = Buffer.concat(parts);
    return mp3.length ? mp3 : null;
  } catch {
    return null;
  }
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
      // ROUND-5 (measured live 2026-12-12): the primary TTS model
      // failed 19 of 20 live requests fast (~0.4s, HTTP 502 from
      // this route) while chat was healthy — and this loop only
      // tried the fallback model on 404, so every 5xx/empty-audio
      // failure silenced Sulafat and the call fell to the browser
      // network voice (the ruk-ruk). Now ANY failure on one model
      // tries the next model; only when every model fails is the
      // voice unavailable, with the real reason attached.
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        last = { ok: false, kind: "unavailable", reason: "bad-key" };
        continue;
      }
      if (res.status === 429) {
        last = { ok: false, kind: "unavailable", reason: "quota" };
        continue;
      }
      if (!res.ok) {
        last = { ok: false, kind: "unavailable", reason: `upstream-${res.status}` };
        continue;
      }
      const data = (await res.json()) as {
        candidates?: {
          content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
        }[];
      };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const base64 = part?.inlineData?.data;
      if (!base64) {
        last = { ok: false, kind: "unavailable", reason: "empty-audio" };
        continue;
      }
      const pcm = Buffer.from(base64, "base64");
      if (!pcm.length) {
        last = { ok: false, kind: "unavailable", reason: "empty-audio" };
        continue;
      }
      const rateMatch = /rate=(\d+)/.exec(part?.inlineData?.mimeType ?? "");
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      // ROUND-2 STUTTER FIX 2026-12-12: anti-aliased resample to
      // 16kHz (round 1's plain interpolation folded sibilance into
      // radio crackle — see lib/audio-resample.ts), 6ms edge fades
      // so chunk joins never click, then MP3 at 32kbps (~4KB/s
      // instead of 32KB/s WAV) for slow mobile data. WAV remains
      // the fallback if encoding ever fails.
      const pcm16 = fadePcm16Edges(
        sampleRate !== 16000 ? resamplePcm16(pcm, sampleRate, 16000) : pcm,
        16000,
      );
      const mp3 = encodeMp3(pcm16, 16000);
      if (mp3) {
        return {
          ok: true,
          buf: mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.byteLength) as ArrayBuffer,
          contentType: "audio/mpeg",
          engine: "gemini",
        };
      }
      const wav = pcmToWav(pcm16, 16000);
      return {
        ok: true,
        buf: wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer,
        contentType: "audio/wav",
        engine: "gemini-wav-fallback",
      };
    } catch {
      last = { ok: false, kind: "unavailable", reason: "upstream-network" };
      continue;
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
  return { ok: true, buf, contentType: "audio/mpeg", engine: "elevenlabs" };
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

  // ROUND-3 diagnostics: engine + server time travel as headers so
  // the client's voice log can name who spoke each chunk and how
  // long synthesis took, separate from download speed.
  const startedAt = Date.now();
  const gemini = await tryGeminiTts(text);
  if (gemini.ok) {
    return new NextResponse(gemini.buf, {
      headers: {
        "Content-Type": gemini.contentType,
        "Cache-Control": "no-store",
        "X-Zaara-Voice-Engine": gemini.engine,
        "X-Zaara-Voice-Synth-Ms": String(Date.now() - startedAt),
      },
    });
  }

  const eleven = await tryElevenLabsTts(text, body.locale);
  if (eleven.ok) {
    return new NextResponse(eleven.buf, {
      headers: {
        "Content-Type": eleven.contentType,
        "Cache-Control": "no-store",
        "X-Zaara-Voice-Engine": eleven.engine,
        "X-Zaara-Voice-Synth-Ms": String(Date.now() - startedAt),
      },
    });
  }

  // ROUND-5: persistent upstream failure is "unavailable", not a
  // transient 502 the client retries chunk after chunk. The reason
  // travels so diagnostics can name it and the client can keep the
  // WHOLE call on one consistent voice.
  return NextResponse.json(
    { error: "voice-unavailable", reason: gemini.reason ?? eleven.reason ?? "upstream" },
    { status: 503 },
  );
}
