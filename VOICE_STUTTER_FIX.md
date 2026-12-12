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
