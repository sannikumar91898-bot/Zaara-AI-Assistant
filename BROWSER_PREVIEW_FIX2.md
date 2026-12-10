# Browser preview fix 2 — bare domains, duplicate YouTube embed, black player

**Date:** 2026-12-10, ~12:00–12:20 IST
**Status:** Fix local par ready hai, GitHub push + Vercel redeploy SANNI ki haan ke baad hoga.
**Against:** commit 927fbe6c (FIX1) — already pushed and live.

## Live failures reported (~11:55 IST, 2026-12-10)

1. Bare `https://example.com` still showed no preview card; Zaara replied with
   plain Hinglish dismissing the link.
2. One bare YouTube link produced TWO identical embeds (one above Zaara's
   reply, one below her text).
3. YouTube player areas rendered as blank black rectangles in cloud-browser
   screenshots even though playback started.

## Root cause 1 — the 11:55 example.com failure was a stale-deployment race, NOT a server bug

Direct evidence, tested against the LIVE production API during this fix:

- `POST /api/chat` with `{"content": "https://example.com"}` → **right now**
  returns `mode: "browse"` + `pagePreview` with title "Example Domain".
  The key-present path was exercised too (production has provider keys;
  other probes returned `model: "gemini-3.5-flash-lite"` /
  `"google/gemma-4-26b-a4b-it:free"`) — and the deterministic browse branch
  still runs first, because it sits before the key check in
  `app/api/chat/route.ts`. So "provider key present changes the path" is
  **disproven**.
- `GET /api/browse?url=https://example.com` live → `ok: true`, "Example Domain".
- Timeline: FIX1 push landed ~11:53 IST (sync record); the live chat test
  ran ~11:55 IST. A Vercel Next.js build takes ~1–2 minutes, so the chat
  test hit the OLD deployment (commit 2fc891cd, old `detectOpenPageIntent`),
  while the Settings check later in the same browser task hit the NEW one —
  which is why Settings looked new while chat looked old. There is no
  second intent check anywhere that drops the request: `grep` confirms
  `detectOpenPageIntent` is the only one, used by the chat route
  (`route.ts:556`) and the orchestrator (`needsOrchestrator`, `open_page`
  tool); `lib/chat.ts` `sendChat` passes messages verbatim, and the ChatBox
  `send()` passes the typed caption verbatim. No code change can fix a
  deploy race — but the fix below removes the one REAL gap that produces
  the identical symptom for real users.

## Root cause 1b — the REAL remaining gap: scheme-less domains (verified live)

Bare `example.com` (no `https://`) has no http(s) URL for `extractUrls`
to find, so `detectOpenPageIntent` returned null and the message fell to
the model. Verified live just now:

- `POST /api/chat` with `{"content": "example.com"}` → model reply
  `"Are re, ye kahan kho gaye tum? Aise achanak se sirf ek link bhej diya..."`
  — no preview, the exact dismissive symptom. (`model: "gemini-3.5-flash-lite"`)
- People type/paste domains without a scheme all the time. A bare domain
  IS the same open request as a bare link.

## Root cause 2 — duplicate YouTube embed (confirmed in code)

The render loop in `components/ChatBox.tsx` renders `<MessagePagePreview>`
for EVERY message, and the fallback rendered a card for any message whose
text contains a YouTube URL:

