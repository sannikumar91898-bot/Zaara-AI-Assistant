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

---

## Pushed

- Commit: `a71c98e8773299f609f3120d4cf34d08544d8070` (parent `4ba3d8ee`), pushed 2026-12-12 ~13:06 IST after SANNI's approval ("Haan, Gemini Live push karo"). 10/10 files blob-SHA verified local vs remote. This stamped section is local-only and rides on the next push.

---

## Live vision — camera in the Live call (2026-12-12)

**Approved by SANNI's words** (~13:12 IST, after his first Live
call): "Camera on kiya hua hun, wo mujhe dekh nahi pa rahi hai —
main kya kar raha hun, mera face reading, mera mood, jaise insaan
karta hai." Built LOCALLY, verified, **NOT pushed**.

### Research (official docs, 2026-12-12)

- Frames go in as `realtimeInput.video` — discrete JPEG images,
  base64, `image/jpeg` (the old `mediaChunks` shape is deprecated).
- API cap **1 FPS**; 768×768 is the recommended optimum; each frame
  costs **~258 tokens**. At our 3s cadence that is ~5k tokens/min
  worst case — well inside the 65k/min free tier.
- Frames can be sent mid-session on the same socket without
  interrupting audio. Audio+video sessions have a shorter
  no-compression clock (~2 min), but we already run
  `contextWindowCompression` + `sessionResumption`, so long calls
  carry across reconnects; the camera state is re-notified after
  a reconnect.

### What was built

| File | Change |
|---|---|
| `lib/gemini-live-core.ts` | `buildLiveVideoFrame()` (realtimeInput.video JPEG), `buildLiveCameraStateTurn()` (hidden camera on/off context note, `turnComplete:false` — no reply triggered, audio uninterrupted), persona vision rules in `buildLiveSystemInstruction()` |
| `lib/vision-frame.ts` | `liveVisionFramePlan()` — pure plan: kids/camera-off/not-connected never send; skip while she speaks, socket backlog >64KB, or measured link <12KB/s; slow link (<50KB/s) 320px frame every 5s; fast/unknown ≤480px/<40KB frame every 3s |
| `lib/gemini-live.ts` | `sendVideoFrame()` (ephemeral, drops after send; blocked unless connected + camera on), `notifyCamera()` (state note + instant frame block on OFF), `isSpeaking` / `socketBufferedBytes` getters for the plan, camera re-notify after resumption reconnect |
| `components/ChatBox.tsx` | Camera toggle really works in Live (old "Camera is off in Live call" note removed); 1s tick frame loop behind the plan with throttled diagnostics; honest emerald "● Zaara can see you" state; kids mode camera tap shows honest amber note and never sends; fallback to classic keeps classic per-turn vision |

**Persona:** when frames are coming she can see the user and reacts
naturally to expression/mood/surroundings like a close friend
("Aaj bahut khush lag rahe ho!"), not on every reply, never
robotically ("In this frame I see…" is explicitly forbidden),
expression/mood only — no identity/age/health guessing. Camera off
or no frames: she honestly cannot see and never pretends.

**Ephemeral + no self-view (unchanged rules):** frame lives only in
one tick's local variable — captured, sent, dropped. Never state,
never a message, never localStorage/disk/server storage. Camera
OFF stops tracks + frames at once and tells her. Full screen only
Zaara; green dot/glow on the camera toggle is the only indicator.

### Verification (local, 2026-12-12)

- `tsc --noEmit` — **0 errors**; UI-English guard — **PASS**
- Unit checks (compiled core + vision-frame) — **32/32 PASS**:
  video wire shape, camera-state turns (no reply trigger, honesty
  text), persona rules (natural mood, no robotic description,
  camera-off honesty, first-name + hard lines kept), plan cadence
  (immediate first frame, 3s/5s), audio-wins skips (speaking,
  socket backlog, 2.98KB/s), slow-link 320px, kids/camera-off/
  not-connected guards, 40KB cap enforcement
- `next build` — **PASS**; 10x smoke (6 endpoints × 10) — **60/60**
- Persistence grep: no frame path touches localStorage/storage
  (only the pre-existing Live-call toggle key)

**Not tested:** a real Live session with frames — needs SANNI's key
(Vercel env only) and his phone/camera. First real test is his
call after push + deploy.

### Honest limits

- She sees a still frame every ~3s, not smooth video — enough for
  face/mood/what-he-is-doing, not for fast motion.
- On a very slow link frames skip entirely (audio wins); she then
  honestly cannot see fresh frames until the link recovers.
- Frames go to Google (Gemini) for that session like the audio;
  free-tier terms apply. Nothing is saved by Zaara anywhere.
- Kids mode: camera vision stays OFF (Live also not used for kids).

### SANNI's test steps (after push + ~2 min deploy)

