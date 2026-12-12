# Gemini Voice Build — Zaara speaks with Gemini TTS (Sulafat)

**Date:** 2026-12-12 (~10:22 IST, voice call)
**Status:** Built locally. **NOT pushed to GitHub, NOT deployed** (push happens separately after SANNI approves).
**GitHub HEAD at build time:** `7a848672` (two-way camera vision). Sync record untouched.

## Why

ElevenLabs' free quota (~10,000 credits/month ≈ 10 minutes of speech) ran out, so
`/api/voice` answered 503 and Zaara fell back to the browser's system voice.
SANNI asked for Gemini's own voice instead — his Gemini API key (created by him in
Google AI Studio) is already in Vercel, the same `GEMINI_API_KEY` chat/vision use.
His pick: a soft female voice. **Sulafat** is Google's warm female prebuilt voice
and matches Zaara's warm persona. No voice cloning anywhere — Sulafat, Meher and
Rachel are all stock library voices.

## Provider order (decision)

**Gemini TTS (Sulafat) PRIMARY → ElevenLabs (Meher/Rachel) fallback → browser
speechSynthesis last resort (client).**

Why Gemini primary, not fallback: ElevenLabs free quota is the thing that just
ran out; Gemini TTS is free on the free tier with Hindi support, and the key is
already in Vercel — no new setup for SANNI. ElevenLabs stays wired as fallback
for the day its quota resets or a paid plan appears.

## What changed (4 files)

- **`lib/config.ts`** — new `GEMINI_TTS_CONFIG`: model
  `process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts"`, fallback model
  `gemini-2.5-flash-preview-tts` (tried once on a 404 model-not-found, so a
  Google model rename does not silence Zaara), `voiceName: "Sulafat"`, 25s timeout.
- **`app/api/voice/route.ts`** — rewritten POST: parse body first, then
  `tryGeminiTts()` → `tryElevenLabsTts()`. Gemini is called exactly like the
  vision route (`GEMINI_CONFIG.apiUrl`, `x-goog-api-key` header, same
  `GEMINI_API_KEY` env var — no new env var invented). Request:
  `responseModalities: ["AUDIO"]` +
  `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName = "Sulafat"`.
  Gemini returns base64 PCM inside JSON; the route decodes it and WAV-wraps it
  (16-bit mono, sample rate parsed from the returned mimeType, default 24000)
  so the browser plays it directly as `audio/wav`. Error classification keeps
  the P0 semantics: no key / bad key (Gemini 400/401/403, ElevenLabs 401) /
  quota (429) = "unavailable"; genuine upstream/network failure = "failed".
  Both unavailable → honest **503 `voice-unavailable`** (client falls back to
  browser voice); otherwise 502. Text cap stays 2000 chars. GET now reports
  the real engine (`gemini-tts-first`, `serverAudio: true`) instead of the
  stale "browser only" note.
- **`lib/voice.ts`** — client path unchanged in behaviour (POST `/api/voice`,
  play the returned blob, 503 → remember + browser fallback), identifiers and
  comments renamed from ElevenLabs-specific to server-voice
  (`speakViaServer`, `serverAudio`, `serverVoiceKnown`, …).
  `elevenVoiceName` → `zaaraVoiceName`, now returns `"Gemini (Sulafat)"` in
  every language so Settings shows the voice that actually speaks.
- **`app/settings/page.tsx`** — import + comment + search keywords updated to
  the new name/voice. No UI layout change; English chrome untouched.

**Untouched, as required:** sentence-by-sentence streaming TTS in calls
(browser TTS — a per-sentence server round trip is the delay SANNI reported),
barge-in, 1.2s silence trigger, call short persona, P0 800ms send→call guard,
first-name rule, warm persona, pricing, avatar face.

## Verification (local, 2026-12-12)

- `npx tsc --noEmit`: **0 errors**
- `npm run build`: **PASS** (`/api/voice` dynamic route present)
- `npm run check:ui-english`: **PASS**
- **10x smoke: 10 rounds × 6 routes (`/chat`, `/settings`, `/workers`,
  `/browser`, `/connectors`, `/profile`) — 60/60 HTTP 200**, slowest 0.128s
  (round 1 cold), rest ~2–3ms. Test server stopped afterwards.
- Targeted (local prod server, keys forced empty):
  - `POST /api/voice` → **503 `{"error":"voice-unavailable","reason":"no-key"}`**
    — honest, not 502, no crash.
  - `GET /api/voice?locale=hi` → `engine: "gemini-tts-first"`,
    `voiceSelection: "Sulafat (Gemini warm female prebuilt voice)"`.
- Targeted (fake invalid Gemini key, no ElevenLabs key): `POST /api/voice` →
  **503 `{"error":"voice-unavailable","reason":"bad-key"}`** — Google's real
  400 API_KEY_INVALID classified correctly, ElevenLabs skipped cleanly.
- Built server chunk contains `Sulafat` and reads `GEMINI_API_KEY` — the
  existing env var is reused, no new name invented, no key value in code.

## Honest limits — needs SANNI's live test after push

- **No real Gemini audio has been generated here** — no valid key exists in
  this environment, so Sulafat's actual Hindi sound, latency, and the WAV
  playback on his phone are unverified until he tests after push + hard
  refresh. If the primary model name is wrong for his key's tier, the route
  retries the fallback model once; if both fail, Zaara falls back to
  ElevenLabs/browser voice and the 503 reason says why.
- **Free-tier limits apply** to Gemini TTS (requests/day and per-minute caps);
  heavy call use can hit 429, in which case ElevenLabs/browser voice takes
  over — Zaara never goes silent, but the voice may change mid-day.
- **Free-tier privacy:** Google may use free-tier API content to improve its
  products. Reply text sent for speech goes to Google under those terms —
  same as the existing Gemini chat/vision backup.
- Call-mode sentence streaming still uses the browser voice for instant
  first-sentence speech; Sulafat speaks full (non-streamed) replies. Making
  streamed sentences use Gemini too would re-add per-sentence network delay.