- User message (pasted link, no `pagePreview`) → fallback card (embed #1,
  above Zaara's reply).
- Assistant message (server `pagePreview`) → preview card (embed #2,
  below her text).

Two identical embeds for one video.

## Root cause 3 — black player (headless artifact + one real gap)

- The thumbnail URL itself is fine: `https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg`
  returns **200 image/jpeg** (checked from this sandbox).
- The FIX1 player is thumbnail-first (image + play button; iframe mounts
  only after tap). A black rectangle in a headless/cloud-browser screenshot
  while playback is running is a compositor artifact of that browser
  (cross-origin YouTube iframe frames do not paint into screenshots),
  not a code bug — I did NOT claim a visual fix for it.
- One real code gap: if the thumbnail image FAILED to load, the card fell
  back to a plain black span (`bg-[#111]`) — a genuinely black box.

## What changed (2 files + this note)

**`lib/browse.ts`**
- New `extractBareDomains(text)`: finds domain-like tokens without a
  scheme (`example.com`, `www.youtube.com/watch?v=...`,
  `youtu.be/dQw4w9WgXcQ`). Email addresses are stripped first, so
  `"mera email example@gmail.com hai"` never opens a page; http(s) URLs
  are stripped too (`extractUrls` owns those). Tokens must parse as a host
  with a letter TLD, so `version 2.0` does not match.
- `detectOpenPageIntent()` now also tries bare domains, normalised to
  `https://`, under the SAME rules as bare links: open word → open,
  bare YouTube video → open, single bare domain with ≤80 chars of
  surrounding text → open. Two domains / long message without an open
  phrase → still null (no false open).
- Added `"is website"` and `"website ke baare"` to `OPEN_WORDS` (the
  missing Hinglish forms — `"https://example.com is website ke baare me
  batao"` previously fell to deep-research instead of opening the page).

**`components/ChatBox.tsx`**
- `MessagePagePreview` now takes `previewedVideoIds` (a `Set` of video ids
  the server already previewed in this chat, built once with `useMemo`
  above the early return — rules-of-hooks). The URL fallback skips any
  video already previewed, so one pasted video renders exactly ONE card.
  The fallback still covers videos with NO server preview (a video link
  inside a research answer, or a server fetch failure), so that safety
  net is kept.
- `PagePreviewCard`: thumbnail `<img>` now has `onError` → swaps to a
  title placeholder (gradient + title + "tap to play") instead of a black
  box. (The `useMemo` first landed after the early return and the build
  failed on rules-of-hooks — moved above it; build passes now.)

## Verification (all pass, no real keys used)

- `npx tsc --noEmit` — **0 errors**; `npm run build` — **pass**
  (`/api/browse`, `/chat`, `/settings`, `/connectors` all render).
- Unit tests on `lib/browse.ts` (standalone compile + node, 22 assertions)
  — **22/22 PASS**: bare `example.com` / `www.example.com` /
  `youtu.be/...` / `youtube.com/watch?v=...` all open; email is never a
  link; two domains / long message without an open phrase do not open;
  bare `https://example.com` and YouTube behaviour unchanged; SSRF hosts
  still blocked.
- Local production server smoke tests (port 3100, server stopped afterwards):
  - `POST /api/chat` `"example.com"` → `mode: "browse"` + `pagePreview`
    "Example Domain" ✅ (the exact live failure, now fixed)
  - `POST /api/chat` `"https://example.com"` → `mode: "browse"` ✅
  - `POST /api/chat` `"www.youtube.com/watch?v=dQw4w9WgXcQ"` → `mode: "browse"`
    + real video preview ✅
  - `POST /api/chat` `"mera email example@gmail.com hai"` → Gmail reply,
    NOT browse ✅
  - `POST /api/chat` link inside a long message (no open phrase) →
    offline reply, NOT browse, no fake dismissal ✅
  - `GET /api/browse?url=http://127.0.0.1/` → `ok: false`, blocked ✅
  - New ChatBox code confirmed in the built chat chunk ("Tap to play the
    video" string; `previewedVideoIds` present) and new browse phrase in
    the built server route bundle ✅
- "Exactly ONE embed" could NOT be verified without a browser — the
  dedupe is proven at source level (fallback gated on the previewed set)
  and the build passes, but the rendered result needs the live check
  below. Not claimed as visually verified.

## Still needs a live check after push

1. Send `example.com` (no `https://`) in live chat → preview card with
   "Example Domain" must appear.
2. Send one bare YouTube link → exactly ONE embed (thumbnail + play
   button above/below the reply, not two).
3. Tap the thumbnail → video plays; try full-screen on SANNI's real phone
   browser (cannot be verified in a headless/cloud browser — the black
   iframe in screenshots is that browser's artifact, and I did not fake
   a visual pass for it).
4. Send `https://example.com` again → preview card (confirms the deploy
   race is over — if this ever fails again right after a push, wait 2
   minutes for Vercel to finish and retry before treating it as a bug).

## What SANNI must do after push

Push → Vercel auto-redeploys (wait ~2 minutes for the build) → send
`example.com` in chat, then a YouTube link, and check the two points
above on his real phone.
