# Mobile Audit Fix — 2026-12-13

Base: HEAD `30fc42cf` (Phase 51–100 live). **NOT pushed** — SANNI approval pending.
Score: **89/100 honest** — 90 still needs SANNI's phone proof (photo-to-video / Gmail connect). This round removes mobile friction; it does not claim the last point.

## Checklist audit

### 1. Keyboard / input bar — was mostly right, iOS gap fixed
Already present: `interactiveWidget: "resizes-content"`, `viewportFit: "cover"`,
sticky composer with `env(safe-area-inset-bottom)`, 100dvh shell.
Gaps fixed:
- Composer text was 15px → iOS Safari auto-zoomed on focus and shoved the
  bar behind the keyboard. Composer is now 16px, and all fields are 16px on
  coarse-pointer (touch) devices only; desktop design untouched.
- iOS overlays the keyboard instead of resizing the layout. New
  `lib/mobile.ts` `keyboardInsetPx()` + a `visualViewport` listener in ChatBox
  set `--zaara-kb`; the sticky composer lifts by exactly the covered height
  (capped at 60% of viewport). Where the layout already resized (Chrome
  Android) the inset is 0 — no double lift.

### 2. Touch targets 44px — audited, small ones raised
Already 44px+: Settings back arrow (h-11 w-11), mic, menu rows, call controls
(56px), message actions, composer buttons.
Raised to 44px: VoiceButton text variant (~20px → min-h-44), image/video
Download links (text-xs inline → min-h-44), Header logo link (min-h-44).

### 3. Camera/mic permission + screen sleep — wording + wake lock added
- Camera denied was a terse "Camera permission not given". Now
  `permissionHelp()` says what happened, that the call continues voice-only,
  and exactly how to allow it (address-bar site icon → Site settings →
  Camera → Allow → tap again). Busy-device and no-device get their own lines.
- Mic unavailable in a call showed only a "Retry" label; now the same clear
  help appears in the call.
- Wake Lock: during a call Zaara requests `navigator.wakeLock` "screen",
  re-asks when the tab returns to the front, releases on call end. Where
  unsupported/denied she shows an honest note ("This browser cannot keep the
  screen awake…") instead of pretending.

### 4. Offline — shell made resilient + honest banner
- Service worker shell used `cache.addAll` (all-or-nothing): one missing
  file sank the whole offline shell. Now each file caches on its own
  (`Promise.allSettled`), cache bumped to `zaara-shell-v2`. `/api/*` still
  never cached.
- Chat now shows an offline banner: "You are offline. Old chats, notes and
  trackers on this device still work — new replies need the internet."
  (online/offline listeners, initial state from `navigator.onLine`.)

### 5. 360px width — no horizontal scroll
- `overflow-x: clip` on html/body (clip, not hidden, so sticky keeps working),
  long words wrap (`overflow-wrap: anywhere`), `pre`/`table` contained with
  their own scroll, images/video `max-width: 100%`.
- Composer textarea `min-w-0` so it can shrink instead of pushing buttons out.
- Call controls verified by measure: 4×64px + gaps = 304px < 360px.

### 6. Memory clear — already red + two-tap, now expires
Red "Clear all memory" with two-tap confirmation already existed. Gap: the
armed confirmation never expired, so a stray tap minutes later could wipe
memory. It now disarms after 6 seconds.

## Files
New: `lib/mobile.ts`, `scripts/check-mobile-audit.mjs`, this note.
Changed: `components/ChatBox.tsx`, `components/VoiceButton.tsx`,
`components/Message.tsx`, `components/Header.tsx`, `app/settings/page.tsx`,
`app/globals.css`, `public/sw.js`, `package.json`,
`scripts/check-phase1620.mjs` (composer class string updated).
Persona, voice, face, pricing untouched. English UI chrome kept.

## Verification
- `check-mobile-audit` **30/30**
- All 26 check scripts PASS (medical 90, connectors 101, language 95,
  science-lab 67, phase51100 112, phase1620 39, pwa 25, UI-English PASS, …)
- `tsc --noEmit` clean, `next build` PASS
- Smoke 60/60 (6 routes × 10, all 200); `/sw.js` serves the new shell code
- Secret scan clean

## SANNI phone tests after push
1. Chat me type karo — keyboard ke upar input bar saaf dikhna chahiye, page zoom nahi hona chahiye.
2. Call kholo, camera band rakho permission deny karke — saaf message aana chahiye, call chalti rahegi.
3. Lambi call me screen soi nahi (agar browser support kare); nahi to imaandaar note dikhega.
4. Internet band karke Zaara kholo — purani chat khulegi, offline banner dikhega.
5. Settings → Clear all memory ek baar dabao, 6 second ruko — button wapas normal ho jayega.


Pushed: commit 7fbf9605 (parent 30fc42cf), 2026-12-13. Stamp rides next push.
