# Voice Stutter Fix — Sulafat ruk-ruk kar bolti thi

**Date:** 2026-12-12 (~10:31 IST, SANNI's live phone test)
**Status:** Built locally. **NOT pushed to GitHub, NOT deployed** (push happens
separately after SANNI approves).
**GitHub HEAD at build time:** `e013b393` (Gemini voice). Sync record untouched.

## What SANNI reported

The new Gemini Sulafat voice works ("awaj aa gaya") but stutters:
"ruk ruk jaata hai, pura reply bolne me time lagta hai, radio wala jawan
aa gaya, network issue lag raha hai."

## Root causes found in code (checked one by one, not guessed)

1. **Barge-in false trips — the ruk-ruk itself.** The barge-in watch starts
   BEFORE `speak()` is called, and its 500ms echo guard counted from that
   moment — but Gemini synthesis + download take seconds, so the guard had
   long expired before any sound came out. Once Sulafat played through the
   phone speaker, the mic heard her own voice and `shouldBargeIn` tripped
   on just **2 "fresh" words at 50%**. Hindi recognition of synthesized
   speech mishears easily, and if the reply is written in Roman Hinglish
   while recognition returns Devanagari, EVERY echoed word looks fresh.
   Result: playback stopped mid-reply, her own words were sent as the
   user's next turn after the 1.2s silence trigger, the next reply
   stuttered the same way — radio-like stop-start.
2. **One giant audio fetch — the long wait.** `speak()` sent the WHOLE
   reply in one `/api/voice` call. The route awaited full Gemini
   synthesis, then the client awaited the full WAV download before the
   first word: 24kHz PCM ≈ **48KB per second of speech** (a 20s reply
   ≈ 960KB) over mobile 4G, with the barge-in recognition session
   competing for the same weak connection. No compression, no chunking,
   no prefetch. (Playback itself could not underrun — the blob was fully
   in memory — so this caused the late start, not mid-playback gaps.)
3. **Overlap edge case.** `speak()` did not cancel a SentenceSpeaker
   still reading a streamed reply (e.g. stream fails mid-way, JSON reply
   speaks whole) — two voices could fight. The normal streamed path was
   already guarded (`streamSpokenRef`, placeholder id preserved in the
   final message, `speakGen`) — verified in code, ruled out as the cause.
4. **Sentence queue gaps (streaming path):** browser-TTS sentences only
   gap if the LLM stream itself is slow — inherent, not the reported
   stutter. The server path had no sentence queue at all (cause 2).

## What changed (3 files + this note)

- **`lib/voice.ts`**
  - `chunkForServerTts()` — reply split into sentence chunks: first chunk
    short (≤~110 chars merged) for fast first audio, later chunks merge
    sentences to ~280 chars, hard-split only past 320.
  - `runServerSpeakQueue()` — plays chunks back to back, **prefetching
    each next chunk while the current plays** (no synthesis/download gap
    between sentences). Mid-reply failure → browser voice reads the tail
    at once. First-chunk failure → returns false, caller falls back to
    browser voice for the whole reply, exactly as before. Superseded
    queues stop without firing onEnd (the superseder owns it). Blocked
    play() resolves without double-speaking. One bad chunk is skipped.
  - `speak()` — new optional `onStart` (fires when sound actually
    begins); cancels sentence speakers + aborts in-flight fetches of any
    previous speak, so two voices never overlap; total spoken text capped
    at 3000 chars (was 2000 in the single fetch) to protect free quotas.
  - `shouldBargeIn()` — bar raised: multi-word interrupt now needs an
    interrupt word + another fresh word, or ≥3 fresh words at ≥60%.
    **Script mismatch** (Roman reply vs Devanagari recognition or the
    reverse) → only an explicit interrupt word counts, because echoed
    sentences are indistinguishable from the user talking over her.
    Roman↔Devanagari twins of interrupt words ("suno"/"सुनो") count as
    the same word, so her own "suno" echoed in the other script never
    interrupts her. One-word "ruk"/"bas"/"stop" still interrupts at once.
- **`app/api/voice/route.ts`** — Gemini PCM downsampled 24kHz → 16kHz
  before WAV-wrapping: **48KB/s → 32KB/s**, a third less to download per
  chunk, no audible loss for speech. Provider order and error
  classification unchanged (Gemini Sulafat → ElevenLabs → 503 honest).
- **`components/ChatBox.tsx`** — barge-in echo guard 500ms → 1000ms and
  now counts from **real audio start**: greeting and reply `speak()`
  calls pass `onStart` which resets `speakStartedAtRef` when sound
  actually begins, not seconds earlier at the speak() call.

**Kept intact:** Gemini Sulafat first, ElevenLabs second, browser TTS last;
call-mode first sentence still starts fast (browser sentence streaming);
real barge-in ("ruk"/"bas"/"stop", "arre ruko", full sentence over her in
same script); 1.2s silence trigger; P0 800ms send→call guard; first-name
rule; warm persona; pricing; avatar face; English UI chrome.

## Verification (local, 2026-12-12)

- `npx tsc --noEmit`: **0 errors**
- `npm run build`: **PASS**
- `npm run check:ui-english`: **PASS**
- **Unit tests 41/41** (compiled `lib/voice.ts` standalone, stubbed deps):
  - Barge-in: exact echo, 1–2 misheard words, script-mismatch echo (short
    and long), her own "suno" echoed as "सुनो" — none trip. "रुक",
    "अरे रुको", "stop", real sentence over her — all interrupt.
  - Chunking: first chunk short, none over 320 chars, all text preserved,
    single long sentence hard-split.
  - Queue: prefetch of chunk N+1 starts before chunk N ends, play order,
    onStart/onEnd exactly once; first-chunk unavailable → false with no
    play/no onEnd; mid-reply failure → browser reads tail; superseded
    queue stops without onEnd; blocked play → no double-speak; one chunk
    error → skipped, rest plays.
  - (The first test run caught a real flaw — a ≥6-word rule for script
    mismatch still tripped on long echoes — and the rule was tightened to
    interrupt-word-only before this verification.)
- **10x smoke: 10 rounds × 6 routes (`/chat`, `/settings`, `/workers`,
  `/browser`, `/connectors`, `/profile`) — 60/60 HTTP 200**, slowest
  0.183s. Test server stopped afterwards.
- Targeted (local prod server, keys forced empty): `POST /api/voice` →
  **503 `voice-unavailable`/`no-key`** (honest, not 502); `GET /api/voice`
  → `engine: "gemini-tts-first"`. Built chat chunks contain the prefetch
  queue code.

## Honest limits — needs SANNI's phone test after push

- **No real Gemini audio here** — no valid key in this environment, so
  chunk synthesis latency, prefetch staying ahead on his 4G, and echo
  behaviour through his phone speaker are unverified until he tests
  after push + hard refresh. If his network is very slow, a later chunk
  can still arrive late — but the browser voice then reads the tail
  instead of silence/stutter.
- **Script-mismatch trade-off:** if replies are Roman Hinglish and
  recognition returns Devanagari, talking over her with a full sentence
  (no interrupt word) will not cut her off mid-reply — she finishes her
  short call reply, then listens. "Ruk"/"arre ruko" always works.
- Loud speakerphone echo can still, rarely, mis-recognise into an
  interrupt word; headphones make barge-in near-perfect.
- Gemini free-tier TTS limits still apply; quota exhaustion mid-reply
  now hands the tail to the browser voice instead of stopping.

---

# Round 2 — still ruk-ruk + khar-khar crackle (2026-12-12 ~11:00 IST)

**Status:** Built locally on top of `9a4fdb6e`. **NOT pushed** — SANNI
approves the push separately. Sync record untouched.
SANNI's live report after round 1: "Abhi bhi ruk-ruk kar bol rahi
hai" + "Radio jaisa feel ho raha hai, khar khar — jab signal nahi
milta hai tab karta hai, same waisa hi." Deploy was confirmed live
(engine `gemini-tts-first`, Sulafat), so not stale cache. His phone
screenshots showed 2.98KB/s and 130KB/s mobile data.

## Crackle cause (separate from gaps) — proven by sine sweep

Round 1's 24kHz→16kHz downsample was plain linear interpolation
with **no anti-alias filter**. Measured: 9/10/11kHz sine in →
7/6/5kHz alias out at **8296/7553/6783 of 12000 amplitude
(56–69%)**. Her sibilance ("s/sh") folded into harsh metallic
crackle — the khar-khar. Length, WAV header rate and clipping were
all correct (max sample exact); aliasing was the whole fault.
Chunk-join clicks and buffer underruns were checked: blobs were
fully downloaded before play (no partial-audio static), joins were
seconds apart (clicks alone could not explain continuous crackle),
but both are hardened anyway below.

## Gap causes remaining after round 1

1. **Prefetch one-deep, play-on-first-chunk:** chunk N+1 synthesis+
   download slower than chunk N playback ⇒ gap at every join.
2. **Barge-in still trippable by her own echo:** "arre/sun/suno/wait"
   were one-word interrupt words (she says arre/suno constantly),
   and twins for arre/अरे, stop/स्टॉप, wait/वेट were missing — an
   echoed "अरे" looked fresh even when her Roman reply said "arre".
3. **Remote system voice:** `pickVoice` preferred Chrome's network
   "Google हिन्दी" voice for streamed call replies — per-utterance
   network waits on slow 4G. Utterance-per-sentence boundaries too.
4. **Watch restart churn:** recognition (which streams mic audio to
   Google) restarted instantly on end/error, competing with the
   voice download on the same weak connection.
5. **`<audio>` element per chunk:** creation+decode gaps at joins.

## What changed (round 2)

- **`lib/audio-resample.ts` (new)** — windowed-sinc anti-aliased
  resampler (cutoff 7.2kHz, 97 taps) + 6ms PCM edge fades.
  Sine sweep after: flat to 6.5kHz, 7kHz at 85% (−1.4dB), alias
  products ≈0 (≤1 of 12000), no clipping, exact length.
- **`app/api/voice/route.ts`** — Gemini PCM → anti-aliased 16kHz →
  edge fades → **MP3 32kbps (~4KB/s vs 32KB/s WAV, 8× smaller)**
  via `@breezystack/lamejs` (pure JS; original lamejs crashes in
  Node with missing globals — tested and rejected; ffmpeg is not
  available on Vercel serverless). Measured: 10s speech encodes in
  ~0.5s, valid MP3 frames, 480KB package. Encode failure ⇒ WAV
  fallback, never silence. **Answer to SANNI's question: BOTH
  client pre-buffering AND server-side MP3 compression ship.**
- **`lib/voice.ts`**
  - **Jitter/pre-buffer:** playback + onStart wait for 3 chunks —
    the whole reply when ≤3 chunks (normal call reply).
  - **Bandwidth detection + instant fallback:** download speed
    measured from the byte stream (synthesis time excluded). Under
    ~8KB/s (2× the 4KB/s MP3 rate; the WAV-era 35KB/s figure would
    misfire) the queue returns false at once and browser voice
    speaks the whole reply — no waiting through stutter.
  - **Depth pipeline:** all chunk fetches queued up front, max 3
    concurrent; decode-ahead while previous chunk plays.
  - **Gapless Web Audio:** one AudioContext, decode + schedule
    back-to-back, 5ms micro fade in/out per chunk; `unlockVoiceAudio()`
    resumes the context inside the Call-tap gesture; any Web Audio
    failure/suspension falls back to the `<audio>` element path.
  - **Barge-in:** hard words (ruk/ruko/bas/stop/chup) alone stop
    her; soft words (arre/sun/suno/wait) need another fresh word;
    all Roman↔Devanagari twins present; spoken set includes twins.
    "Arre ruko" still interrupts; echoed "arre/अरे" never does.
  - **Chunks:** first ≤90 chars, later ≤360, hard-split 420 — fewer
    synthesis round trips.
  - **`pickVoice` prefers local voices** (instant, offline) over
    remote network voices; SentenceSpeaker merges queued sentences
    into one utterance (≤320 chars) and reports real audio start.
- **`components/ChatBox.tsx`** — `unlockVoiceAudio()` on Call tap;
  streamed-reply echo guard counts from real utterance start;
  barge-watch restart backoff 700ms (end) / 2500ms (error).
- **`package.json` / `package-lock.json`** — `@breezystack/lamejs`
  1.2.7 added (server-side only; not in the client bundle path).

**Kept intact:** Gemini Sulafat → ElevenLabs → browser voice order;
first word still fast (short first chunk, parallel fetch); real
"ruk" interrupts instantly; 1.2s silence trigger; P0 800ms
send→call guard; persona/tone/pricing/avatar face; English UI.

## Verification (round 2, local)

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- **Unit tests 32/32** (compiled `lib/voice.ts` + `lib/audio-resample.ts`
  standalone): sine passband/alias/clipping/fade-edge checks;
  barge-in echo suite (exact echo, arre/अरे/सुनो alone, full
  Devanagari echo — no trip; ruk/रुक/arre ruko/real sentence —
  trip); chunking; slow-network queue simulation (fetch 300ms vs
  play 150ms: pre-buffer before first play, mid gaps 0–1ms);
  slow-download instant browser fallback; decode-ahead order;
  short-reply full buffer; unavailable/mid-failure paths.
  (First run caught 3 real flaws — filter sharpness, "arre ruko",
  fetch-slot idling — all fixed before this verification.)
- **10x smoke: 60/60 HTTP 200**, slowest 0.177s. Targeted: keys
  forced empty → `POST /api/voice` 503 `voice-unavailable/no-key`
  (honest, not 502); `GET /api/voice` engine `gemini-tts-first`.
  Test server stopped afterwards.

## Honest limits (round 2)

- No real Gemini key/phone/network here: Sulafat MP3 quality,
  Web Audio scheduling on his Android Chrome, and pre-buffer feel
  on his 4G need his post-push listening test. First word now
  waits for the pre-buffer (short replies: whole reply synthesised
  in parallel first) — smoother, slightly later start; that is
  the trade SANNI asked for.
- If his connection is under ~8KB/s at reply time, she speaks in
  the browser voice for that reply (by design — no stutter).
- MP3 at 32kbps caps audio bandwidth ~7.5kHz; clean speech, a
  touch less air than WAV. Crackle must be gone; if any remains,
  it is not aliasing/joins/underrun by the checks above.

---
**Pushed:** commit `9a4fdb6e` on `main` (parent `e013b393`), 2026-12-12. This stamp is local-only and rides on the next push.

## Round-2 push stamp (local only — rides next push)

Pushed to GitHub `main` as commit `306a9765553e9f051c148c0f32af90021c042d16`
(parent `9a4fdb6e`) on 2026-12-12. Files: lib/audio-resample.ts,
lib/voice.ts, app/api/voice/route.ts, components/ChatBox.tsx,
package.json, package-lock.json, VOICE_STUTTER_FIX.md — 7/7 verified
identical local vs remote after push.

---

# Round 3 — still ruk-ruk, ONLY on calls (2026-12-12 ~11:49 IST)

**Status:** Built locally on top of `306a9765`. **NOT pushed** — SANNI
approves the push separately. Sync record untouched.
SANNI after round 2: first "Theek Ho gya", then "Abhi bhi wahii
problem Ho raha, problem pata nhi chal Raha hai kaha se ho raha
hai" — and the key narrowing answer: **"Calling pe sirf"** (only on
calls; chat read-aloud is fine). Read-aloud and calls share the TTS
route/MP3/resampler, so those are probably fine. The bug lives in a
call-only path. Two rounds of guessing is enough — this round ships
a diagnostics mode to get real data from his device, plus fixes for
what code evidence already supports.

