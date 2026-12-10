# Gmail Connect fix — token exchange me client_id / client_secret missing tha

**Date:** 2026-12-10, subah ~10:00 IST
**Status:** Fix local par ready hai, GitHub push + Vercel redeploy SANNI ki haan ke baad hoga.

## SANNI ko jo dikh raha tha

- Gmail Connect dabane par Google sign-in khulta tha, account chun kar Allow bhi ho jata tha.
- Wapas aate hi Connectors page par: **"Gmail could not be connected. Please try again."**
- Redirect URI mismatch (Error 400) aur Testing-mode / test-user wala Error 403 — dono pehle hi fix ho chuke the. Sign-in khulna matlab wo dono theek hain.

## Asli wajah — code me bug tha, SANNI ki setup me nahi

`lib/gmail-server.ts` me `postToken()` Google ke token endpoint
(`https://oauth2.googleapis.com/token`) ko request bhejta tha, par usme
`client_id` aur `client_secret` **kabhi bheje hi nahi jaate the** — sirf ye
check hota tha ki Vercel me dono env vars hain ya nahi.

Google ka Web-app (confidential client) token exchange bina
client_id + client_secret ke hamesha `invalid_client` dekar fail karta hai.
Isliye callback ka har step fail hota tha:

1. `exchangeCodeForTokens()` → Google se token hi nahi milta → fail
2. Callback har failure ko ek hi generic `/connectors?gmail=error` par bhejta hai,
   isliye SANNI ko kabhi pata hi nahi chala ki atak kahan raha hai.

Saboot: GitHub callback (`app/api/github/callback/route.ts`) me `client_id` +
`client_secret` sahi se bheje jaate hain — Google wale me hi chhoote the.
Refresh-token wala rasta (`refreshAccessToken`) bhi isi `postToken()` se
jata hai, to wo bhi isi bug se fail hota — fix dono ko ek saath theek karta hai.

## Fix (1 file, 2 lines)

`lib/gmail-server.ts` — `postToken()` me token request bhejne se pehle:

```ts
body.set("client_id", clientId);
body.set("client_secret", clientSecret);
```

Secret kabhi log nahi hota, kabhi browser ko nahi bheja jata — sirf server
se Google ko jata hai, jaise GitHub flow me pehle se hota hai.

## Verification (local, bina koi real key chhuye)

- `npx tsc --noEmit` — 0 errors
- `npm run build` — pass
- Token-request smoke test (dummy client id/secret, Google ko real call nahi):
  code-exchange aur refresh-token — **dono requests me client_id +
  client_secret maujood (2/2 PASS)**. Fix se pehle wahi test fail hota,
  kyunki body me ye fields the hi nahi.

## Push ke baad SANNI ko kya karna hai

1. Push hote hi Vercel khud redeploy karega — alag se redeploy ki zaroorat nahi.
2. Deploy Ready hone par Zaara → Connectors → Gmail Connect dabao.
3. **Upar wala test-user account chuno** (Sandeep Kumar wala, jo Test users
   me dala hai) — sannikumar91898 wala nahi — aur Allow karo.
4. Is baar "Connected" dikhna chahiye. Phir wahi YouTube ke liye karo.

## Agar phir bhi "could not be connected" aaye

To agli check Gmail API hai: Google Cloud → APIs & Services → Enabled APIs
me **Gmail API** on honi chahiye. Callback email nikalne ke liye
`gmail.googleapis.com/gmail/v1/users/me/profile` call karta hai — API band
ho to wahan bhi fail hoga. Guide me ye 4 APIs pehle se likhi hain (Gmail,
Calendar, Drive, YouTube Data API v3) — SANNI ke screenshots me APIs wala
page kabhi dikha nahi, isliye ye check abhi bhi pending hai.