1. Hard-refresh Zaara chat on the phone; Voice diagnostics ON.
2. Start a call — green **● Live call** badge, Sulafat greeting.
3. Tap Camera, allow permission. Green dot + "● Zaara can see you"
   should show; your own face must NOT appear anywhere.
4. Smile / look tired / hold something up and ask "Main kaisa lag
   raha hun? Main kya kar raha hun?" — she should react naturally,
   not describe a frame.
5. Turn camera OFF and ask "Ab dikh raha hun?" — she must honestly
   say she cannot see you now.
6. If anything is off, screenshot the diagnostics log (frame
   sent/skipped lines name the reason).

---
Pushed to GitHub: commit `9896c63b27c3f6f8104d4d139a7fece830337efc` (2026-12-12, SANNI approved). This stamp section is local-only and rides on the next push.

---

## Vision fix — "camera se dekh nahi pa raha hun" (2026-12-12, local, NOT pushed)

SANNI tested on his phone (camera green dot ON, data ~85–90 KB/s,
golden glow working) and Zaara said she cannot see him. She was
truthful — frames were not reaching her turn. Three breaks found
in code, all fixed:

1. **`turnCoverage` default discarded the frames (root cause).**
   On Google AI the Live default is
   `TURN_INCLUDES_ONLY_ACTIVITY`: realtime input outside a
   speech-activity window is not included in the turn. Our frames
   ride a ~3s cadence and skipped while she speaks, so they
   almost never landed inside his short question's activity
   window. Setup now sends
   `turnCoverage: "TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO"`
   (`lib/gemini-live-core.ts`) — every frame stays in context for
   the next turn; audio still needs real activity. Wire shape
   itself was correct (`realtimeInput.video {data, mimeType:
   "image/jpeg"}`, base64 without data: prefix — verified against
   Google's Live wire reference).
2. **Camera ON before Live connected = engine never told.**
   `toggleCamera` only called `notifyCamera(true)` when
   `liveActiveRef` was already true; tapping camera during
   "Connecting live call…" left the engine's `cameraOn=false`,
   so `sendVideoFrame` silently refused every frame all call —
   while the badge claimed "● Zaara can see you". Fixes: engine
   exposes `cameraKnownOn`; the frame loop syncs it against the
   real stream every tick; `startCall` notifies on connect if
   the camera is already on; badge now shows amber "Camera on —
   connecting vision…" until the first frame actually sends,
   then emerald "● Zaara can see you".
3. **Browser downlink estimate could skip frames forever.**
   The loop fell back to `navigator.connection.downlink`, a
   coarse estimate that can sit at 0.05 Mbps on a link actually
   moving 85–90 KB/s — under the 12 KB/s skip line, so the plan
   skipped every frame. Only a real measured TTS download counts
   now; unknown = send the small frame, socket-backlog guard
   still protects audio.

Plus: audio-busy no longer starves vision forever (one frame may
queue after 10s without a frame; backlog guard unchanged — audio
still wins on a truly weak link); hidden 1px video now gets an
explicit `play()` (Android Chrome does not reliably autoplay it
when `srcObject` is assigned after mount); capture/send failure
diagnostics are throttled and detailed (video size/paused/ready,
connected/cameraKnown) so Copy log proves the reason next time.

Rules unchanged: frames ephemeral RAM-only, never saved; no
self-view; green dot only; camera OFF stops at once; kids mode
never; audio priority on slow links (measured <12 KB/s still
skips, <50 KB/s small frame every 5s).

Files changed: `lib/gemini-live-core.ts`, `lib/gemini-live.ts`,
`lib/vision-frame.ts`, `components/ChatBox.tsx`,
`GEMINI_LIVE_BUILD.md`. (Parallel avatar-layout fix in ChatBox
left untouched.)

Verified: tsc 0 errors, build PASS (fix strings present in built
chunks), UI-English PASS, unit 13/13 (plan at 85/90 KB/s sends,
5 KB/s skips, kids/camera-off never, first frame flows while she
speaks, 10s starvation allowance, backlog guard, turnCoverage,
exact wire shape), 10x smoke 60/60. Real Live session still
untestable here — needs SANNI's key (Vercel env) + his phone.

### SANNI's test steps (after push + ~2 min deploy)

1. Hard-refresh Zaara chat; Settings → Voice → Voice diagnostics ON.
2. Start a Live call, tap Camera ON. Badge: amber "connecting
   vision…" for a few seconds, then emerald "● Zaara can see you".
3. Ask: "Main kya kar raha hun, mera mood kaisa hai?" — she
   should answer from what she sees, naturally.
4. Camera OFF, ask again — she must honestly say she cannot see.
5. If she still cannot see: Copy log and paste it — lines
   `live vision frame sent/skipped (...)` name the exact reason.
