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