## The call-only difference that matters most (evidence)

Chat read-aloud speaks the FINISHED reply via `speak()` → Gemini
Sulafat MP3, pre-buffered. Call mode instead spoke the reply
SENTENCE BY SENTENCE as it streamed, through the **browser voice**
(`SentenceSpeaker`, deliberately — per-sentence server calls were
the old delay). On a phone with no local Hindi system voice, that
browser voice is Chrome's **network** "Google हिन्दी": every
utterance is synthesised over the same 2.98–130KB/s connection,
plus the LLM stream itself can starve the speaker between
sentences. Either one is ruk-ruk that read-aloud never shows.
**Fix:** streamed call voice now runs ONLY when the picked system
voice is local (`localService`); otherwise the finished reply
speaks via `speak()` (Gemini, pre-buffered) exactly like
read-aloud. A 900ms/2-sentence jitter buffer also guards the local
path's first utterance. Trade: first word waits for the full short
call reply + synthesis; smoothness wins, per SANNI's complaint.

## Suspects checked, with evidence

1. **Gemini free-tier rate limits mid-reply — REAL, fixed.** Any
   503 (including transient quota 429) set `serverVoiceKnown=false`
   for the whole page load: remaining chunks and every later reply
   silently switched to the browser voice. Now the route's reason
   is read; only no-key/bad-key poison the flag. A transient chunk
   failure (network/502) retries once before any voice switch, and
   a chunk play-error reads chunk+tail in browser voice instead of
   silently skipping words.
