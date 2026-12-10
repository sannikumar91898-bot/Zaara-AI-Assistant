# Zaara — YouTube Connect Button Fix + Google Setup Guide (in Zaara)

**Date:** 2026-12-10 (subah, IST)
**Previous HEAD:** `63f62a47` (All connectors fix)
**New HEAD:** (push pending — neeche dekho)
**SANNI ka order (voice call 08:44 IST):** "Dono theek karo. Zaara ko dena hai, jao na karo" — YouTube button bhi, aur Google setup guide ZAARA ko bhi.

## 1. YouTube Connect button — kya kharab tha (LIVE BUG, 08:42 IST verified)

**Dikhta kya tha:** Connectors page par YouTube Connect dabao → detail panel khulta hai → panel ke andar wala Connect dabao → **kuch nahi hota**, Google sign-in nahi khulta.

**Asli wajah (code se verify kiya):** Panel aur row dono ka Connect ek plain `<a href="/api/gmail/auth?for=youtube">` tha. Live Vercel par `GOOGLE_CLIENT_ID` hai hi nahi, isliye server 307-redirect karke wapas **usi Connectors page** par bhej deta tha (`/connectors?gmail=not-configured&for=youtube`). Page reload hokar wahi panel phir khul jata tha — SANNI ko lagta tha button kaam hi nahi kar raha. Chhota notice dikhta tha, par wo miss ho jata tha. Button toota nahi tha — OAuth setup hi nahi tha, aur tap ka jawab chhup kar wapas aa jata tha.

**Fix — `app/connectors/page.tsx`:**
- Tap se PEHLE asli server status check hota hai (`/api/connectors/status` → `gmailConfigured` / `githubConfigured`).
- Setup nahi hai to **navigation hoti hi nahi** — panel me hi bada amber box dikhta hai: "Google setup abhi nahi hua hai — isliye Connect dabane par Google ki login screen nahi khul sakti…" + chat me Zaara se guide poochhne ka link.
- Setup hai to pehle jaisa real OAuth flow khulta hai (Google ki apni screen).
- Wahi fix GitHub ke liye bhi (bina `GITHUB_CLIENT_ID` ke tap ab panel me saaf message dikhata hai).
- Baaki connectors ke inner button check kiye: Telegram/WhatsApp/Webhooks ke Test/Add button pehle se kaam karte hain (server se asli jawab aata hai) — unme dead onClick nahi mila. Instagram ka koi in-page OAuth button nahi hai (Meta ka rule) — wahan steps + profile link hi sahi raasta hai, wo waisa hi rakha hai.

**Defence-in-depth — `app/api/gmail/auth/route.ts`, `app/api/github/auth/route.ts`:**
- Pehle sirf `Accept: text/html` wale ko redirect milta tha. Kuch in-app webview `Accept: */*` bhejte hain — unhe raw JSON black screen milti thi (SANNI ka pehla Gmail screenshot wahi tha). Ab sirf explicit `application/json` maangne wale ko JSON milta hai; baaki sab browser ki tarah `/connectors?gmail=not-configured` par redirect hote hain.

## 2. Google setup guide — ZAARA ke andar (chat ko nahi, Zaara ko diya)

**Nayi file `lib/connect-guides.ts`:**
- Google setup, step-by-step, Hindi+Hinglish aur English dono me: Google Cloud Console → naya Project (free) → 4 API enable (Gmail, Calendar, Drive, YouTube Data API v3) → OAuth consent screen (External + Test users) → OAuth client ID (Web application) → redirect URI `https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback` → GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET Vercel env me → Redeploy → Connectors se Connect dabao.
- Instagram (Business/Creator, Meta app, 60-din long-lived token), GitHub, Telegram (@BotFather), WhatsApp (Business verification sach), Webhooks — chhote guides bhi andar hain.
- Har guide ke end me: "Kabhi mat do: password, OTP, bank detail, Client Secret."
- Guide me sirf naam hain (GOOGLE_CLIENT_ID jaise) — **koi asli key/secret nahi**.

