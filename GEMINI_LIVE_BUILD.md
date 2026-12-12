# Gemini Live Call Mode — Build Note

**Date:** 2026-12-12 · **Approved by SANNI:** "Haan, Gemini Live call mode banao" (~12:58 IST)
**Status:** Built LOCALLY, verified, **NOT pushed**. Push needs SANNI's separate approval.
**GitHub HEAD at build time:** `4ba3d8ee` (round-4 stutter fix)

## Why

Four rounds of chunked-TTS fixes (echo guard → MP3 + pre-buffer →
call via Gemini pre-buffered → network-contention fixes) did not cure
the call-only ruk-ruk / radio khar-khar on SANNI's phone (very slow
mobile data, 2.98–130 KB/s). Chat read-aloud was always fine. The
architecture was the problem: download sentence chunks, join them,
play them — on a weak link the joins stutter.

Research found Stonic AI (the smooth-calling competitor SANNI
admires) talks through **Google Gemini Live** — one WebSocket,
speech in / speech out, streamed like a real phone call. Zaara now
does the same, on SANNI's existing Gemini API key. No new account,
no new key, no new cost on the free tier.

## Research findings (checked 2026-12-12, official docs first)

- **Model:** `gemini-4-live` — the Live API docs default since
  2026-12-02. `gemini-3.8-live` is the stable fallback; the client
  retries once on it if the primary model is rejected (a wrong model
  name closes the socket silently).
- **Free tier:** an AI Studio API key can use Live free of charge
  within **65,000 tokens/minute** (no RPM/daily cap listed). Paid
  reference price ≈ $0.005/min audio in, $0.018/min audio out.
  Free-tier content may be used by Google to improve products
  (paid tier is excluded) — same terms as the existing TTS use.
- **Voice:** **Sulafat (Warm) is available in Live** — same 30
  prebuilt voices as Gemini TTS. SANNI keeps the voice he picked.