2. **MP3 encoder padding — measured, minor, trimmed.** lamejs
   chunks carry ~80–96ms extra frame samples (1s PCM → 17280 frame
   samples); Chrome decode does not trim encoder delay, so joins
   had that much dead air. Same joins exist in read-aloud, so not
   the call-only culprit. Decoded chunks now get silence-edge
   trimming (max 150ms/edge, keep 10ms), unit-tested.
3. **Device sample-rate mismatch — unlikely.** `decodeAudioData`
   resamples 16kHz MP3 to the context rate (usually 48kHz) with a
   high-quality resampler; no artefact path found. Diagnostics log
   ctx rate/state + decoded durations to confirm on his phone.
4. **Pre-buffer drain / one-time speed measure — REAL, fixed.**
   Bandwidth was measured once, on chunk 1, download only. If
   synthesis+download of a chunk takes longer than the chunk plays,
   a 3-chunk buffer drains mid-reply however fast the download is.
   Now: if chunk 1's total fetch time exceeds its speech seconds,
   the WHOLE reply buffers before play. (Test caught a real bug
   here: awaiting not-yet-started fetches resolved instantly.)
5. **Synthesis latency variance — covered by 4** and logged per
   chunk (route now sends engine + synth-ms headers).
6. **Mic watch / recognition restarts — logged, not yet convicted.**
   Recognition streams mic audio to Google while she speaks,
   competing for the weak connection; restarts churn it further.
   Diagnostics log every barge-in trip (with the word) and every
   watch restart, so his screenshot convicts or clears this.
