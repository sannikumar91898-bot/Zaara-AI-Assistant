# Zaara — All Connectors Fix

**Date:** 2026-12-10 (subah, IST)
**Previous HEAD:** `b542c0cd` (Full Advanced build)
**New HEAD:** (push pending — neeche dekho)
**Status:** tsc 0 errors, build pass, local API smoke test 11/11 pass.
**SANNI ka rule:** saare connectors kaam karein, koi fake "Coming soon" button nahi, koi fake "Connected" nahi. SANNI khud check karega — jo kami niklegi, wo phir theek hogi.

## 1. Kya kharab tha (screenshots 08:24 IST)

1. Gmail Connect dabane par browser me raw JSON dikhta tha:
   `{"error":"gmail-not-configured",...}` — ab browser ko wapas
   `/connectors?gmail=not-configured` par bheja jata hai, jahan friendly
   Hindi message dikhta hai. Machines (Accept: application/json) ko
   pehle jaisa 503 JSON hi milta hai.
2. Connectors page par sirf Google Account + Gmail ke Connect button the;
   YouTube, Drive, GitHub, Telegram, WhatsApp, Webhooks sab "Coming soon"
   the. Ab koi bhi row "Coming soon" nahi hai — har ek ka real flow hai
   ya imaandari se bataya gaya hai ki kya chahiye.

## 2. Har connector — honest status

| Connector | Status ab | Kaise kaam karta hai / kya chahiye |
|---|---|---|
| Google Account | **Kaam karta hai** (OAuth hone par) | Gmail wala hi Google OAuth. Calendar dekhne ke liye dobara connect karo — Calendar permission ke saath. Detail panel me aane wale 5 events dikhte hain (route `/api/calendar/events`). |
| Gmail | **Kaam karta hai** (OAuth hone par) | Pehle jaisa Google OAuth. Bina `GOOGLE_CLIENT_ID` ke friendly Hindi message, raw JSON nahi. |
| Google Drive | **Kaam karta hai** (OAuth hone par) | Ek hi Google OAuth client, `?for=drive` se `drive.readonly` scope milta hai. Detail panel me file search + list (`/api/drive/files`, read-only). |
| YouTube | **Connect flow kaam karta hai; upload token ka wait hai** | Connect button ab asli Google OAuth karta hai (`?for=youtube`, `youtube.upload` scope) — pehle sirf steps dikhte the. Auto-post (server se) ke liye abhi bhi refresh token Vercel env me chahiye (`lib/publish.ts`); bina token ke status imaandari se "Not connected" batata hai. Video file ke bina upload nahi hota (YouTube ka rule). |
| Instagram | **Connect steps ready; token ka wait hai** | Graph API client pehle se bana hai (`lib/publish.ts`). Connect dabane par sahi steps + profile link dikhte hain. Token ke liye SANNI ko Meta app + Business/Creator account chahiye (neeche checklist). Instagram ka koi in-page OAuth button nahi hai — Meta login SANNI khud karega, token Vercel env me jayega. |
| GitHub | **Kaam karta hai** (OAuth App hone par) | Naya real OAuth flow: `/api/github/auth` → GitHub consent → `/api/github/callback` → token device par. Detail panel me 10 newest repos dikhte hain (`/api/github/repos`). Scopes: `public_repo` + `read:user` — private repos nahi dikhte (jaan-boojh kar least-privilege). |
| Telegram | **Kaam karta hai** (bot token hone par) | `@BotFather` se free bot token → `TELEGRAM_BOT_TOKEN` Vercel env me. Status page live `getMe` se check karta hai. Detail panel me test alert bhej sakte ho (`/api/telegram/send`) — chat ne bot ko `/start` bheja ho, tabhi jayega (Telegram ka rule). |
| WhatsApp | **Flow bana hai; Meta Business setup chahiye** | WhatsApp Business API (`WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`). Status live check hota hai, test message bhej sakte ho (`/api/whatsapp/send`). **Sach:** test mode me message sirf registered number par jata hai; production ke liye Business verification chahiye — ye Meta ka rule hai, Zaara ka nahi. |
| Custom Webhooks | **Kaam karta hai — abhi, bina kisi setup ke** | Device par naam + URL jodo, Test dabao — server ek test event bhejta hai aur target ka asli HTTP status batata hai (`/api/webhooks/test`). Private/local URL mana kar diye jate hain. |

## 3. Files changed (22)

