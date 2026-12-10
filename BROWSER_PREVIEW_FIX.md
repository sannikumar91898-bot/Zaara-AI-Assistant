# Browser preview live failures — fix

**Date:** 2026-12-10, ~12:00 IST
**Status:** Fix local par ready hai, GitHub push + Vercel redeploy SANNI ki haan ke baad hoga.
**Against:** commit `2fc891cd` (browser power build, pushed 2026-12-10 ~11:42 IST).

## Live failures (2026-12-10 ~11:48 IST, live chat check)

1. **example.com preview fails live** — bare `https://example.com` bhejne par koi preview card nahi aaya; Zaara ne ulta keh diya "Ye link to khul nahi raha hai".
2. **YouTube in-chat embed kaala/blank + full-screen nahi khula** (cloud browser) — player controls Play par react karte the, title/channel/thumbnail real the, "Browser me kholo" kaam karta tha.
3. **Settings page (/settings) par YouTube abhi bhi "Coming soon"** dikhata hai.

## Root cause

### 1. Bare link ko "open" hi nahi mana jata tha — `lib/browse.ts`
`detectOpenPageIntent()` sirf tab URL lautata tha jab message me "kholo/open" jaisa shabd ho, ya link YouTube video ho. Bare `https://example.com` (bina kisi shabd ke) par ye `null` lautata tha, isliye chat route ki deterministic browse branch kabhi chali hi nahi. Message model path par gir gaya, aur model ne andaze se keh diya link khul nahi raha — jabki `/api/browse` local par example.com ko `ok:true` + "Example Domain" de raha tha. Matlab server fetch theek tha; intent detection me kami thi. (Live par YouTube oEmbed chal raha tha, isse bhi yehi sabit hota hai ki Vercel se outbound fetch kaam karta hai.)

### 2. Player turant iframe load karta tha — `components/ChatBox.tsx`
Iframe seedha mount hota tha, bina thumbnail ke — slow/black render par card kaala dikhta tha. `allow` list me `fullscreen` bhi nahi tha (sirf `allowFullScreen` attribute), aur `referrerPolicy`/`loading` bhi missing the.

### 3. Settings YouTube row hardcoded "Coming soon" — `app/settings/page.tsx`
Row me badge hardcoded tha aur upar wala comment bhi purana tha ("only Gmail truly connects today"). Jabki YouTube ka Google OAuth + `youtube.upload` scope pehle se kaam karta hai; Connectors page device-scope se connected dikhata hai.

## Fix (3 files)

1. **`lib/browse.ts` — `detectOpenPageIntent()`**: bare pasted link bhi open intent hai. Rule: ek hi URL ho aur uske aas-paas ka text khaali ya bahut chhota ho (≤ 80 chars) → wo URL kholo. Lambe message ke andar link ka zikr abhi bhi open request nahi hai. Ye helper chat route aur orchestrator dono jagah use hota hai, isliye dono path ek saath theek hue.
2. **`components/ChatBox.tsx` — `PagePreviewCard`**: thumbnail-first click-to-load player. Pehle asli YouTube thumbnail + bada play button dikhta hai (oEmbed thumbnail, ya `i.ytimg.com/vi/<id>/hqdefault.jpg` fallback) — card kabhi kaala box nahi dikhega. Tap karte hi iframe mount hota hai (`autoplay=1&rel=0`), `allow` me `fullscreen` joda, `referrerPolicy="strict-origin-when-cross-origin"` aur `loading="lazy"` jode. `useState` hooks-order ke liye early return se pehle rakha hai.
3. **`app/settings/page.tsx`**: YouTube row ab `hasGoogleScope(gmail, GMAIL_SCOPES.youtube)` se badge dikhata hai — scope ho to green "Connected", nahi to gray "Not connected" (Connectors page jaisa). Upar wala purana comment bhi theek kiya.

## Verification (local, bina koi real key chhuye)

- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **pass**; `/api/browse`, `/chat`, `/settings`, `/connectors` render 200
- Local production server (port 3100, ab band) smoke tests:
  - `GET /api/browse?url=https://example.com` → `ok:true`, title "Example Domain" ✅
  - `POST /api/chat` bare `https://example.com` → `mode:"browse"` + `pagePreview` (title "Example Domain") ✅ — **yehi live failure tha**
  - `POST /api/chat` bare YouTube link → `mode:"browse"` + video preview (Rick Astley, real title/author/thumbnail) ✅
  - `POST /api/chat` lambe message ke andar link → browse NAHI hua, offline reply aaya (koi jhootha "link nahi khula" dawa nahi) ✅
  - `GET /api/browse?url=http://127.0.0.1/` → `ok:false`, "this address is private" (SSRF guard intact) ✅
  - Production bundle check: naye player ka code (`i.ytimg.com/vi/`, `web-share; fullscreen`) chat page ke built chunk me maujood ✅

## Live check ke baad push — abhi bhi baaki hai

- Bare `https://example.com` live chat me preview card dikhaye (title "Example Domain").
- YouTube link: pehle thumbnail + play button dikhe, tap par video chale; full-screen SANNI ke phone ke real browser par check karna (cloud/headless browser me full-screen verify nahi ho sakta — ye fix code-level hai, verification live par hogi).
- `/settings` par YouTube row "Coming soon" ki jagah "Not connected" dikhaye (aur YouTube connect karne par green "Connected").
- Deploy ke baad confirm karna ki live build hi naya commit hai (UI me version/commit nahi dikhta).

## Known-stale (is fix ke bahar, follow-up)

Settings page par GitHub / Telegram-WhatsApp / Custom Tools rows abhi bhi "Coming soon" kehte hain, jabki Connectors page par inke real flows hain. Ye bhi waise hi theek hone chahiye, par is fix ka scope sirf YouTube tha.

## Push ke baad SANNI ko kya karna hai

1. Push hote hi Vercel khud redeploy karega — alag se redeploy ki zaroorat nahi.
2. Deploy Ready hone par Zaara chat me `https://example.com` bhejo — preview card aana chahiye.
3. Ek YouTube link bhejo — thumbnail dikhe, tap par video chale, full-screen try karo.
4. `/settings` kholo — YouTube row "Not connected" dikhna chahiye (Connected tab hoga jab YouTube Connect karke Allow karoge).