7. **Camera vision load — logged.** Frame capture+describe runs
   before the reply (4s cap); diagnostics log camera on/off and
   vision ms per turn. Only relevant when his camera is ON.

## Voice diagnostics mode (the point of this round)

- **Settings → Voice → "Voice diagnostics" toggle** (English UI,
  OFF by default; only the toggle flag persists).
- Call screen and chat (read-aloud / after call ends) show a live
  log panel for the LAST reply: path (call-stream / call-speak /
  greeting / read-aloud), browser voice name + local/REMOTE, camera
  + vision ms, chunk count, per-chunk engine/format/bytes/fetch ms/
  synth ms/download KB/s, pre-buffer target, BUFFER WAIT and GAP
  lines, decode durations + AudioContext rate/state, stream
  sentence queue + STREAM STARVATION waits, utterance errors,
  barge-in trips with the word, watch restarts, every fallback
  switch with its reason.
- **Copy log** button; panel stays after the call ends.
- Privacy: log is memory-only on his device, never uploaded or
  stored; numbers/timings/engine names only — no audio, no
  transcripts (the single barge-in word excepted, in memory only).
  OFF = one boolean check per log call, zero behaviour change.

## What SANNI must do after push

1. Hard-refresh, Settings → Voice → **Voice diagnostics ON**.
2. One normal call (2–3 replies), then screenshot the log panel
   (or tap **Copy log** and paste it) and send it.
