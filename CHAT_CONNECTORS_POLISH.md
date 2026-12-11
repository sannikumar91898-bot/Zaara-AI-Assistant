# Chat Screen + Connectors Polish — 2026-12-11

SANNI's order: (1) Chat Screen polish, then (2) Connectors Gmail mismatch
fix — both 100% polished first; Share Screen comes AFTER, not in this batch.
SANNI's 5 strict rules apply (zero-compromise, no broken UI, clean English
UI chrome ALWAYS, premium micro-interactions, local-first zero-lag,
screen-by-screen audit, test 10x before sending). Local only — nothing
pushed yet.

## Part 1 — Chat Screen: English-UI lock (the Hindi leak)

### What the live check found
After hard refresh, the chat page still showed Hindi UI labels — "Nayi
chat", "Apna sawaal likhein…", "Aapki chats", "सेटिंग्स" — even though
Settings shows "Always English".

### What the audit actually found
In the CURRENT code there is **no path** for those labels to render Hindi:
- `LanguageProvider.t()` is `translate("en", path)`; every `translate()`
  call in app/components/lib passes the literal `"en"`; no component
  reads `strings` with the stored locale.
- `locales/en.json` holds exactly ONE Devanagari value — `language.hindi
  => हिन्दी`, a language name shown in its own script on purpose.
- No hardcoded Hindi UI strings exist in `app/` or `components/`.

So the live Hindi was almost certainly a **stale build on the checked
device**: `/chat` is statically prerendered (○ in the build output), so
Vercel's edge can serve the pre-fix HTML + old JS chunk past a phone hard
refresh until it revalidates. That is a deployment-cache fact, not a code
path — but SANNI locked the rule anyway, so this batch makes the lock
**structural**, not just conventional:

### The lock (so it can never come back)
- **All locale-conditional UI strings removed** — notices, hints, banners
  and mic/call error toasts are English literals now:
  - `ChatBox.handlePhotoFile` notices, Kids-mode suggestion banner,
    fal.ai hint above the composer.
  - `MicButton` errors + `ChatBox.endCall` notice: `voiceMessage(code, "en")`.
- **Placeholder is now English:** `chat.placeholder` in `locales/en.json`
  is `"Ask Zaara anything..."` (replaces "Type your question…" and the
  old Hindi "Apna sawaal likhein…").
- **Loading screen:** `app/chat/loading.tsx` "Zaara aa rahi hai…" →
  "Zaara is on her way…".
- **Build-time guard — `scripts/check-ui-english.mjs`** (`npm run
  check:ui-english`): fails the build if (1) `en.json` holds Devanagari
  outside language names, (2) the placeholder drifts from "Ask Zaara
  anything...", (3) any UI file calls `translate()`/`getStrings()` with
  anything but `"en"` or passes the stored `locale` to `voiceMessage()`,
  (4) any pure-chrome file contains a `locale ===` branch. Negative-tested
  both ways: it fails on a planted Hindi placeholder and on a planted
  `locale ===` line, and passes clean after revert.
- **What stays in the user's language (rule 2, unchanged):** Zaara's AI
  replies (chat answers, fal.ai progress/caption texts, safety/autonomous
  replies, offline replies), voice/TTS, and the user's own message text.
  The Gmail confirm commands ("Haan, bhej do" / "Yes, send it") stay
  locale-based — they are the user's spoken command, not a label.
- **Dead code deleted:** `components/LanguageSwitcher.tsx` — nothing
  imported it; the app has no UI language picker any more.
- **Stale voice name fixed (found by the guard):** Settings showed
  "ElevenLabs (Samisha)" for Hindi, but Samisha was replaced by Meher on
  2026-12-08. New `elevenVoiceName(locale)` helper in `lib/voice.ts`
  (Meher for Hindi, Rachel otherwise — same choice as `/api/voice`);
  Settings now uses it.

### 44px touch targets + focus (chat screen)
Every interactive control on the chat screen is now 44px+ with a visible
pink focus ring:
- Composer: `+` button, mic button, send, stop, call — all `h-11 w-11`.
- "New chat" pill `h-9` → `h-11`; call overlay close/fullscreen `h-10` → `h-11`.
- Message action row (speak/copy/regenerate/more), "Continue" button,
  "Copy code" button, more-menu rows — all 44px min-height.
- Sidebar: search/close `h-9` → `h-11`; session rows, "See all", page
  links, "New chat" — all 44px min-height.
- Notice "Try again", Gmail confirm buttons, "Turn on Kids mode",
  dismiss ✕ buttons — all 44px min-height.
- Mic wave rings: **verified in code** — they render ONLY when
  `listening` is true, and `listening` turns true only AFTER
  `startListening()` returns a live handle. A permission-denied / no-mic
  tap shows the honest error toast and never shows fake rings.

## Part 2 — Connectors: Gmail mismatch, single source of truth

### Root cause (verified in code)
Two sources of truth:
1. The **banner** trusted the URL param: `?gmail=connected` → "Gmail
   connected on this device."
