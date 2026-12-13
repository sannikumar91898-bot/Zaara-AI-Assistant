# Zaara browser power — browser agent build (free-first)

**Date:** 2026-12-13 ~23:55 IST · **Base HEAD:** `57eed2ec` (song fix live)
**Status:** Built + verified locally. **NOT pushed** — SANNI approval pending.
Approval line: **"Haan, browser power push karo"**

## SANNI's ask

"Tum power do" — Muse jaisi browser power: YouTube/web khole, search
kare, dekhe, control kare. Honest boundary (unchanged): a website can
never control the user's own Chrome tabs/history — browser security
boundary. This build gives the strongest free in-app version on top of
the existing page reader + preview card + Browser page.

## What was built

### 1. Browser agent — `lib/browser-agent.ts` (new)
Deterministic chat commands, no model key needed, real data only:
- **"YouTube par GitaTalk kundli search karo"** → free search chain
  (`site:youtube.com`, DuckDuckGo Lite + Wikipedia; Tavily/Serper only
  if SANNI adds a key in Vercel env) → real video links with real
  oEmbed titles/channel → first video preview/player card. No
  transcript claim, ever. Empty search = honest failure + tap-able
  YouTube search link, nothing invented.
- **"web par monsoon search karo" / "internet par dhoondho"** → real
  sources list (title + snippet + URL) + first readable page actually
  read + extractive summary (only sentences really on the page) +
  `sources` in the response.
- **"<link> ka summary do"** → page read + extractive summary + source
  line + preview card. YouTube link → metadata honesty, no summary
  invention.
- **Safety refusal, before every other branch:** login, password/OTP
  entry, payment/order, comment/like/subscribe, form filling — warm
  refusal + safe alternative (search/read). Password/OTP never asked.
  Upload/post is NOT hijacked — that stays Zaara's connected-account
  publish flow with its own confirmation. Connect-guide questions
  ("youtube login kaise karein") are not hijacked either.
- **Kids mode:** unsafe topics (adult/alcohol/gambling/dating…) refused
  gently with a fun alternative; account actions always with a grown-up.

### 2. Chat wiring — `app/api/chat/route.ts`
Browser-agent branch at the top of the browse block; reply carries
`sources` + `pagePreview` like the existing browse branches. Ordinary
talk, bare links, publish and connect-guide flows untouched.

### 3. Browser page upgrade — `app/browser/page.tsx` + `app/api/browse/route.ts`
- Address bar now accepts search words (plain words → web search,
  link/domain → open as before) and a **▶ YouTube** button searches
  videos. Results are real sources; tap one → opens in Zaara Browser
  (live/reader/player as before).
- `GET /api/browse?search=...&kind=web|youtube` — real sources only,
  YouTube kind keeps only real video links, empty = honest `ok:false`.
- English UI chrome kept; 44px targets; safety line on the start page
  and results ("never logs in, pays, or posts for you").

## Verification (local, 2026-12-13)
- New `scripts/check-browser-agent.mjs` **33/33** (mocked fetch):
  intent detection, query cleaning, unsafe refusals, kids filter,
  no-hijack (bare link / ordinary talk / publish / connect guide),
  real-source replies, honest empty search, extractive summary.
- **All 31 check scripts PASS** (medical 90, connectors 101, language
  95, nasa 56, live-knowledge 43, song 47, UI-English PASS, …).
- `tsc --noEmit` clean · `npm run build` PASS (`/browser`, `/chat`).
- Local production smoke: `/chat /browser /settings /connectors
  /workers /offline` all 200. Real-network chat tests:
  - "YouTube par GitaTalk kundli search karo" → 4 real GitaTalk videos
    with real titles/channel (oEmbed), preview card data present.
  - "web par monsoon search karo" → real sources + page summary.
  - "mere gmail account me login karo" → warm refusal, no login.
  - "is link ka summary do https://example.com" → real summary + source.
  - `/api/browse?search=kundli&kind=youtube` → real video links.
- Secret scan clean; no keys in code (search keys env-only, optional).

## Honest limits (tell SANNI plainly)
- Still not Muse's cloud browser: no clicking/typing inside sites, no
  login-walled pages, no watching video/transcript, no control of the
  user's Chrome. Search quality = free DuckDuckGo/Wikipedia until a
  free Tavily/Serper key is added in Vercel env by SANNI himself.
- Some sites block server reading (403/429) → honest failure.

## Server-browser roadmap (Muse-style control) — honest cost
A real controllable browser needs a server running Chromium
(Playwright) outside Vercel's serverless limits. Options, prices are
approximate ranges to re-verify before spending — nothing bought:
1. **Free first:** Oracle Cloud Always Free ARM VM (₹0, card needed for
   signup, capacity varies) or SANNI's own computer/laptop running
   Playwright + a tunnel (₹0, only while the machine is on).
2. **Cheap VPS:** Hetzner/Contabo-class 2–4 GB RAM VPS ≈ ₹400–900/month
   — enough for 1–2 Chromium sessions; Zaara calls it over HTTPS with a
   shared secret in env; login/payment/posting still confirmation-gated.
3. **Hosted browser APIs** (Browserbase / Browserless / Steel cloud):
   free tiers are small/trial; paid roughly ₹1,500–5,000+/month by
   session-hours — only when Zaara earns.
Recommended order: free Oracle/own-machine pilot → cheap VPS when
users grow → hosted API only with revenue. Each step needs SANNI's
explicit yes; account signup/payment is always SANNI himself.

## Files
- New: `lib/browser-agent.ts`, `scripts/check-browser-agent.mjs`,
  `BROWSER_POWER.md` (this note)
- Changed: `app/api/chat/route.ts`, `app/api/browse/route.ts`,
  `app/browser/page.tsx`, `package.json` (`check:browser-agent`)
- Persona/voice/face/pricing untouched. Note: a parallel live-weather
  build was editing persona/live files during this build; this build
  did not touch them — push should include only the files above
  (plus whatever the weather build separately approves).

## Phone test after push (~2 min deploy + hard refresh)
1. Chat: "YouTube par GitaTalk kundli search karo" → real videos, tap play.
2. Chat: "web par aaj ki khabar search karo" → sources + summary.
3. Chat: "mere account me login karo" → pyaar se mana.
4. Browser page: search words + Go; ▶ YouTube button; tap a result.

Pushed: commit 03367c32 (parent 6b42163f live-weather), 2026-12-13. Stamp rides next push.