3. The log will name it: REMOTE browser voice / stream starvation /
   buffer waits / barge-in trips / quota fallback / slow synth.

## Verification (round 3, local)

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- **Unit tests 12/12** (compiled `lib/voice.ts` +
  `lib/voice-diagnostics.ts` standalone): diagnostics off-by-default
  + no-op logging + only-flag persistence + last-reply replacement
  + off-clears; silence-trim padding/cap; transient chunk retry
  without voice switch; play-error reads chunk+tail; starving
  pipeline buffers all 5 chunks before first play; slow-download
  fallback; barge-in echo vs "ruko" unchanged.
- **10x smoke: 60/60 HTTP 200**, slowest 0.156s. Targeted: local
  keys empty → `POST /api/voice` 503 `voice-unavailable/no-key`
  (honest). Test server stopped afterwards.

## Honest limits (round 3)

- Still no real key/phone/network here. The local-voice gate is
  code-evidence-strong for "calling pe sirf", but if his phone HAS
  a local Hindi voice, streamed replies still use it and the
  culprit is elsewhere — the diagnostics screenshot decides.
- Non-local-voice phones now wait for the finished reply before
  Zaara speaks in calls (smoother, slightly later first word).
- Barge-in watch network competition is logged, not removed: real
  "ruko" must keep working.