- **Naye:** `lib/google-apis.ts` (Calendar + Drive), `lib/github.ts` (storage),
  `lib/webhooks.ts` (storage), `lib/messaging-server.ts` (Telegram + WhatsApp),
  `app/api/github/auth/route.ts`, `app/api/github/callback/route.ts`,
  `app/api/github/repos/route.ts`, `app/api/calendar/events/route.ts`,
  `app/api/drive/files/route.ts`, `app/api/telegram/send/route.ts`,
  `app/api/whatsapp/send/route.ts`, `app/api/webhooks/test/route.ts`
- **Badle:** `app/connectors/page.tsx` (poora rewrite — 8 connectors, detail
  panels, Drive search, Calendar events, GitHub repos, test-send forms,
  webhook manager), `app/api/gmail/auth/route.ts` (`?for=` + HTML redirect),
  `app/api/gmail/callback/route.ts` (scopes save + `for` landing),
  `app/api/connectors/status/route.ts` (Telegram/WhatsApp/GitHub status),
  `lib/gmail.ts` (scopes map + `googleAuthScopes` + `hasGoogleScope`),
  `lib/gmail-server.ts` (`forConnector` param), `locales/en.json`,
  `locales/hi.json`, `.env.example` (naye vars, sirf naam — koi value nahi)

## 4. Build + smoke test (local, Groq quota nahi jala)

- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **pass** (Next.js 14.2.35)
- Local production server par 11 checks, **11/11 pass**:
  - `/api/connectors/status` — gmail/github false, YouTube/Instagram not-connected + sahi reasons, Telegram/WhatsApp configured false
  - `/api/gmail/auth` (Accept: text/html) → **307 redirect** `/connectors?gmail=not-configured` (raw JSON nahi)
  - `/api/gmail/auth` (Accept: application/json) → **503 JSON** (machines ke liye waisa hi)
  - `/api/github/auth` (HTML) → **307 redirect** `/connectors?github=not-configured`
  - `/api/telegram/send`, `/api/whatsapp/send` (bina token) → **503** not-configured
  - `/api/calendar/events`, `/api/drive/files` (bina token) → **401**
  - `/api/webhooks/test` (localhost URL) → **400** bad-url; (unreachable public URL) → **502** (kahi asli POST nahi gaya)
  - Client bundle me naya connectors code maujood hai (chunk check)
- **Limit:** OAuth flows (Google/GitHub consent) aur Telegram/WhatsApp test
  send local par test nahi ho sakte — inke liye SANNI ke env vars + login
  chahiye. Live browser test parent agent karega.

## 5. SANNI ko karna hai (ek-baari, apne login se — password/OTP kabhi nahi dena)

1. **Google (Gmail + Calendar + Drive + YouTube)** — Google Cloud Console
   (free) me OAuth client banao: Gmail API + Calendar API + Drive API +
   YouTube Data API v3 enable karo, redirect URI
   `https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback`
   register karo, aur `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` Vercel
   env me dalo. Phir Connectors page se Connect dabao — Google ki screen
   par tum khud sign in karoge.
2. **GitHub** — GitHub Settings → Developer settings → OAuth Apps me free
   OAuth App banao, callback
   `https://zaara-your-smart-personal-ai-assist.vercel.app/api/github/callback`
   rakho, `GITHUB_CLIENT_ID` + `GITHUB_CLIENT_SECRET` Vercel env me dalo.
3. **Telegram** — Telegram me `@BotFather` ko `/newbot` bhejo, token banao,
   `TELEGRAM_BOT_TOKEN` Vercel env me dalo, phir apne bot ko `/start` bhejo.
4. **WhatsApp** — Meta Business app me WhatsApp product jodo, Business
   number + token banao, `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`
   Vercel env me dalo. Test mode me sirf registered number kaam karega.
5. **Instagram** — Account ko Business/Creator banao (free), Meta app me
   Instagram product jodo, long-lived token (60 din) + user ID Vercel env
   me dalo (`INSTAGRAM_ACCESS_TOKEN` + `INSTAGRAM_USER_ID`).
6. **YouTube auto-post** — upar wale Google OAuth se sign in karne ke baad
   refresh token Vercel env me dalo (`YOUTUBE_REFRESH_TOKEN`).
7. **Webhooks** — kuch nahi chahiye; page par hi naam + URL jodkar Test
   dabao, abhi kaam karega.

## 6. Kya abhi bhi nahi ban sakta (imaandari se)

- WhatsApp production messaging bina Meta Business verification ke nahi —
  Meta ka rule hai.
- Instagram ka in-page OAuth button nahi hai — Meta ka Instagram Login
  flow server token ke bina adhoora rehta hai; isliye token wala raasta
  rakha hai.
- Private GitHub repos nahi dikhte — scopes jaan-boojh kar public tak
  rakhe hain.
- Koi bhi connector SANNI ke login/token ke bina "Connected" nahi dikhata.
