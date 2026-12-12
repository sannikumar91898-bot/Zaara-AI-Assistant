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