---

## Round 3 — pushed

- Commit: `c96373bf630ab3d467c458f0e99c23090998b80b` (parent `306a9765`), pushed 2026-12-12 ~11:54 IST with SANNI's approval.
- 8 files, remote blob SHA check 8/8 MATCH.
- This stamp section is local-only and rides on the next push.

---

# Round 4 — still ruk-ruk on calls, no diagnostics screenshot (2026-12-12 ~12:20 IST)

**Status:** Built locally on top of `c96373bf`. **NOT pushed** — SANNI
approves the push separately. Sync record untouched.
SANNI after round 3: "Abhi bhi problem theek nhi hoa, samjh me nhi
aa raha problem aa k ho kaha raha hai." No diagnostics screenshot
sent (toggle may never have been enabled). Problem is CALL-ONLY;
chat read-aloud is fine. His mobile data: 2.98–130KB/s in
screenshots. Round 4 attacks call-mode NETWORK CONTENTION: in a
call, everything shares that one weak connection at once —
recognition upload, chat stream, vision frame upload, TTS chunk
downloads, even avatar-video 404s. Read-aloud has none of it.

## Suspects investigated, with code evidence

1. **Vision frame upload on the critical path — CONFIRMED.**
   `fetchReply` AWAITED `describeVisionFrame` before the chat
   request even started, capped only by a 4s abort. Frame ≤40KB
   JPEG ≈ 53KB base64 JSON: at 2.98KB/s uplink that is ~18s of
   upload, so on his worst link every camera-on turn saturated
   the uplink for the full 4s, delayed the chat request by 4s,
   and burned Gemini quota on the same key as chat + TTS.
   (Only when camera is ON — unknown whether he tests that way;
   fixed regardless, audio must always win.)
2. **Recognition competing during download — CONFIRMED.**
   Barge watch started BEFORE `speak()` (greeting, reply, first
   streamed delta), so continuous recognition streamed mic audio
   to Google through the whole synthesis+download wait — uplink
   saturation delaying ACKs and stalling the voice download on
   the same radio. Watch restarts churned it further.
3. **Gemini free-tier quota mid-reply — REAL.** Greeting + every
   turn's chunks (up to 3 concurrent TTS calls) + vision + chat
   all burn one free-tier key. A 429 on chunk 2 of a pre-buffered
   reply still switched to the browser voice mid-sentence,
   because pre-buffering awaited fetches without checking them.
   Short call replies were also split into 2–3 chunks (2–3 TTS
   calls) for no benefit.
4. **Avatar video junk requests — CONFIRMED, call-only.**
   `VideoAvatar` mounts only in the call overlay. None of the 5
   clips exist in the repo (only `.gitkeep`), yet all 5
   `<video preload="auto" autoPlay>` fetched at call open, each
   404 → legacy-name retry → 3 more retries 3s apart: ~20 junk
   requests churning the weak connection during the greeting.
5. **Phone CPU — minor, hardened.** Interim recognition results
   re-rendered the whole chat screen many times/sec; vision
   capture could run 5 synchronous canvas JPEG encodes. Stream
   flush was already coalesced (120ms) + persist throttled.

## What changed (round 4)

- **`lib/vision-frame.ts`** — `visionFramePlan(measuredBps,
  ttsBusy)`: skip the frame when TTS is in flight or measured
  download <12KB/s; 320px small frame + 1.5s cap under 50KB/s;
  normal frame + 2.5s cap (was 4s) otherwise. Pure, unit-tested.
