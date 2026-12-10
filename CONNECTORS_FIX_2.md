# Zaara Connectors Fix 2 — Gmail dead button + unreliable guide trigger

**Date:** 2026-12-10 (subah, IST)
**Previous HEAD:** `60bbda1f` (YouTube Connect fix + connect guides in Zaara)
**New HEAD:** (push ke baad — neeche dekho)
**Status:** Build pass, smoke test 20/20 pass (local production server). **Live browser test parent agent karega — main live pass ka dawa nahi karta.**

SANNI (voice call 2026-12-10 08:57 IST): "Connect ka button to aa gaya, lekin connect ho nahi raha — sirf button aane se nahi hota, work bhi karna chahiye."

## Bug 1 — Gmail Connect button dead (LIVE, verified 2026-12-10 08:53 IST)

**Kya hota tha:** Connectors page par Gmail ka Connect dabane par kuch nahi dikhta tha — na detail panel, na naya message. Do baar try kiya, dono baar silent.

**Root cause (code me mila):** `goGoogleConnect()` bina `for` ke call hota tha, aur blocked hone par sirf top notice set karta tha — wahi notice jo page par pehle se dikh raha tha. Isliye tap ka koi visible effect hi nahi tha. YouTube/Drive ke liye `for` pass hota tha, isliye unka panel khulta tha; Gmail aur Google Account ke liye nahi.

**Fix — `app/connectors/page.tsx`:**
- `DetailId` me `"gmail"` joda.
- Gmail ka apna detail panel banaya — status, amber not-configured box (`googleNotConfiguredDetail` + "Zaara se step-by-step poochho" link), `gmailSteps`, aur Connect button. Panel `Close` se band hota hai.
- `goGoogleConnect("gmail")` — blocked hone par ab Gmail panel khulta hai; Google Account row ab `goGoogleConnect("calendar")` bhejta hai, to uska panel bhi khulta hai (pehle uska bhi nahi khulta tha).
- Gmail row ko `viewDetail: "gmail"` mila — connected hone par View button bhi dikhega.
- Naye locale strings: `connectors.gmailSteps` (hi + en).

**Ab tap kabhi silent nahi:** setup nahi hai to panel + Hindi reason dikhta hai; setup ho jayega to real Google sign-in khulega.

## Bug 2 — Guide trigger unreliable (LIVE, verified 2026-12-10 08:53 IST)

**Kya hua tha:** Chat me "YouTube connect kaise karein" pehli baar poochne par generic TV-linking jawab aaya (Google Cloud/API/OAuth/Vercel ka kuch nahi), wahi sawal 2-3 minute baad dobara poochne par poora guide aaya.

**Root cause — do hisse:**
1. **Deploy lag (mukhya wajah):** commit `60bbda1f` push 08:53 IST par hua, aur pehla live test bhi 08:53 par hi chala — Vercel deploy abhi build ho raha tha, purana version serve ho raha tha jisme guide branch thi hi nahi. Dusri koshish tak naya deploy live ho gaya. Code me koi TV wala jawab hai hi nahi — wo purane model ka jawab tha.
2. **Asli code kamzori (is fix me theek ki):** guide branch Gmail branch ke BAAD thi. "mera gmail connect karo" Gmail ke read intent ("mere") se match karta hai, to guide ki jagah "Gmail not connected" reply milta — guide dab jata tha. Aur phrase list naye wordings par brittle thi.

**Fix:**
- `app/api/chat/route.ts`: guide branch ab Gmail branch se PEHLE chalti hai. Guide deterministic hai — `detectConnectGuideIntent` match kare to model ko poochha hi nahi jata, isliye generic jawab aa hi nahi sakta.
- `lib/connect-guides.ts`: phrase list badi ki (connect kaise karein/karun/karna hai/karne ka tarika, jodna, login kaise, ...), aur token fallback joda — connector ka naam + connect/setup verb ho to guide milega, wording kuch bhi ho ("mera gmail connect karo", "youtube ko kaise jodu"). Publish ("youtube par upload karo"), analytics, digest, Gmail read ("mere naye email dikhao") abhi bhi guide se nahi khate — test me verify kiya.

## Build + smoke test results

- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **pass** (Next.js 14.2.35)
- Smoke test `/tmp/zaara-smoke-fix2.mjs` (local production server port 3102, real `/api/chat` route, Groq quota nahi jala) — **20/20 pass**: 10 guide phrases (YouTube/Gmail/Google/"mera gmail connect karo"/"youtube ko kaise jodu"/Instagram/Drive/GitHub/Telegram/WhatsApp), repeat phrase byte-identical deterministic, publish/analytics/digest/content-pack/gmail-read NOT swallowed, connectors page 200, gmail/auth redirect (no raw JSON), status `gmailConfigured: false`.
- Ek note: `/connectors` ka server HTML khaali hota hai kyunki page client-rendered hai (`if (!mounted) return null` — pehle se aisa hi hai). Isliye smoke me page ke naam JS bundle se verify kiye — Gmail detail strings bundle me hain.

## Files changed

| File | Kaam |
|---|---|
| `app/connectors/page.tsx` | Gmail detail panel, `goGoogleConnect("gmail")`, Google Account panel fix |
| `locales/hi.json`, `locales/en.json` | `connectors.gmailSteps` |
| `lib/connect-guides.ts` | Badi phrase list + token fallback (connector + connect verb) |
| `app/api/chat/route.ts` | Guide branch Gmail branch se pehle |
| `CONNECTORS_FIX_2.md` | Ye file |

## Honest remaining blocker — code se fix NAHI ho sakta

Vercel me `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` nahi hain, isliye koi bhi Google connect end-to-end complete nahi ho sakta. Button ab imaandari se wahi batata hai aur setup ke baad Google ki sign-in kholega — par connect tabhi hoga jab SANNI ye karega (apne login se, password/OTP kabhi mat dena):

1. Google Cloud Console (console.cloud.google.com) → naya free Project → 4 API enable (Gmail, Calendar, Drive, YouTube Data API v3).
2. OAuth consent screen → OAuth client ID (Web application) → redirect URI `https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback`.
3. `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` Vercel env me dalo → Redeploy.
4. Phir Zaara me Settings → Connectors → Gmail/YouTube/Drive → Connect dabao — Google ki apni screen par sign in karo.

Chat me Zaara se "Google setup kaise karein" poochho — wo ye steps khud batayegi (guide Zaara ke andar hai, commit `60bbda1f` se).

**Deferred / waada nahi:** WhatsApp Business verification, Meta app review — inke liye SANNI ke apne Business account + verification chahiye; code se fake connect nahi banaya.
