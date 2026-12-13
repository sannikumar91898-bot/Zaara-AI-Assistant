# Phase 9+10 — Photo-to-video reliability + Avatar clips (2026-12-13)

Local build, NOT pushed. Parent HEAD after Phase 8 push: `9f3c49da`.

## Phase 9 — Photo-to-video reliability
- New `lib/fal-progress.ts`: stages queued → rendering → almost, elapsed seconds in the progress message (Hindi/English), retry wording, honest timeout ("fal.ai par bheed ho"), own-photo-only note.
- `components/ChatBox.tsx`: poll loop reports elapsed every poll and updates the progress message live; failure keeps the server's real Hindi reason (credits/key/refused/too large) and appends how to retry ("phir se video banao likh do — wahi photo use hogi"); timeout uses the honest helper.
- Safety unchanged: only the user's own photo, no face-swap of others, no fake generation — real fal.ai queue or an honest failure. Mocked poll outcomes in checks; no credits spent.
- Live route honest check locally (no key): `GET /api/fal` → 503 with plain-Hindi no-key reason, key never asked in chat.

## Phase 10 — Avatar clips
- `lib/avatar-clips.ts`: owner upload guide steps (generate from Zaara's own photo, prompt hint per slot, exact filenames idle/listening/thinking/talking/hair.mp4 no spaces, upload to `public/avatar/videos/`, redeploy + hard-refresh) and missing-clip note.
- Settings → Avatar video clips: each slot now shows its prompt hint, the missing-clip honest note (photo + gentle breathing/blinking/lip-sync glow), and the numbered upload steps. English chrome.
- Face never changes; missing clip = photo fallback (VideoAvatar unchanged, legacy spaced-name retry once). Clips still SANNI-upload pending — no clip claimed.

## Verification
- phase910 checks 25/25, pwa 25/25, UI-English PASS, tsc clean, build PASS, smoke 60/60, secret scan clean.

## Phone test after push
Hard-refresh → own photo + "video banao" → progress stages with seconds → ready video or real Hindi reason + retry line. Settings → Avatar video clips guide.

## Push stamp
Pushed 2026-12-13 commit `ae9e6235` (parent `9f3c49da`), blob SHA 3/3 match, sync 93 entries.