- **Ephemeral tokens:** server mints via
  `POST https://generativelanguage.googleapis.com/v1beta/auth_tokens`
  with the key in the `x-goog-api-key` header. Token is single-use
  (`uses: 1`), 2 minutes to start a session, 30 minutes of messages.
  Browser connects to
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=auth_tokens/<id>`
  (slash NOT URL-encoded). **The API key never reaches the browser.**
  Plain token + browser-sent setup is deliberate: a pre-bound setup
  makes Google expect an `Authorization` header browsers cannot set
  on a WebSocket upgrade.
- **Audio:** mic up = 16kHz 16-bit PCM base64
  (`audio/pcm;rate=16000`), model down = 24kHz 16-bit PCM in
  `serverContent.modelTurn.parts[].inlineData`.
- **Barge-in:** server VAD (`START_OF_ACTIVITY_INTERRUPTS`) sends
  `serverContent.interrupted: true`; client hard-stops every queued
  playback source (stop + disconnect) with a 60ms stale-audio drop
  window.
- **Transcripts:** `inputAudioTranscription` +
  `outputAudioTranscription` in setup → live captions both ways.
- **Session limits:** ~10 min per connection, 15 min audio-only
  (2 min with video) without compression. We enable
  `contextWindowCompression` (sliding window) + `sessionResumption`
  and reconnect with the resumption handle on `goAway`/drop
  (up to 3 reconnects), so long calls carry across connections.
- **Languages:** 70+ supported, natural language switching;
  Hindi/Hinglish is a first-class path. Persona instruction pins
  "reply in the user's language, Hindi/Hinglish by default".

## What was built

| File | Change |
|---|---|
| `lib/gemini-live-core.ts` | NEW — pure protocol helpers: WS URL, setup/audio/greeting message shapes, PCM16 encode/decode, 48k→16k averaging downsample, server-message parser (camelCase + snake_case defensive), token mint body + response shaping (key can never pass through), Live-call toggle storage |
| `lib/gemini-live.ts` | NEW — browser engine: mic (echoCancellation/noiseSuppression/autoGainControl) → AudioWorklet capture (ScriptProcessor fallback) → 100ms PCM frames; streamed 24kHz playback with 120ms jitter cushion; real barge-in; captions/interim; greeting turn; primary→fallback model retry; resumption reconnects; diagnostics logging (connect/setup/first-audio/barge-in/errors) |
| `app/api/voice/live-token/route.ts` | NEW — server-only ephemeral-token minting from `GEMINI_API_KEY` env; honest 503 `no-key`/`quota`, 429 rate-limit (6 mints/10min/IP), 502 upstream; Google's error body never echoed; GET returns public status only |
| `lib/config.ts` | `GEMINI_LIVE_CONFIG` (model env-overridable `GEMINI_LIVE_MODEL`, fallback model, Sulafat) |
| `components/ChatBox.tsx` | Call opens Live first (toggle ON + not kids mode); any Live failure → classic call + honest note "Live call unavailable right now — using standard voice."; mid-call drop → classic takeover; "● Live call" badge; mic/speaker toggles drive the Live engine; camera tap in Live shows honest note (frames OFF in v1); classic read-aloud loop guarded off during Live; endCall closes Live fully. Avatar full screen, NO self-view, English chrome — unchanged |
| `app/settings/page.tsx` | Voice section gains a real **Live call** toggle (default ON) above Voice diagnostics; Voice row subtitle stays "Gemini (Sulafat)" |

**Persona:** reuses `systemPromptFor(locale, { callMode: true, name,
assistantName, tone, audienceMode })` — warm loving Zaara, short
1–2 sentence call replies — plus spoken-call rules: first name only
sparingly, reply in user's language (Hindi/Hinglish default), stop
when interrupted, never claim human/girlfriend/sister. Kids mode
stays on the classic call (proven safety path) — Live is not used
for a child in v1.

**Camera:** frames OFF in Live v1 by design. Live accepts image
input, but every frame competes with audio on a 3–130 KB/s link and
audio smoothness wins. The UI says so honestly instead of lighting
a green dot that sees nothing. Mood-reading can return later behind
the bandwidth plan once audio is proven smooth.

**Fallback contract:** `start()` resolves only after
`setupComplete`. No key / quota / socket error / setup timeout /
mic denied / unsupported browser → classic call mode with the
honest note. Never a dead call screen, never fake UI.

## Verification (local, 2026-12-12)

- `tsc --noEmit` — **0 errors**
- UI-English guard — **PASS**
- Unit checks (mocked protocol, compiled core) — **39/39 PASS**:
  WS URL raw slash, setup shape (model/voice/persona/transcripts/
  barge-in/compression/resumption), audio frame, greeting first-name,
  persona rules, PCM roundtrip, downsample, base64, server-message
  parsing (audio/interrupted/transcripts/goAway/resumption,
  snake_case defensive), mint body windows, token shaping never
  leaks key material
- `next build` — **PASS** (`/api/voice/live-token` route present)
- 10x smoke (6 endpoints × 10) — **60/60 PASS**
- Token route without a local Gemini key — honest
  `503 {"error":"live-unavailable","reason":"no-key"}` (the exact
  fallback trigger the client handles)

**Not tested:** a real Live session. That needs SANNI's key (Vercel
env only) and his phone/network — by design Muse never sees the
key. First real test is SANNI's call after push + deploy.

## Honest limits

- **Free quota:** 65k tokens/minute free; heavy use can hit quota,
  then calls fall back to classic voice with the honest note.
  Token minting is rate-limited per IP (in-memory speed bump);
  single-use 30-minute tokens bound abuse of SANNI's quota.
- **Slow network reality:** Live streams ~32KB/s up (16kHz PCM) +
  ~48KB/s down (24kHz PCM) before base64 overhead. At SANNI's worst
  2.98 KB/s moments NO live voice can work — but unlike chunked
  TTS, streaming degrades like a phone call (brief gaps, instant
  recovery) instead of radio khar-khar, and typical 30–130 KB/s
  should carry it. This is the same architecture Stonic uses.
- **Session clock:** ~10 min per connection; resumption reconnects
  automatically. A reconnect can cause a ~1s pause.
- **No tools/memory in Live v1:** the Live model talks with persona
  only — no web search, workers, Gmail, or long-term memory
  injection during the call. Chat keeps all powers. (Memory
  injection into the system instruction is an easy v2.)
- **Camera mood-reading paused in Live** (see above); classic call
  keeps it.
- **Kids mode** uses classic call only in v1.

## SANNI's test steps (after push + ~2 min deploy)

1. Hard-refresh Zaara chat on the phone.
2. Settings → Voice → **Live call ON** (default), Voice diagnostics
   ON for this first test.
3. Tap Call. Zaara should greet first, in Sulafat's voice, with a
   green **● Live call** badge. Talk normally; interrupt her
   mid-sentence — she should stop and listen.
4. If the amber note "Live call unavailable right now — using
   standard voice" appears, Live could not connect — send a
   screenshot of the diagnostics log (Copy log) so the exact reason
   is visible.
5. Report: smooth or still ruk-ruk, greeting delay, barge-in feel.
