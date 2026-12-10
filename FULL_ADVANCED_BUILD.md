# Zaara Full Advanced Build + Autonomous Mode

**Date:** 2026-12-10 (subah, IST)
**Previous HEAD:** `5ece0b8b` (citation/disclaimer/digest fix)
**New HEAD:** (push pending — neeche dekho)
**Status:** Build pass, smoke test 41/41 pass, local production server par 4 route branches live-verified. **⚠️ PUSH NAHI HUA:** GitHub push-files ke liye system approval card aaya tha, time par approve nahi hua — card expire ho gaya, push perform nahi hua. Remote head abhi bhi `5ece0b8b` hai. SANNI ko card approve karna hoga, tabhi dobara push kiya jayega. Vercel auto-deploy + live browser test uske baad parent agent karega.

## 1. Research citation fix — LIVE FAILURE FIXED (pehle kaam)

**Fail tha (2026-12-10 07:09 IST):** "Bharat me monsoon kab aata hai" par jawab mila — "koi bharosemand source nahi mila", koi citation nahi.

**Root cause (live curl se verify kiya):**
1. DuckDuckGo Instant Answer ordinary sawalon par khaali abstract deta hai.
2. Wikipedia ko poora Hinglish sentence bheja jata tha ("Bharat me monsoon kab aata hai") — Wikipedia ne garbage diya (ek singer ka page). Saaf keyword "Monsoon" par sahi article milta hai; "bharat monsoon" par kuch nahi milta.
3. Node fetch ko DuckDuckGo Lite 202 bot-check page deta hai — browser-like headers chahiye.

**Fix — naya file `lib/search.ts`:**
- `extractKeywords()` — sawal se saaf keywords nikaalta hai ("Bharat me monsoon kab aata hai, research karke batao" → "bharat monsoon"; verb "aata" ab stopword hai).
- `wikipediaKeywordVariants()` — try karta hai: full keywords → sabse lamba content word ("monsoon") → "India monsoon" / "Indian monsoon".
- `duckDuckGoLiteSearch()` — browser-like headers (Chrome UA + Accept) se real result links nikaalta hai (Wikipedia, Britannica, NOAA…).
- `tavilySearch()` / `serperSearch()` — optional strong search APIs, sirf tab jab key server env me ho (`TAVILY_API_KEY` / `SERPER_API_KEY`). Bina key ke free chain hi chalti hai.
- `searchWithRealSources()` — chain: Tavily (key ho to) → Serper (key ho to) → DDG Instant → DDG Lite → Wikipedia OpenSearch (variants). Pehla source jo real URL de, wahi use hota hai.
- `lib/research.ts` ab isi chain ko use karta hai; purana single-fallback code hata diya. `ensureCitations()` pehle se tha, ab us tak real sources pahunchte hain.

**Kabhi fake citation nahi:** koi source na mile to research imaandari se kehta hai "koi bharosemand source nahi mila" — link man se nahi banata.

**Verify kiya (fake model + real live search, Groq quota nahi jala):** monsoon sawal par chain ne real source diya (DDG Lite se Hindi Wikipedia मानसून link), fake-model research reply me `[1]` citation + Sources list aayi. Smoke test 41/41 pass.

## 2. Content engine — `lib/content.ts`

- `buildContentPack()` — roz ka pack: **2 YouTube Shorts + 1 Instagram Reel**, din ke hisaab se topic rotate hota hai (Kundli Matching–Shaadi, Manglik Dosh, Aaj Ka Rashifal, Love Matching, Shani Sade Sati, Kaal Sarp Dosh).
- Har item me: hook, 15–30 sec Hinglish script, title, description/caption, hashtags, pinned comment, thumbnail text, best time (IST).
- Chat commands: **"aaj ka YouTube pack banao" / "aaj ka Reel pack banao" / "content pack banao"** — route `mode: "content-pack"` se pack deta hai, bina kisi provider key ke.
- Zaara script/caption likhti hai — video shoot/edit SANNI karta hai, Zaara video nahi banati.

## 3. Analytics hook — `lib/content.ts` me `buildChannelSummary()`

- Chat command: **"mere channel ka haal batao"** — route `mode: "analytics"`.
- **Koi number invent nahi karta:** account connect nahi hai to saaf kehta hai "live subscriber/views nahi pata — account connect nahi hai", aur YPP thresholds batata hai (fan funding: 500 subs + 3,000 hours / 3M Shorts views; ads: 1,000 subs + 4,000 hours / 10M views; 1 Feb 2027 se 8,000 hours / 20M views).
- SANNI numbers bataye ("mere 15 subscriber ho gaye") to Zaara yaad rakh kar track karegi.

## 4. YouTube + Instagram publish — `lib/publish.ts`

- **Real API clients, fake success kabhi nahi:**
  - YouTube Data API v3 `videos.insert` (resumable upload, scope `youtube.upload`). URL se upload nahi hota — asli video file chahiye, warna imaandari se "no-video-file".
  - Instagram Graph API v25: container create → poll FINISHED → publish. Public MP4 URL chahiye; account Business/Creator hona chahiye.
- Bina OAuth token ke dono `NOT_CONNECTED` dete hain + SANNI ko ek-baari connect karne ke steps batate hain. Password/OTP kabhi nahi manga jata — SANNI khud Google/Meta ki login screen par sign in karega; token sirf Vercel env me.
- Chat command: **"youtube par upload karo" / "instagram par post karo"** — route `mode: "publish"` se **draft** deta hai, post nahi karta (autonomous mode OFF hone par bhi, connect na hone par bhi).

## 5. Autonomous mode — `lib/autonomous.ts`

