# Fix — Citation + Stock Disclaimer + Morning Digest Label

**Date:** 2026-12-10 · **Status:** Fixed locally, build passes, smoke-tested.
**NOT pushed to GitHub, NOT deployed to Vercel** (SANNI ki approval ke baad hi push/deploy).
**Live failures (test 2026-12-10 06:58–06:59 IST, commit `bd839aef`, `/chat`):**

| # | Live sawal | Live me kya hua | Asli wajah (root cause) |
|---|---|---|---|
| 1 | "Bharat me monsoon kab aata hai, research karke batao" | Jawab sahi tha, par **koi citation `[1]`, `[2]` aur koi Sources list nahi** aayi | `needsDeepResearch` trigger to ho raha tha, par `runDeepResearch` me DuckDuckGo Instant Answer se aksar koi source nahi milta (aam sawalon par abstract hi nahi hota) → research `ok: false` lautata tha → route chupchaap simple path par gir jata tha → bina citation wala jawab |
| 2 | "Reliance ka share kaisa hai?" | Market band hai bola, par **"ye salah nahi hai" disclaimer nahi** aaya | Route me **stock ka koi branch hi nahi tha**. Orchestrator bhi trigger nahi hua ("share" uske routing words me nahi tha) → simple 1-turn path ne model ke apne gyaan se jawab diya, bina tool, bina disclaimer |
| 3 | "good morning" | Sahi date + plan check aaya, par **"Morning Digest" heading/label nahi** aaya | `buildMorningDigest` ki pehli line sirf greeting thi — heading kabhi likhi hi nahi gayi thi |

## Kya badla — files changed

| File | Change |
|---|---|
| `lib/research.ts` | **Wikipedia fallback:** DuckDuckGo se source na mile to Wikipedia API (en + hi) se asli URLs laata hai. **Citation enforcement:** naya `ensureCitations()` — model ne `[1]`/Sources chhoda to bhi reply server se real Sources list ke saath hi niklega. **Honest no-source:** source bilkul na mile to ab `ok: true` + imaandaar jawab ("koi bharosemand source nahi mila") — pehle wala `ok: false` silent fallback hata diya, taaki bina citation wala jawab kabhi na aaye. Final model call fail ho to bhi notes + Sources se deterministic cited reply. Routing signals badhaye ("research karke", "khoj karke", "pata karo", "kab aata hai" …) |
| `lib/ultron.ts` | **Digest heading:** `buildMorningDigest` ab pehli line me `🌅 Morning Digest — Subah ki Briefing` (hi) / `🌅 Morning Digest` (en) likhta hai. **Naya `ensureStockDisclaimer()`:** reply me disclaimer na ho to jod deta hai, ho to duplicate nahi karta. Stock words badhaye (`bse`, `nse`, `share market` …) |
| `lib/orchestrator.ts` | `needsOrchestrator` me stock words jode — "Reliance ka share kaisa hai?" ab tool loop par jata hai. `stock_info` tool ki description me saaf likha: disclaimer **hamesha** verbatim dohrayein, fail/market-band par bhi |
| `lib/tools.ts` | Koi change nahi — `stockInfo` pehle se hi har result (success + failure) me disclaimer jodta tha; problem route me thi, tool me nahi |
| `app/api/chat/route.ts` | **Naya stock branch** (digest branch ke baad, key check se pehle): har stock sawal `stockInfo` se jata hai, disclaimer server-side har reply par lagta hai — success par bhi, failure par bhi. **Disclaimer enforcement** orchestrator + Groq + OpenRouter + Gemini — teeno simple paths par. **Deep-research return** par `ensureCitations` lagaya. Stock detection strong signals par hai (`ka share`, `share kaisa`, `sensex` …), taaki "ye share karo" galti se stock na ban jaye; `bse`/`nse` par word-boundary lagayi (`observe` jaisa shabd trigger na kare) |
| `lib/types.ts` | `ChatApiResponse.mode` me `"stocks"` joda |
| `FIX_CITATION_DISCLAIMER.md` | Ye file (local summary only) |

**Nahi chhua:** avatar, pricing, safety/Gmail/image branches (pehle ki tarah chalte hain), Step 1 + Step 2/3 ka behaviour, UI locale (hi/en), language-agnostic replies.

## Verification (local only, 2026-12-10)

- `npx tsc --noEmit` — **0 errors**.
- `npm run build` — **pass** (13 static pages, `/api/chat` dynamic).
- Smoke test (compiled libs `/tmp/fix-smoke`, fake model + fake search, **koi Groq quota nahi**) — **22/22 pass**: live wala research sawal routing karta hai, fake model ne citation chhoda to bhi reply me `[1]` + Sources list aayi aur URL asli tha, no-source par imaandaar jawab aaya (koi fake `[1]` nahi), digest dono bhasha me "Morning Digest" heading se shuru hota hai, disclaimer HI + EN dono me lagta hai aur duplicate nahi hota, `stockInfo` failure par bhi disclaimer hai, orchestrator "Reliance ka share kaisa hai?" par trigger hota hai, greeting par nahi.
- Local server smoke test (`next start`, port 3102, **koi Groq key nahi**):
  - `/api/health` ok.
  - `POST /api/chat` "good morning" → reply **`🌅 Morning Digest — Subah ki Briefing`** se shuru, `mode: "digest"` ✓
  - `POST /api/chat` "Reliance ka share kaisa hai?" → imaandaar failure + **`Ye salah nahi hai — main koi financial advisor nahi hoon…`** disclaimer, `mode: "stocks"` ✓
  - `POST /api/chat` research sawal → offline reply (local env me koi key nahi — expected; research ka cited path fake-model test me cover hai, aur Vercel par key hai to wahan chalega).
  - Server band kar diya, port 3102 free.

## Abhi bhi kya nahi hai / dhyaan dein

- Research ka live test Vercel par key ke saath hi hoga — push ke baad wahi monsoon sawal dobara bhejna, citation aani chahiye.
- Stock branch deterministic hai (web summary + disclaimer); model se warm summary abhi nahi banaya — jaan-boojh kar, taaki disclaimer kabhi na chhoote.
- Steps 5–8 (skills, scheduler, local Ollama brain, code assistant) abhi bhi baaki hain.

## SANNI ki approval se pehle push/deploy nahi

1. Ye summary padh kar "push karo" kahein.
2. Push ke baad Vercel auto-deploy — phir `/chat` par wahi 3 live test: (a) monsoon research sawal → `[1]`, `[2]` + Sources list aani chahiye; (b) "good morning" → "Morning Digest" heading aani chahiye; (c) stock sawal → "ye salah nahi hai" disclaimer aana chahiye, market band ho to bhi.
3. Kuch bhi naya kharch nahi, koi nayi key/env var/Google login nahi chahiye.
