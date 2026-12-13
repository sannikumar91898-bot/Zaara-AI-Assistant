# NASA Routing Fix — 2026-12-13

## Bug (live, HEAD `7fbf9605`)
NASA was configured (`configured: true`) but chat
"aaj ki NASA photo dikhao" routed to the fal.ai photo/video path
and asked SANNI to upload his own photo instead of fetching
NASA's Astronomy Picture of the Day (APOD).

Root cause: the sentence contains the image noun "photo" + the
imperative "dikhao", so `detectFalIntent` matched "image". The
client (ChatBox) intercepted it before the server, and on the
server the fal guard + image generation ran before the NASA
branch in `app/api/chat/route.ts`.

## Fix — NASA intent wins over fal/video
- New `lib/nasa-intent.ts`: pure, client-safe detector
  (`detectNasaCommand`, `NasaKind`, `NasaCommand`) — single source
  of truth for APOD / NeoWs asteroid / DONKI space weather /
  EONET earth events. No network, no key, no server imports.
- `lib/nasa.ts` imports + re-exports the detector; server fetch,
  cache, quota and honest-failure behaviour unchanged. The key
  still lives only in Vercel env `NASA_API_KEY`, server-side.
- `lib/fal-intent.ts`: `detectFalIntent` returns `null` when NASA
  intent matches — covers every client use in ChatBox (send,
  regenerate/photo attach, composer hint) and the server guard.
- `lib/image-gen.ts`: `wantsImage` returns `false` for NASA text,
  so APOD is never replaced by a generated picture.
- `app/api/chat/route.ts`: NASA branch moved before the fal guard
  and image generation.

## Preserved
- "meri is photo se video banao" → fal video (own photo only).
- "mera avatar banao" → fal video. "video banao" → fal video.
- "meri photo se ek achhi image banao" → fal image.
- Explanation asks ("asteroid kya hota hai") still go to the
  model; "latest TOI dikhao" still exoplanet, not NASA branch.
- Kids mode, persona/voice/face/pricing untouched. English UI.

## Verification
- `scripts/check-nasa.mjs` extended: 42/42 (routing vetoes,
  own-photo preservation, route order, wantsImage veto).
- All check scripts, tsc, build, UI-English, smoke, secret scan
  and local API NASA-intent test recorded in the handoff report.

Status: built locally, NOT pushed — awaiting SANNI approval.

Pushed: commit 4b096aa3 (parent 7fbf9605), 2026-12-13. Stamp rides next push.