- **`lib/voice.ts`**
  - Remembers last measured TTS download speed (60s expiry) +
    `isServerVoiceBusy()` for the vision planner.
  - Known-slow link (<8KB/s measured recently): browser voice
    speaks the whole reply at once, no 10s+ chunk download to
    rediscover it.
  - Short reply (≤300 chars — the normal call reply) = ONE TTS
    chunk: one Gemini call, no joins, less quota burn.
  - Max 2 concurrent chunk fetches (was 3).
  - **One-voice rule:** any pre-buffered chunk failed (quota)
    ⇒ queue returns false BEFORE playback; whole reply speaks
    in one browser voice. No mid-sentence voice switch.
  - TTS fetches carry `priority: "high"`.
- **`components/ChatBox.tsx`**
  - Vision: plan-driven skip/shrink/cap, fetch `priority:
    "low"`, last mood description reused ≤60s when a frame is
    skipped/times out (cleared on camera-off/call-end), every
    decision logged to diagnostics.
  - Barge watch starts at REAL audio start (greeting, reply,
    streamed speaker) — recognition stays off while voice
    downloads. Real "ruko" still interrupts once she speaks;
    interrupting during the pre-buffer wait is the trade.
  - Interim text paint throttled to ~7fps (transcript +
    silence countdown still update on every result).
- **`components/VideoAvatar.tsx`** — `preload="none"`, no
  autoPlay: only the active clip ever fetches. Never-loaded
  clips fail once (photo shows); retry loop kept only for a
  clip that had loaded before (mid-call blip).
- **Diagnostics effortless:** panel auto-highlights with a big
  amber **Copy log** button when the log recorded a problem
  (gap/buffer-wait/failed/voice-switch/barge-in/starvation/
  remote voice/vision skip), auto-scrolls to the newest line,
  and already stays visible after the call ends. Still OFF by
  default; only appears when SANNI enabled it.

**Kept intact:** Gemini Sulafat → ElevenLabs → browser voice;
real "ruko" interrupts; 1.2s silence trigger; P0 800ms
send→call guard; kids-mode vision OFF; frame ephemeral/never
stored; persona/tone/pricing/avatar face; English UI chrome.

## Verification (round 4, local)

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- **Unit tests 21/21** (compiled `lib/voice.ts` +
  `lib/voice-diagnostics.ts` + `lib/vision-frame.ts` standalone):
  vision plan skip/shrink/cap at 2.98/11/30/130KB/s + TTS-busy;
  slow-uplink arithmetic (40KB frame at 2.98KB/s >10s ⇒ skip);
  plan-step frame picking; short reply = 1 chunk, long reply
  chunks + text preserved; quota failure in pre-buffer ⇒ queue
  false, zero played, no tail switch (one voice); healthy queue
  order/onStart/onEnd; 3KB/s measured download ⇒ instant
  fallback; max 2 concurrent fetches; diagnostics problem
  detection (gap/vision-skip yes, clean log no); barge-in echo
  vs "ruko" unchanged.
- **10x smoke: 60/60 HTTP 200**, slowest 0.171s. Targeted:
  `POST /api/voice` → 503 `voice-unavailable/no-key` (honest,
  no key in this environment). Test server stopped afterwards.

## Honest limits (round 4)

- Still no real key/phone/network here, and still NO diagnostics
  screenshot from SANNI — which contention source dominates on
  his phone (vision upload vs recognition vs quota vs avatar
  404s) is code-evidence-ranked, not device-proven. The
  auto-highlighted Copy log after one diagnostics-ON call
  settles it.
- If his camera is OFF during calls, suspect 1 never fired;
  suspects 2–4 still apply.
- At a true ~3KB/s, no server voice can stream; she will speak
  in the browser voice for those replies (by design) or wait
  for one buffered chunk. Smooth beats Sulafat at that speed.
- Barge-in during the pre-buffer wait no longer interrupts
  (watch starts at audio start); once she speaks, "ruko" works
  as before.
- Long read-aloud replies can still switch voice on a chunk
  failure beyond the pre-buffered set (rare; call replies are
  fully pre-buffered and covered by the one-voice rule).

---

**Round-4 push stamp (local-only, rides next push):** pushed 2026-12-12, commit `4ba3d8ee19c7019de6fc308fe94159469a44346a` (parent `c96373bf`), 7/7 files verified identical local vs remote. SANNI phone test + diagnostics Copy log pending — do NOT claim stutter fixed until he confirms on call.

---

# Round 5 — REPRODUCED AND MEASURED: server voice is down (2026-12-12 ~12:55 IST)

