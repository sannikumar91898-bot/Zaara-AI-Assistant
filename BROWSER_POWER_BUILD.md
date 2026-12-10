# Zaara in-app browser power — build note

**Date:** 2026-12-10 ~10:45 IST
**Status:** Built + verified locally. NOT pushed to GitHub — push needs SANNI's approval.

## Why this exists

SANNI asked: "Muse can open a browser and show a live preview — Zaara should have that power too."
Honest answer built into this work: a plain website can NEVER take control of the user's
browser or see their tabs — that is a browser security boundary, not a missing feature.
What IS possible inside the Vercel web app, and what this build does:

1. The server reads a public page the user pastes/asks to open (real title, summary, links).
2. Chat shows a preview card with the real content.
3. "Browser me kholo" opens the link in the USER's own browser, in a new tab (window.open).
4. YouTube videos play inside Zaara in a youtube-nocookie embed, full-screen allowed.

## What was built

### 1. Server-side page reader — `lib/browse.ts` (new) + `app/api/browse/route.ts` (new)
- `GET /api/browse?url=...` → `{ ok, url, title, description, text (≤3000 chars), links (≤10) }`
- YouTube watch/shorts/youtu.be URLs also call the public no-key oEmbed endpoint and
  return `{ videoTitle, author, thumbnail }` when it works.
- Guards: 8s timeout, ~500KB body cap, http/https only, SSRF blocklist (localhost,
  127/8, 10/8, 192.168/16, 172.16/12, ::1, 0.0.0.0, 169.254.169.254, fe80/10, fc00/7,
  100.64/10, .local/.internal/.lan, metadata.google.internal). Blocked URLs are refused
  WITHOUT fetching them.
- Never invents content: any fetch failure returns `{ ok: false, error }` honestly.
- No API keys, no secrets, nothing logged.

### 2. Chat integration — `lib/tools.ts`, `lib/orchestrator.ts`, `app/api/chat/route.ts`, `lib/types.ts`, `lib/chat.ts`
- New orchestrator tool `openPage` (calls the same-origin `/api/browse` route from the
  chat route; direct `fetchPage` fallback when no base URL is given). Its result text
  carries ONLY the real fetched title/summary/links; the model is told never to add
  anything of its own.
- Routing: `detectOpenPageIntent()` (in lib/browse.ts) — a URL + an open/check word
  ("kholo", "dekho", "open", "ye link"…) or a bare YouTube video link routes to the
  tool loop; a link mentioned in passing does not.
- Deterministic branch in the chat route: an open-page request is answered directly
  with the real page + structured `pagePreview` even with NO provider key (same
  pattern as the stock/digest branches). Orchestrator path also returns `pagePreview`
  when the model calls the tool.
- `ChatApiResponse` / `ChatMessage` gain an optional `pagePreview` field; mode `"browse"`
  added. Fully backward compatible — old messages without a preview render as before.

### 3. Preview card in chat — `components/ChatBox.tsx`
- `PagePreviewCard` renders under any message that has a `pagePreview` or a YouTube
  link in its text: title + short summary + thumbnail, up to 3 page links, a
  "Browser me kholo" button (`window.open(url, "_blank", "noopener,noreferrer")`),
  and for YouTube video URLs an embedded `youtube-nocookie` iframe player with
  `allowFullScreen`.
- Avatar / pricing / safety flows untouched.

### 4. YouTube panel text fix — `app/connectors/page.tsx` + `locales/hi.json` + `locales/en.json`
- The panel used to show "YouTube account is not connected — no OAuth refresh token
  on the server" even when the device-side YouTube scope WAS connected.
- Now: that server text shows ONLY when the device scope is missing too. When the
  device scope is on, the panel shows the connected line plus a short note that
  automatic server-side posting still needs the refresh token in Vercel env.
- No OAuth flow, scope, or token handling changed.

## Files changed
- New: `lib/browse.ts`, `app/api/browse/route.ts`, `BROWSER_POWER_BUILD.md` (this note)
- Edited: `lib/tools.ts`, `lib/orchestrator.ts`, `lib/types.ts`, `lib/chat.ts`,
  `app/api/chat/route.ts`, `components/ChatBox.tsx`, `app/connectors/page.tsx`,
  `locales/hi.json`, `locales/en.json`

## Verification (local, 2026-12-10)
- `npx tsc --noEmit` — **0 errors** (one duplicate import fixed during the build).
- `npm run build` — **pass**; `/api/browse` listed as a dynamic route; `/connectors` and `/chat` render 200.
- Local production server (port 3100) smoke tests — **all pass**:
  1. `GET /api/browse?url=https://example.com` → `ok:true`, real title "Example Domain", real text excerpt.
  2. `GET /api/browse?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ` → `ok:true`, oEmbed title "Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)", author "Rick Astley", thumbnail URL.
  3. `GET /api/browse?url=http://127.0.0.1/` → `ok:false`, "this address is private and cannot be opened" (never fetched).
  4. `GET /api/browse?url=http://169.254.169.254/latest/meta-data/` → `ok:false`, same block.
  5. `POST /api/chat` "ye video kholo https://www.youtube.com/watch?v=..." → mode `"browse"`, real video title + `pagePreview` in the response (no provider key needed).
  6. `POST /api/chat` "is link ko kholo https://example.com" → mode `"browse"`, real title/text + `pagePreview`.
  7. `POST /api/chat` "ye link kholo http://127.0.0.1/admin" → honest Hindi failure, no fake summary.
- Unit checks (compiled `lib/browse.ts`, 16/16 PASS): YouTube id extraction (watch/shorts/youtu.be/channel→null), open-intent detection (kholo / bare YouTube link / no-link / passing mention), SSRF blocklist (localhost, 10/8, 192.168/16, 172.16/12, ::1, 169.254.169.254 blocked; example.com and youtube.com allowed).

## What could NOT be verified locally
- The model-driven `open_page` tool path (Groq/OpenRouter calling the tool) — no provider
  key exists in this sandbox, so only the deterministic route branch + type-check were
  verified. The tool definition, routing and preview pass-through are the same shape
  as the existing verified tools (stock_info etc.); live check after deploy needs a
  provider key in Vercel (already there on production).
- The preview card's visual rendering (iframe + button) — code is in ChatBox and the
  build passes, but no browser session was driven against the local server in this
  build; verify on the live site after push.
- YouTube oEmbed from Vercel's network — it worked from this sandbox; if Vercel's IP
  range is ever rate-limited by YouTube, the route returns an honest `ok:false`
  instead of a fake title.

## Honest limits (tell SANNI plainly)
- Zaara cannot control the user's browser, cannot see their tabs/history, and cannot
  open a link in the user's browser by herself — "Browser me kholo" opens a new tab
  only because the USER taps it.
- Login-walled pages (Gmail inbox, private docs, Instagram feed) cannot be read by
  the server fetcher — only public pages.
- Some sites block server fetching (bot protection, 403/429) — those return an honest
  failure, never a made-up summary.
- The YouTube embed plays the video, but Zaara still cannot "watch" it or read its
  transcript — the title/author/thumbnail come from oEmbed, not from watching.
