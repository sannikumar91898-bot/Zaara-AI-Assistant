# Phase 8 — PWA installable Zaara (local build, push approval pending)

Researcher: Sanni Thakur | Assisted by Zaara AI

## What was built
- `app/manifest.ts` — installable manifest: Zaara, start `/chat`, standalone
  portrait, theme/background `#17131f`, icons 192/512 + maskable.
- `app/icons/[size]/route.ts` + `lib/avatar-icon.ts` — 512x512 PNG of the
  existing avatar `public/avatar/zaara-face.webp`, embedded as text
  (snapshot pushes are UTF-8 only; icon renderer cannot decode WebP).
  192/180 requests get the same PNG, browsers scale down. No new face.
- `public/sw.js` — service worker offline shell: pages + static cached,
  network-first navigation, honest `/offline` fallback.
  `/api/*` is NEVER cached — replies/voice/connectors stay live-only.
- `app/offline/page.tsx` — honest offline page ("replies need internet").
- `components/PwaInstall.tsx` + `lib/pwa.ts` — Settings > Install app:
  real `beforeinstallprompt` Install button when the browser offers it,
  installed state, Android/iOS manual guides, notification permission
  door (asked only on tap) + local test notification.
- Layout: manifest link, Apple web-app meta, apple icon, SW registrar.

## Honest limits
- Server push notifications are NOT set up — Zaara cannot message while
  the app is closed, and the UI says so plainly. No fake push.
- Offline = pages open; chat replies still need internet.
- iOS install is manual (Share > Add to Home Screen) — guide shown.

## Capacitor check
- `capacitor.config.ts` present: appId `in.gitatalk.zaara`, live-URL
  method loading the deployed `/chat`, splash/status bar set.
- No `android/` folder committed; SANNI runs `npx cap add android` on
  his computer when Play Store time comes (see CAPACITOR_SETUP.md).
  PWA now, Play Store later when money/traffic justify it.

## Phone test (after push + ~2 min Vercel + hard-refresh)
1. Settings > Install app — Install Zaara button or browser-menu guide.
2. Install, open from home screen — full-screen, Zaara icon.
3. Airplane mode, open Zaara — pages/offline note, no fake replies.
4. Allow notifications > Send test notification — local notification.

Pushed: 9f3c49dab23a76d6d669b971da0a86f73a59c4d1 (parent 62d19090)
