# Live Screen + Auto-Retry + Evidence Fix + Call Button — 15 Dec 2026
Created & Architected by Sanni Thakur · Local only, NOT pushed
(Same batch as Founder credit — see FOUNDER_CREDIT_BUILD.md)

## Live Screen Guide (SANNI: "Live screen wala karo", Gemini-jaisa)
- Entry: chat + menu "Live screen guide" AND live-call bottom row
  big round buttons **Camera | Screen share | Photos** (56px,
  English labels; existing Speaker/Mic/End kept, row wraps on
  mobile). No Gemini branding/logo/text copied; Zaara pehchan kept.
- Warning before start (password/OTP/bank mat dikhao), explicit
  tap + browser permission (getDisplayMedia) only.
- LIVE indicator bar + big red **Stop live screen** (48px) +
  **Look now** on-demand, in chat and in-call.
- Frame every **5 seconds** (960px JPEG), skipped while a guidance
  reply is in flight — no queue, lag/quota safe. First frame ~0.4s.
- Each frame → `/api/vision` mode `screen-guide` → one short step
  in user's language ("ye wala button dabao"), shown in LIVE bar.
- Frames RAM-only: never recorded/saved to chat/session/storage.
- Stop / browser stop / end call: every track stops immediately.
- Kids mode OFF. Permission denial + unsupported browser: warm
  honest message + screenshot alternative.
- Guide only — no phone/computer control claim, persona updated.
- Limits: many mobile browsers cannot getDisplayMedia (honest
  message + screenshot path); in-call guidance is text in the LIVE
  bar (call voice loop owns audio); Photos in-call attaches the
  photo for after the call (existing upload path).

## Auto-retry (phone evidence: error twice before success)
`lib/auto-retry.ts` + `sendChat` wrapper: no word received +
failure + no consequential action (confirmed Gmail send /
image-video generation) → one silent retry after 2s. Partial
stream never retried. Error only after second failure.

## Evidence-leak fix (MFCC answer tail)
Root cause: "aasan bhasha" matched yog "aasan" → heritage gate
opened → evidence paragraph appended. Yog pattern now needs yog
context; `stripEvidenceLeak` also removes the note/disclaimer
from non-heritage replies even if the model writes it.

## Call button visible (SANNI screenshot)
Composer right side: waveform-only round icon → premium pill
**📞 Call** (phone icon + English label, 44px+ target, gradient),
same startCall flow, swaps with Send as before.

## Files
New: `lib/live-screen.ts`, `lib/auto-retry.ts`,
`scripts/check-live-screen.mjs`, this note.
Changed: `components/ChatBox.tsx`, `app/api/vision/route.ts`,
`app/api/chat/route.ts`, `lib/persona.ts`, `lib/chat.ts`,
`lib/ancient-wisdom.ts`, `scripts/check-galti-free.mjs`,
`scripts/check-call-bottom.mjs`.
Plus Founder batch: `lib/credit.ts`, `lib/config.ts`,
`scripts/check-credit.mjs`, `FOUNDER_CREDIT_BUILD.md`.

## Tests
- check-live-screen 15/15, check-galti-free 35/35 (auto-retry +
  evidence + table), check-credit 27/27, check-ancient 57/57,
  check-call-bottom 8/8, check-feel-batch2 20/20
- TypeScript clean, production build PASS, all check scripts PASS

## Phone test after push (SANNI)
1. Chat kholo — right side **Call** pill saaf dikha?
2. Call → bottom row Camera | Screen share | Photos dikhe?
3. Screen share → warning → Start → LIVE bar + guide step aaya?
4. Stop dabao — turant band, "ab screen nahi dekh sakti" aaya?
5. MFCC sawal dobara — jawab ke end me evidence paragraph NAHI?
6. About/Profile — Founder line dikhi? Share — Founder credit aaya?

Score honest 89/100 until phone proof. Push only on SANNI approval.

## Smoothness (SPA / caching / CDN / Optimistic UI)
Already existed: Next.js SPA on Vercel CDN, local-first storage,
optimistic user message persisted instantly on send, typing dots,
token streaming (SSE `data: {"token"}` -> onToken, throttled
flush), chat skeleton loading, memoised rows, lazy ShareModal.
Added this batch: Settings + Connectors skeleton loading pages,
idle route prefetch (/settings, /connectors) + menu Link prefetch,
tap feedback (active:scale) on chips/menu, thinking shimmer text
lines sized like reply lines (min-height, no layout shift),
error rollback made explicit: failed turn keeps the user message
visible with a **Retry** button (regenerate re-asks from the same
user message; nothing silently vanishes).
Frontend state: React useState/useRef/useCallback in ChatBox +
localStorage persistence (lib/memory.ts sessions/profile/memory);
no Redux/Zustand/Jotai/MobX in package.json. Streaming typing
effect: yes, real server token streaming, no fake typing delay.