2. The **rows** trusted `loadGmailConnection()` from localStorage.
3. The OAuth callback page saved the token with a silently-swallowed
   `try { setItem } catch {}` and redirected to `?gmail=connected`
   **unconditionally** — a failed save (blocked storage, sign-in inside
   another app's webview) still landed on the success URL. Banner lied,
   rows said "Not connected". Exactly SANNI's screenshot.

### Fix
- **Callback** (`app/api/gmail/callback/route.ts`): the save is now
  verified by reading it back. Only a verified save lands on
  `?gmail=connected`; anything else lands on `?gmail=save-failed`.
- **Connectors page + Settings page** (Settings had the identical bug at
  its `?gmail=connected` branch): the success banner shows ONLY when a
  stored connection really exists — banner and rows read the same
  `loadGmailConnection()` value. A `?gmail=connected` with no stored
  connection now shows the honest `connectors.gmailSaveFailed` message
  instead of lying.
- **Instagram → clean "Coming Soon":** it has NO OAuth client in Zaara
  (no login button, no callback URL — only the server token check), so
  its row is now `coming-soon` with "Reels posting — Meta app setup
  pending. Open Details for the steps." and a Details button that opens
  the honest setup panel. No fake Connect, no fake "Connected". When the
  token IS in server env, it shows Connected like everything else.
- **Dead toggle removed:** the disabled `Switch` with an empty `onChange`
  in the not-connected branch (unreachable today, but a fake toggle
  waiting to happen) is gone.
- **Connectors 44px:** header back/search `h-9` → `h-11`; Connect/View/
  Close/detail buttons all `min-h-[44px]`; the disconnect Switch is now
  a 44px-tall hit area (visible pill unchanged).

### New locale keys (all 8 locales, parity kept: 78 connectors keys)
- `connectors.gmailSaveFailed` — save-failed banner text.
- `connectors.instagramComingSoon` — Instagram pending text.
- UI keys are English in all 8 files (UI is English-only; the other
  dictionaries drive replies, not chrome).

## Verification (10x rule)
- `npm run check:ui-english` — **PASS** (and fails on planted regressions).
- `npx tsc --noEmit` — **0 errors**. `npm run build` — **PASS**.
- Built chunks contain "Ask Zaara anything...", the save-failed text and
  the Instagram pending text.
- **10x smoke test** (local prod server, 10 rounds × 6 routes):
  `/chat`, `/settings`, `/workers`, `/browser`, `/connectors`,
  `/profile` — **200 in all 60 checks**. Slowest single request 0.012s
  (round 1, cold); all later rounds ≤ 0.0064s. No lag.
- **Gmail agreement, executed test** — the EXACT inline script from the
  callback route, run against stubbed storage:
  - save OK → lands `?gmail=connected`, stored yes;
  - save throws → lands `?gmail=save-failed`, stored no;
  - read-back mismatch → lands `?gmail=save-failed`.
  Plus a structural check that both pages gate the success banner on the
  stored connection and carry the `save-failed` branch.
- `/api/connectors/status` returns honest server state; callback with no
  params redirects 307 (fail path works).

## Files changed (16)
- `app/api/gmail/callback/route.ts` — save read-back verification.
- `app/connectors/page.tsx` — single source of truth, Instagram Coming
  Soon, dead switch removed, 44px buttons + Switch.
- `app/settings/page.tsx` — same notice gate, `elevenVoiceName` (Samisha
  → Meher fix).
- `components/ChatBox.tsx` — English-locked UI strings, 44px targets,
  focus rings.
- `components/MicButton.tsx` — 44px, focus ring, English error toasts,
  mic-ring verification comment.
- `components/Message.tsx` — 44px action buttons, Continue/Copy code,
  more-menu rows.
- `components/VoiceButton.tsx` — 44px.
- `components/ChatSidebar.tsx` — 44px buttons/rows.
- `components/LanguageProvider.tsx` — lock comment.
- `components/LanguageSwitcher.tsx` — DELETED (dead code).
- `app/chat/loading.tsx` — English loading text.
- `lib/voice.ts` — `elevenVoiceName()` helper.
- `locales/*.json` (8) — 2 new keys each; `en.json` placeholder.
- `package.json` — `check:ui-english` script.
- `scripts/check-ui-english.mjs` — NEW guard.
- `CHAT_CONNECTORS_POLISH.md` — this note.

## Honest limits — needs SANNI's phone test
- Mic wave rings: verified in code only — the cloud test browser denies
  the mic, so listening never starts there. Confirm on his phone.
- Gmail banner/row agreement: verified by executing the real callback
  script + structural checks. A live Gmail connect (his own sign-in)
  is still needed to see banner and row agree on-device.
- The live Hindi sighting: no Hindi-UI path exists in this code. If
  Hindi labels reappear in a FRESH session after this push + hard
  refresh, the device is still serving a cached pre-fix build — tell
  Muse, do not treat it as a new code bug.
- Known follow-up (out of scope, noted not fixed): the Settings
  toggles use a 52×32px switch — same 44px rule applies on the next
  Settings audit round.
- Share Screen: NOT built in this batch, per order. It is a new build,
  not a fix — zero `getDisplayMedia` code exists in the repo.
