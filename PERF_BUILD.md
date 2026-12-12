# PERF_BUILD — INP / speed optimisation (2026-12-12)

SANNI approved: "Haan, speed aur tez karo". Evidence: his Interaction
Timing paste — most renders 50–120ms, worst input delay 506.1ms,
`#chat-input` re-rendering constantly, message rows re-rendering.

Local only, no push. HEAD before: `3a8723d1` (credit).

## Root causes found
- `input` state lives in ChatBox, so every keystroke re-rendered the
  whole tree: every `Message` row (with text parse + code highlight),
  preview cards, avatar stage.
- Per-keystroke scans in render: `sceneMood(messages)`,
  `resolveFalPhoto(messages, …)` (incl. localStorage read),
  `transcriptText()` built on every render for the closed ShareModal.
- Long chats rendered every message row; offscreen rows still
  laid out/painted.
- Streaming persist wrote whole-session JSON to localStorage every
  ~500ms — main-thread work that can block input.

## Changes
- `components/Message.tsx`: `memo(Message)`, text parse memoised per
  text, avatar `sizes="36px"`.
- `components/AvatarStage.tsx`: `memo(AvatarStage)`.
- `components/ChatBox.tsx`:
  - `memo(PagePreviewCard)`, `memo(MessagePagePreview)`.
  - History render cap: latest 60 rows, "Show earlier messages"
    (+60 each tap), resets per session. Nothing deleted.
  - `scene` + fal-photo presence memoised (no per-keystroke scan).
  - ShareModal + VoiceDiagnosticsPanel `next/dynamic` lazy;
    ShareModal mounts only when open (transcript built only then).
  - Stream persist throttle 500ms → 2s (final write unchanged);
    stream flush stays coalesced ~120ms.
- `app/globals.css`: `.msg-row { content-visibility: auto;
  contain-intrinsic-size: auto 140px; }` — offscreen rows skip
  layout/paint.
- `scripts/check-perf.mjs` + `check:perf` guard (11 checks).
- Mood glow/world scenes already transform/opacity-only and pause
  rotation when tab hidden — verified, unchanged.
- ChatSidebar deliberately NOT lazy-loaded (always visible on
  desktop; dynamic import would flash).

## Measure
- Build before/after: `/chat` First Load JS 313 kB → 313 kB
  (lazy panels are small; the win is render work, not bundle).
- Expected: typing now re-renders composer + cheap chrome only;
  message rows/avatar/previews skip unless their props change;
  streaming flush re-renders only the streaming row.

## Verification
- tsc 0 errors, build PASS, UI-English PASS.
- Checks: perf 11/11, medical 78/78, co-pilot 50/50, ancient 57/57,
  exoplanet 20/20, self-research 57/57, credit 27/27.
- Smoke 10×6 routes = 60/60 (root 307→/chat, rest 200).

## SANNI test (after push + hard refresh)
1. Lambi chat kholo, type karo — akshar turant aane chahiye, atakna nahi.
2. Upar scroll karo — "Show earlier messages" dabane par purane message aayenge.
3. Jawab stream hote waqt scroll/type — smooth rehna chahiye.
4. Share button — modal khulna chahiye, Copy chat kaam kare.

## Pushed

Commit `5aece8baa46c84d3c56dba4cd8db686ea3a47928` on main (2026-12-12). This stamp section is local-only and rides the next push.

## Round 2 (2026-12-12 evening) — call long tasks

SANNI's new Interaction Timing: call caption paragraph input
delay 525.5ms, contextmenu 11.8ms, render 0.1ms, total 537.4ms
INP. Render was fine — the main thread was busy BEFORE the tap
was processed. Local only, no push. HEAD before: `5aece8ba`.

### Long-task sources found
- Live caption/interim chunks: every transcript piece setState'd
  ChatBox, re-rendering chat + call overlay + two MoodScenes;
  mood sentiment classified the whole growing caption per chunk;
  world-scene cue used fresh text + `Date.now()` every render and
  MoodScene answered with an extra setNow render.
- Call clock: 1s tick in ChatBox state re-rendered everything.
- Vision frames: up to five SYNCHRONOUS canvas.toDataURL JPEG
  encodes every ~3s of a camera call (+1024px photo downscale).
- Sessions storage: every persist JSON.parse'd + JSON.stringify'd
  ALL sessions synchronously.
- Lip-sync: --mouth-open written on <html> every rAF frame
  (document-wide style invalidation); analyser buffer allocated
  per 50ms tick.

### Changes
- `lib/idle.ts` (new): requestIdleCallback scheduler with timeout
  guarantee (setTimeout fallback).
- `components/ChatBox.tsx`: caption/interim paints coalesced
  ~120ms trailing (clears flush at once); `<CallTimer>` memoised
  component owns the 1s tick; mood sentiment idle-scheduled,
  latest text only; world cue throttled 1.5s with stable cueAt;
  vision capture + photo downscale async via canvas.toBlob
  (`canvasToJpegDataUrl`), live capture never overlaps itself;
  resize listener passive.
- `lib/vision-frame.ts`: `pickVisionFrameAsync` (awaited steps,
  input processed between encode attempts).
- `components/MoodScene.tsx`: memoised; cue-freshness no longer
  needs a setNow effect.
- `lib/mood-glow.ts`: lip-sync var ~30fps + write only on real
  change; analyser sample buffer reused (WeakMap).
- `lib/memory.ts`: sessions parsed-cache (raw-string key) +
  idle-coalesced writes with pagehide/visibility flush;
  deletions (list shrank) still write IMMEDIATELY — true
  deletion never waits for idle.
- `components/VideoAvatar.tsx`: pointerdown/touchstart unlock
  listeners passive.
- `scripts/check-perf.mjs`: 11 → 21 checks.

### Verification
- tsc 0 errors, build PASS (/chat 314 kB first load), UI-English
  PASS; perf 21/21, medical 78/78, co-pilot 50/50, ancient
  57/57, exoplanet 20/20, self-research 57/57, credit 27/27.
- Smoke 10×6 routes = 60/60.
- Honest limit: phone INP itself can only be re-measured on
  SANNI's device after push + hard refresh — call par caption
  aate waqt tap/long-press karke dekho, deri ghatni chahiye.

<!-- Push stamp (local, rides next push): round-2 + medical intent
     3-tier pushed 2026-12-12, commit a214baaef79e81c26fa74f9d58cf2159d478fd59,
     parent 5aece8ba, 13 files, remote blob SHA 3/3 match. -->