**Chat wiring — `app/api/chat/route.ts` + `lib/types.ts`:**
- `detectConnectGuideIntent()` — "YouTube connect kaise karein", "Gmail connect kaise karein", "Google setup kaise karein", "setup kaise", "oauth", "client id" jaise sawalon ko pehchanta hai (specific connector pehle, generic Google baad me).
- Naya mode `"connect-guide"` — jawab bina kisi provider key ke aata hai, publish branch se PEHLE check hota hai, isliye "youtube par upload karo" abhi bhi publish draft deta hai, guide nahi.
- Zaara se poochho: "YouTube connect kaise karein" / "Gmail connect kaise karein" / "Google setup kaise karein" / "Instagram connect kaise karein".

## 3. Files changed (9)

| File | Kaam |
|---|---|
| `lib/connect-guides.ts` | **Naya** — saare guides + intent detection + formatter |
| `app/api/chat/route.ts` | Guide branch (`mode: "connect-guide"`, no key needed) |
| `lib/types.ts` | Mode union me `"connect-guide"` joda |
| `app/connectors/page.tsx` | `goGoogleConnect` / `goGithubConnect` pre-check, blocked box, row + panel buttons ab button (anchor nahi) |
| `app/api/gmail/auth/route.ts` | Sirf explicit JSON ask ko JSON; baaki sab redirect |
| `app/api/github/auth/route.ts` | Wahi fix |
| `locales/hi.json`, `locales/en.json` | `googleNotConfiguredDetail`, `githubNotConfiguredDetail`, `askZaaraGuide` |
| `YOUTUBE_CONNECT_AND_GUIDE.md` | Ye file |

## 4. Build + smoke test (local, Groq quota nahi jala)

- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **pass** (Next.js 14.2.35)
- Local production server par 14 checks, **14/14 pass** (1 check test-artifact tha: connectors page ke naye strings SSR HTML me nahi, client JS chunk me hain — chunk grep se verify kiya):
  - "YouTube connect kaise karein" → `mode: "connect-guide"`, YouTube Data API v3 steps + never-share line
  - "Gmail connect kaise karein" / "Google setup kaise karein" / "Instagram connect kaise karein" → sahi guide
  - "youtube par upload karo" → abhi bhi `mode: "publish"` (guide ne publish intent nahi khaya)
  - "good morning" → digest, "aaj ka YouTube pack banao" → content-pack (purane features kaam karte hain)
  - `/api/gmail/auth?for=youtube` Accept `*/*` → **307 redirect** `/connectors?gmail=not-configured&for=youtube` (raw JSON nahi)
  - `/api/gmail/auth` Accept `application/json` → **503 JSON** (machines ke liye waisa hi)
  - `/api/github/auth` Accept `*/*` → **307 redirect** `?github=not-configured`
  - `/api/connectors/status` → `gmailConfigured: false`, `githubConfigured: false` (imaandari se)
  - Client bundle me naye strings maujood hain (connectors page chunk + guide chunk)
- **Limit:** Google/GitHub consent screen ka end-to-end test local par nahi ho sakta — uske liye SANNI ke env vars + login chahiye. Live browser test parent agent karega.

## 5. SANNI ko karna hai (ek-baari, apne login se — password/OTP kabhi nahi dena)

1. **Google (Gmail + Calendar + Drive + YouTube)** — Zaara se hi poochh lo: chat me "Google setup kaise karein" likho, wo step-by-step batayegi. Short me: Google Cloud me free OAuth client banao (4 API enable karo), redirect URI register karo, `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` Vercel env me dalo, redeploy karo. Phir Connectors se Connect dabao — Google ki screen par tum khud sign in karoge.
2. **GitHub / Telegram / WhatsApp / Instagram** — wahi guide Zaara se poochh lo ("GitHub connect kaise karein" etc.), ya `CONNECTORS_FIX.md` section 5 dekho.
3. **YouTube auto-post** — Google connect ke baad refresh token Vercel env me dalo (`YOUTUBE_REFRESH_TOKEN`).

## 6. Kya abhi bhi nahi ban sakta (imaandari se)

- Bina Google OAuth client ke koi bhi Google sign-in nahi khul sakta — ye Zaara ka bug nahi, setup ka wait hai. Ab tap par ye baat saaf dikhti hai, chhupti nahi.
- Instagram ka in-page OAuth button nahi hai — Meta token wala raasta hi hai.
- WhatsApp production messaging bina Meta Business verification ke nahi.