**Status:** Built locally on top of `4ba3d8ee`. **NOT pushed** — SANNI
approves the push separately. Sync record untouched.
SANNI after round 4: "Firr bhi nhi hoa." Still no diagnostics log.
Round 5 stopped guessing and measured the LIVE pipeline directly.

## Live measurement (2026-12-12 ~13:00 IST, from this machine)

POST `https://zaara-your-smart-personal-ai-assist.vercel.app/api/voice`
`{text, locale:"hi"}` — exactly the client's request shape:

| Batch | Requests | Result |
|---|---|---|
| 8 short Hindi replies back-to-back | #1–#7 **502 voice-failed** (~0.5s each), #8 200 MP3 12,816 bytes, 2.78s | 1/8 |
| Same succeeded text ×3, same failed text ×3, "Haan." ×2 | all **502** (~0.4s) | 0/8 |
| 4 more, 5s apart | all **502** (~0.4s) | 0/4 |
| **Total** | **19 of 20 failed** | **5% success** |

- The one success decoded cleanly: valid MP3, ~3.2s for 43 chars.
- Chat API is healthy: call-mode stream first token 1.62s, full
  reply 1.62s; JSON reply 3.71s. The brain works; the VOICE
  upstream does not.
- Fast ~0.4s failures = upstream rejecting immediately (Gemini
  TTS quota/upstream error), not network slowness.

**Proven cause:** Gemini TTS (free tier, same key as chat/vision)
is effectively down/exhausted right now, and ElevenLabs quota was
already gone. So nearly every call reply tried Sulafat, failed,
and fell to the phone's browser NETWORK voice on 2.98–130KB/s —
the ruk-ruk that survived rounds 1–4. The rare success flipped
the voice reply to reply. Chat read-aloud felt fine because the
finished reply speaks in one browser-voice pass; calls exposed
every failure.

**Code flaw that made it worse:** `tryGeminiTts` only tried the
fallback model on 404. Every 5xx/empty-audio failure returned
"failed" immediately → route answered transient 502 → client
retried the dead server on every chunk of every reply.

## What changed (round 5)

- **`app/api/voice/route.ts`**
  - Fallback model now tried on ANY failure (5xx, quota, empty
    audio, network), not only 404 — per-model quota is separate.
  - Persistent failure classified **503 voice-unavailable with
    the real reason** (`quota` / `upstream-<status>` /
    `empty-audio`), never a transient 502 the client retries
    forever.
- **`lib/voice.ts`**
  - **One-voice call rule:** after 2 consecutive failed speak()
    queues, server voice is marked down for 5 minutes — the
    WHOLE call speaks in one consistent browser voice, no
    per-reply retry, no voice flipping. Then one probe may
    recover Sulafat.
  - **Greeting/repeated-text audio cache** (exact text, max 4):
    repeated phrases cost zero quota.
  - Short call reply already = one TTS call (round 4).
- **`components/ChatBox.tsx`** — honest on-screen note during
  calls when Sulafat is down: "Sulafat voice is temporarily
  unavailable — speaking in browser voice." (English UI chrome.)

## Verification (round 5, local)

- Live measurement table above (20 voice requests, chat latency).
- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- **Unit check (compiled lib/voice.ts standalone, stubbed fetch
  503/quota + browser voice):** after 1 failed speak down=false;
  after 2 down=true; third speak made **0 server fetches** —
  whole call one voice, proven.
- **10x smoke: 60/60 HTTP 200**, slowest 0.161s. Local voice
  route (no key here): 503 `voice-unavailable/no-key` — new
  classification works. Test server stopped afterwards.

## Honest limits (round 5)

- **Code cannot create quota.** If Gemini free-tier TTS stays
  exhausted, Zaara will speak in the browser voice (one
  consistent voice + on-screen note) until quota resets or
  SANNI adds a paid/alternate key himself in Vercel env. The
  fallback-model retry may recover Sulafat sooner if per-model
  quota differs — only live traffic after push proves it.
- Browser voice on his phone may still be the network voice;
  one consistent voice + no retry stalls is smoother, not
  Sulafat. Real fix for quality = quota/key, SANNI-side.
- Still no diagnostics screenshot; the live measurement made it
  unnecessary this round.
