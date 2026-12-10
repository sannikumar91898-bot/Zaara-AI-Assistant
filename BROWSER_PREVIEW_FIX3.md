# Browser preview fix 3 — one YouTube link still rendered TWO embeds

**Date:** 2026-12-10, ~12:10 IST
**Status:** Fix local par ready hai, GitHub push + Vercel redeploy SANNI ki haan ke baad hoga.

## Live evidence (2026-12-10 ~12:06 IST, commit 7ec6fb5f)

One message with only `https://www.youtube.com/watch?v=dQw4w9WgXcQ` produced TWO blocks:
- (a) generic — labelled "YouTube video / youtube.com", play button "Video chalao: YouTube video"
- (b) titled — "Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)" with its own play button

Both had a "Browser me kholo" button. Playback itself worked (time advanced 3→13s, audio heard) — only the duplication was broken.

## Where each embed came from (traced, not assumed)

There is exactly ONE preview render path in the whole app — `MessagePagePreview` in `components/ChatBox.tsx`, rendered once per message in the chat loop (`Message.tsx` renders text only, no preview; no other component renders embeds — verified by grep). So the two blocks were:

- (b) titled = the **server pagePreview card** on Zaara's reply (`message.pagePreview` → `PagePreviewCard preview={...}`).
- (a) generic = the **URL fallback card** on the USER's message (`PagePreviewCard url={ytUrl}` — no preview, so title falls back to "YouTube video" and host to "youtube.com").

The server side was verified correct: `POST /api/chat` with the bare link returns `mode: "browse"` + `pagePreview.video.videoId = "dQw4w9WgXcQ"`, and `/api/browse` returns the same oEmbed preview. Both the deterministic browse branch (`app/api/chat/route.ts`) and the orchestrator `open_page` tool (`lib/tools.ts` → `fetchPage`) return the full preview including `videoId` — no server path drops it.

## Root cause — the round-2 dedupe had ONE key, and one fragile assumption

Round 2 (commit 7ec6fb5f) gated the fallback on `previewedVideoIds` — a set of `pagePreview.video.videoId` across the session. I re-ran the EXACT live message pair through the REAL `extractUrls` / `extractYouTubeId` functions: with the video id present, the simulation renders exactly **1** embed. The steady-state logic was correct.

So why did live still show two? Two things are true at once:

1. **The dedupe keyed ONLY on `videoId`.** Any preview that ever arrives without a `videoId` — a future server shape, a restored/older session format, a model-path reply — leaves the set empty and the fallback fires a second, generic card next to the titled one. That is a real hole in the code as written, and it is the only code-level hole the trace found.
2. **The 12:06 test ran ~2 minutes after the 12:04 push — the same marginal window as round 1**, when the 11:55 test provably hit the OLD deployment while the later Settings check hit the new one. A stale client chunk (no dedupe code at all) produces exactly this symptom: server-titled card + generic fallback. The cloud browser is also reused across tests, so a cached chunk is plausible. This cannot be ruled out from the code side — which is why the live re-check below must use a hard refresh after a full deploy wait.

## Fix (2 files + this note)

**`lib/browse.ts`** — new `normalizePreviewUrl(url)`: a YouTube video collapses to `yt:<videoId>` (so watch / shorts / youtu.be forms of the same video are one video); anything else is lower-cased host + path + query.

**`components/ChatBox.tsx`** — replaced the `previewedVideoIds` set with a `fallbackOwners` set (computed with `useMemo`, above the early return):
- Pass 1: collect every video the server already previewed, keyed on video id **AND** normalised URL.
- Pass 2: in chat order, the FIRST message carrying each remaining video owns its fallback card; every other message carrying that video renders none.
- `MessagePagePreview` now takes `allowFallback` (is this message the owner?) instead of the id set. The server-preview branch is unchanged; the fallback still covers videos with NO server preview (a video link inside a research answer, or a server fetch failure) — just never twice.

Net effect: exactly ONE embed per video per chat — including the cases round 2 missed (preview without `videoId`, assistant reply echoing the URL with no server preview, same link pasted twice, shorts-vs-watch forms of one video). Two DIFFERENT videos still get one card each.

## Verification (all pass, no real keys used)

- `npx tsc --noEmit` — **0 errors**; `npm run build` — **pass**.
- Local production server smoke test (port 3101, server stopped afterwards): `POST /api/chat` bare YouTube link → `mode: "browse"` + `pagePreview.video.videoId = "dQw4w9WgXcQ"` ✅. New code confirmed in the built chat-page chunk (`allowFallback` present) ✅.
- Render simulation with the REAL `lib/browse.ts` functions (7 scenarios) — **7/7 PASS**:
  1. Exact live pair (user link + server titled reply) → 1 embed ✅
  2. Server preview WITHOUT `videoId` (url+title only) → 1 embed ✅ (new coverage — round-2 code would have shown 2)
  3. Assistant reply echoes the URL, NO server preview (model path) → 1 embed ✅
  4. Same link pasted twice, server failed both times → 1 embed ✅
  5. Two DIFFERENT videos → 2 embeds ✅
  6. Video link inside a research answer, no server preview → 1 embed ✅ (safety net kept)
  7. Shorts URL form vs watch URL of the same video → 1 embed ✅
- Note: the `tsc lib/browse.ts` standalone compile shows one pre-existing error at line 437 (`fetchCapped` union narrowing) — it is a standalone-compile artifact only; the project's own `npx tsc --noEmit` passes clean, and the simulation ran on the emitted JS.

## Still needs a live check after push

- Push → Vercel auto-redeploys → **wait a full 2–3 minutes, then HARD REFRESH the chat page** (the deploy race bit us twice: 11:55 and very likely 12:06). A soft reload in a reused browser tab can keep serving the old chunk.
- Send one bare YouTube link in a NEW chat → exactly ONE embed (titled card with thumbnail + play button; no generic "YouTube video / youtube.com" block).
- Tap thumbnail → video plays; try full-screen on SANNI's real phone browser (unverifiable in a headless/cloud browser — not claimed).
- If two embeds EVER appear again after a confirmed fresh deploy, the next suspect is a cached chunk, not this logic — the simulation above covers every message shape the server can produce.
