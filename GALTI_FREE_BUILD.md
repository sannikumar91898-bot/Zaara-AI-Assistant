# Zaara Galti-Free Build — 15 December 2026
Created & Architected by Sanni Thakur

SANNI ne 2026-12-15 ko Galti-Free batch shuru karne ki haan di.
Ye build LOCAL hai — push nahi hua, SANNI ki haan ke baad hoga.
Persona/voice/face/pricing nahi chhua. UI chrome English, baat-cheet
user ki bhasha me, local-first aur kids safety jaise the waise.

## Kya bana

### 1. Raw markdown saaf (PASS)
Jad: `components/Message.tsx` sirf code block samajhta tha, isliye
model ke `**`, `###`, `|` screen par waise ke waise dikhte the.
- Naya `lib/markdown-clean.ts` — bina dependency ka pure parser:
  heading, bold/italic, list, asli table, quote, link, inline code.
  Code block bilkul intact. Aadha stream hua `**bold` bhi raw nahi
  dikhta. Koi HTML injection nahi (React text node hi bante hain).
- `Message.tsx` ab isi parser se render karta hai; table phone par
  side-scroll hoti hai, layout nahi tootta.

### 2. Routing saaf — kaam ke hisaab se dimaag (PASS)
- Naya `lib/task-routing.ts`: fast (chhota kaam/call), standard
  (roz ki baat), hard (coding/maths/research/detailed).
- Temperature: coding/maths 0.2, hard factual 0.3, garam baat 0.7.
- Provider kram: standard/hard Gemini main → Groq → OpenRouter;
  fast Groq → Gemini → OpenRouter (pehla shabd tez). Streaming me
  bhi yahi: fast race, baaki Gemini pehle, backup baad me.
- Engine wahi purane — koi naya paid model nahi, DeepSeek/Qwen
  backend nahi. Research swarm/orchestrator pehle se hard raaste hain.
- Jawab JSON me `route` tier bhi aata hai (jaanch ke liye).

### 3. Gmail/YouTube jhootha "Not connected" (PASS — jad mili)
Jad: har re-consent stored connection ko REPLACE kar deta tha —
sirf us baar maange gaye scope ke saath. YouTube connect karke
baad me Gmail-only reconnect karo to youtube scope (aur aksar
refresh token) mit jata tha, row wapas "Not connected" dikhati thi.
- `lib/gmail.ts`: `mergeGmailConnection` (same account: scope ka
  union + purana refresh token bacha), short-form scope pehchan,
  `gmailConnectionState` (expired+refresh = connected, bina
  refresh = expired — nakli Connected kabhi nahi).
- Callback page ab merge karke save karti hai; Google auth me
  `include_granted_scopes=true` joda.
- Connectors page honest state padhti hai.

### 4. Galti-test set (PASS)
`scripts/check-galti-free.mjs` — 25 local checks, sab PASS:
markdown saaf, routing tier, jhooth-rok persona niyam, rolling
summary memory, bhasha pehchan, sandbox hisaab, Gmail merge,
engine kram. Live test alag hai (`--live` flag, quota lagta hai).

### 5. MFCC live retest (PASS)
15 Dec 2026, live Zaara API, ek hi test: sahi scientific jawab
Hinglish me (Mel scale, STFT, log+DCT, feature extraction),
5.9 second, Gemini, offline nahi. Jawab me `###`/`**` the — wahi
raw nishan jo is batch ka naya renderer saaf karega (push ke baad).

### 6. Groq backup (code taiyaar, key SANNI ka step)
Code path verified: `GROQ_API_KEY` env var, model
`openai/gpt-oss-120b`, kram Gemini → Groq → OpenRouter, quota par
khud agle engine par. Live health: Groq abhi **not connected**.
SANNI ka step (jab chaaho): Vercel → zaara project → Settings →
Environment Variables → naam `GROQ_API_KEY`, value apni free Groq
key (console.groq.com se), Production tick, Save, phir Redeploy.
Key chat me kabhi nahi bhejna.

## Test natije
- TypeScript: saaf (koi error nahi)
- Production build: PASS (`/chat` 53.8 kB)
- Naya galti-free check: **25/25 PASS**
- Saare check scripts: **36/36 PASS** (audit-fixes ka ek purana
  source-check naye routing ke hisaab se update kiya, niyam wahi)
- Local smoke: `/chat` 200, `/connectors` 200, health OK
  (local par key nahi hain, isliye engine not-connected — sahi hai)

## Files badli
- `lib/markdown-clean.ts` (naya), `components/Message.tsx`
- `lib/task-routing.ts` (naya), `app/api/chat/route.ts`
- `lib/gmail.ts`, `lib/gmail-server.ts`,
  `app/api/gmail/callback/route.ts`, `app/connectors/page.tsx`
- `scripts/check-galti-free.mjs` (naya),
  `scripts/check-audit-fixes.mjs` (ek check update)
- `GALTI_FREE_BUILD.md` (ye note)

## Imaandaar seema
- Push/live nahi hai; phone par table/markdown aur connector label
  SANNI ke phone test se hi pakka hoga. Score 89/100 hi rahega.
- Groq key ke bina backup asal me chalega ya nahi, ye key judne ke
  baad hi test hoga.
- Routing heuristic hai — kabhi-kabhi tier andaze se lagega;
  galat tier par bhi jawab aayega, sirf engine/temperature badlega.