**SANNI ka rule:** baar-baar order/approval nahi — ek baar power do, phir Zaara chhote kaam khud kare (research, ideas, scripts, posting) bina poochhe.

- **Default OFF.** On karne ke tareeke: chat me **"autonomous on karo"** (ya server env `ZAARA_AUTONOMOUS_MODE=on`, sirf testing ke liye). Setting SANNI ke device par (localStorage) rehti hai aur har chat request ke saath server tak jati hai.
- **Band karna:** chat me **"autonomous band karo"** — turant OFF, power wapas SANNI ke paas. Status poochhna: "autonomous status kya hai".
- **Hard boundaries — hamesha ON, autonomous mode me bhi, koi chat command inhe band nahi kar sakta:**
  - NO paisa kharch (koi purchase, paid API, subscription nahi)
  - NO account delete, NO password/OTP/bank share
  - NO trading (buy/sell nahi, personalised investment advice nahi)
  - NO voice cloning
  - NO fake citations, fake prices, fake views/subs, fake links
  - NO real phone calls
  - YouTube/Instagram par post **sirf tab** jab (a) SANNI ne account ek baar apne OAuth login se connect kiya ho AND (b) us account ke liye autonomous posting on ki ho — warna post draft hi rehta hai.
- **Daily safety caps (autonomous mode me):** max **3 YouTube uploads/day** aur max **3 Instagram posts/day** — kabhi zyada nahi.
- **Log:** har autonomous action log hota hai (kya kiya, kab) — SANNI review kar sakta hai (device par `zaara.autonomous-log.v1`).
- Code me enforce hai: `isForbiddenAction()` + `canAutonomousAction()` — smoke test me spend/delete/trading/voice-clone ON mode me bhi blocked, upload OFF mode me blocked, cap 3 par blocked, cap ke andar connected+enabled par allowed.

## 6. Files changed

| File | Kaam |
|---|---|
| `lib/search.ts` | **Naya** — strong search chain (Tavily/Serper optional, DDG Instant, DDG Lite, Wikipedia variants) |
| `lib/content.ts` | **Naya** — content packs + analytics summary + intent detection |
| `lib/publish.ts` | **Naya** — YouTube upload + Instagram Reel publish clients, NOT_CONNECTED honesty |
| `lib/autonomous.ts` | **Naya** — autonomous mode, boundaries, caps, log, chat commands |
| `lib/research.ts` | Search chain `lib/search.ts` se joda; purana Wikipedia fallback hataya |
| `lib/types.ts` | Mode union me `content-pack` / `analytics` / `publish` jode |
| `lib/chat.ts` | `sendChat` me `autonomous` flag pass hota hai |
| `app/api/chat/route.ts` | Content pack, analytics, publish branches (bina key ke chalte hain); `autonomous` body field |
| `components/ChatBox.tsx` | "autonomous on/band karo" commands + flag pass |
| `.env.example` | TAVILY/SERPER, YouTube, Instagram, ZAARA_AUTONOMOUS_MODE vars |
| `FULL_ADVANCED_BUILD.md` | Ye file |

Step 1/2/3, Morning Digest heading, stock disclaimer — sab pehle jaise kaam karte hain (smoke test me verify).

## 7. Build + smoke test results

- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **pass** (Next.js 14.2.35)
- Smoke test `/tmp/zaara-smoke-full-advanced.mjs` (fake model, real live search, Groq quota nahi jala) — **41/41 pass**: keywords, search chain (monsoon → real source), research citations, content pack, analytics honesty, publish NOT_CONNECTED, autonomous boundaries/caps, digest heading, stock disclaimer.
- Local production server (`next start`, port 3100) par real `/api/chat` route test — **4/4 pass**: content pack, analytics, publish draft ("Post nahi hua — Autonomous mode is OFF" + connect steps), Morning Digest heading.
- **Ek limit:** local machine par koi Groq/OpenRouter/Gemini key nahi hai, isliye real provider wali research call local route se test nahi ho payi (offline reply aaya). Research ka live end-to-end test Vercel deploy ke baad parent agent karega (wahan keys hain).

## 8. Live vs SANNI ka kaam (abhi baaki)

**Live (deploy ke baad):** orchestrator, deep research (naye chain ke saath), content packs, analytics summary, publish drafts, autonomous mode on/off, Morning Digest, stock disclaimer.

**SANNI ko karna hai (ek-baari, apne login se — password/OTP kabhi nahi dena):**
1. **Search API key (optional):** free Tavily ya Serper key — bina key ke bhi research chalti hai, key se results aur strong honge. Key mile to Vercel env `TAVILY_API_KEY` me daalni hai.
2. **YouTube connect:** Google Cloud me YouTube Data API v3 enable + OAuth client + apne channel se sign in → `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` / `YOUTUBE_REFRESH_TOKEN` Vercel env me.
3. **Instagram connect:** Instagram ko Business/Creator account banao → Meta app me Instagram product → apne Instagram se login → `INSTAGRAM_ACCESS_TOKEN` + `INSTAGRAM_USER_ID` Vercel env me.
4. **Autonomous posting (optional):** upar wale connects ke baad, jis account par auto-post chahiye uske liye autonomous posting on karna (abhi code me `autonomousPostingEnabled: false` hai — connect hone ke baad SANNI ke approval se on hoga).
5. **Profit split %** — abhi tak decide nahi hua; paise aane se pehle likhit me decide karna hai.
6. **YouTube channel link + Instagram username** confirm karna (analytics track karne ke liye).

**Deferred (waada nahi):** video shoot/edit, camera/screen, Live2D/video avatar, Play Store app, payments, real phone calls, stock trading.
