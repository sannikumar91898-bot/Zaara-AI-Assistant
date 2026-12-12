# Chat Connection Fix + Browser Power (2026-12-12)

SANNI ki shikayat: lamba Hindi cybersecurity simulation prompt bheja, jawab ki
jagah English banner aaya — "The reply could not come through — something went
wrong with the connection." Uske shabdon me: "Ye problem baat karte karte aata
hai calling pe nhi." Saath me poori chat transcript se aur galtiyan mili:
paheli galat, protein-folding code bina chalaye guessed number, correction
message ko link samjha, Benford prompt ko YouTube connect guide mila.
Aur SANNI ki nayi maang: "Uske paas tumhari tarah browser open karne ka power
nahi hai — Add karo" + "Website tak simit nahi, super brain AI hai, us level
pe socho."

## Root cause (evidence ke saath)

1. **Gemini-only deployment par swarm chalta hi nahi tha.**
   `buildResearchCallModel()` sirf Groq/OpenRouter key par model deta tha.
   Chat route me swarm branch ki shart thi `detection.kind === "task" && callModel`.
   Gemini key hone par bhi callModel null → lamba hard prompt ack + background
   swarm ki jagah heavy inline path (deep research / orchestrator / provider
   waterfall) me gaya, jahan har provider 25s timeout + 3 attempts + continuation
   calls milakar 60s serverless limit paar kar sakte the. Slow data (26.3 KB/s)
   par connection mar gaya. Detection khud sahi tha — probe me wahi prompt
   `{kind:"task", simulation:true, calculation:true}` aaya.
2. **Double heavy request.** Client stream attempt fail hone par wahi poori
   bhaari request `sendChat()` se dobara bhejta tha — quota/time dono double,
   doosri baar bhi wahi maut.
3. **English error Hindi user ko.** Notice banner UI chrome `t()` se English
   tha, jabki reply-language rule user ki bhasha maangta hai.
4. **Link hijack (proven).** `extractBareDomains` har alphabetic ending ko
   domain maanta tha — correction message ka `math.exp` → `https://math.exp`
   kholne ki koshish → "link could not be opened".
5. **Guide/Gmail/Analytics hijack (proven local API se).** Connector token
   substring match ("yt" in "analytics"), generic phrases ("setup kaise",
   "jod do"), Gmail intent me "email logs check karo", analytics intent me
   akela shabd "analytics" — Benford forensic prompt teeno me fas sakta tha.
6. **Code verification nakli thi jahan sandbox kamzor tha.** Sandbox
   `import math` / `math.exp` jaanta hi nahi tha, code chala nahi, phir bhi
   draft me "Final Minimum Energy: -5 to -7" guessed range gaya. Critic ko
   research notes YA codeBlock milta tha, dono nahi; guessed number par koi
   deterministic rok nahi thi.
7. **Paheli reasoning rule kamzor tha** — "har hissa check karo" tha, lekin
   kaun kis kaam me vyast hai / gas-vs-bijli / roshni wali bhautik shartein
   spasht nahi thi.

## Fix

### Chat connection (core)
- **Gemini ab Super-Brain ka model hai** (`lib/workers.ts`): Groq → OpenRouter
  → Gemini fallback chain swarm/research/fan-out teeno me. Gemini-only par bhi
  lamba prompt = instant warm ack + background swarm + status card.
- **Deadline budget** (`app/api/chat/route.ts`): elapsed-time checks — provider
  retry 32s ke baad band, continuation pass 42s ke baad skip (chhota jawab >
  mara connection), deep research/orchestrator der se shuru nahi hote, fan-out
  35s par ack + background (inline intezaar me connection nahi marta).
- **Double request band** (`components/ChatBox.tsx`): pehla attempt 20s se
  zyada chala aur fail hua to wahi bhaari request dobara nahi — user ki bhasha
  me imaandaar jawab, message surakshit, Try again kaam karta hai.
- **Error user ki bhasha me:** notice banner ab last user message ki bhasha
  me (Hindi/Hinglish → Hinglish), button English chrome rehta hai.
- `/api/workers` ko `maxDuration = 60` — background swarm ko poora window.
- Provider fallback pehle se tha (Groq → OpenRouter → Gemini), ab deadline ke
  andar bandha hai; total failure par imaandaar busy reply user ki bhasha me.

### Routing (transcript wali galtiyan)
- **Link opener** (`lib/browse.ts`): bare domain sirf asli TLD par; code naam
  (`math.exp`, `np.arange`, `plt.show`, `os.path`…) kabhi domain nahi; lamba
  analytical prompt me link ka zikr open-request nahi, jab tak spasht
  "ye link kholo" na ho. Asli URL/domain + kholo ab bhi khulta hai, email
  kabhi nahi.
- **Connector guide** (`lib/connect-guides.ts`): whole-word token match,
  analytical/framework veto, generic phrases sirf chhote message me.
  "YouTube connect kaise karein?" ab bhi YouTube guide deta hai.
- **Gmail intent** (`lib/gmail-intents.ts`) + **analytics/content intent**
  (`lib/content.ts`): lambe/analytical prompt par veto; "mere naye email
  dikhao" aur "mere channel ka haal" ab bhi sahi jaate hain.

### Code verification (protein folding)
- Sandbox (`lib/code.ts`) ab asli maths jaanta hai: `import math`,
  `from math import …`, `math.exp/sqrt/log/sin/cos/tan/floor/ceil/pi`,
  bare `exp()` aadi, `x += …` augmented assignment.
- **Missing-import repair:** `math.exp` bina `import math` ke real Python me
  crash karega — sandbox bhi mana karta hai, phir repair pass import jodkar
  code SACH me chalata hai aur repair bata kar real output deta hai.
- **Guessed-number rok:** `guessedResultReject()` — bina verified run ke
  "Final Minimum Energy: -5 to -7" jaisa computed claim draft me aaya to
  Critic deterministic reject karta hai; repair me number hatana padta hai
  ya imaandaari se "sandbox me chal nahi paya" kehna padta hai.
- Critic ko ab research notes **aur** Coder result dono milte hain;
  verification na ho to draft ko formula/assumptions tak seemit rakha jata hai.

### Paheli reasoning
Persona EN + HI, kids, aur Gemini Live — chaaron me: har insaan/cheez ki list
ki kaun kis kaam me vyast hai, vyast ko hatao, bhautik shartein check karo
(gas vs bijli, roshni kiske liye chahiye), har up-sawal ka alag jawab, aakhri
jawab saare sanketon par fit. (Chess paheli ka sahi jawab: teesra khud ke
saath khel raha hai; bijli jaane par khana gas par jaari reh sakta hai,
padhne/chess wale ko roshni chahiye.)

## Browser power — Super-Brain level

### Stage A (ab, is build me — free, website ke andar sabse mazboot)
- **Link reliability:** asli URL/domain hamesha preview; non-link message
  kabhi link opener trigger nahi karta; fail par imaandaar wajah + retry,
  page ka content kabhi guess nahi.
- **Multi-page reading + compare:** 2–3 link ek saath bhejo ("dono compare
  karo …") — sab padhkar tulna: title, summary, page par dikhi keemat,
  mukhya hisse, sources. Swarm Researcher bhi user ke link aur apne top
  sources ko kholkar padhta hai — citation padhe hue text par tikta hai.
- **Page understanding:** khule page ke key points, dikhi hui keematein,
  headings, links — user ki bhasha me; page research memory me save hota
  hai (device par, deletable) taaki follow-up sawal padhe hisse se jawab paaye.
- **Search-to-open:** "GitaTalk website kholo / iske baare me padho" bina
  link ke — real search se dhoondhkar top result padhti hai; na mile to
  imaandaari se kehti hai, guess nahi karti.
- **YouTube:** embed chat me chalta hai + title/channel metadata summary;
  transcript ka jhootha daava kabhi nahi.
- **In-app Browser polish:** address bar, back/forward, reload, full-screen,
  **history device par save + ek-ek delete + clear all (delete = sach me
  gone, key hi hat jata hai)**, slow network par imaandaar loading sandesh,
  error par Try again, 44px targets, English chrome.
- Chrome extension (tap par tab padhna) pehle jaisa.

### Stage B (design — abhi bana NAHI hai)
Server-side headless browser agent (Playwright): site kholna, click, form
bharna, screenshot, multi-step kaam. **Chahiye:** hamesha chalne wala server/
compute — free Vercel serverless par ye nahi chalta (architecture note
`BROWSER_AUTOMATION_ARCHITECTURE.md` me pehle se likha hai). **Cost:** chhota
VPS/cloud browser service, mahine ka kharcha SANNI ke faisle se. **Safety:**
sirf user ke apne account, uske OAuth + har consequential action par uski
haan (Decision Engine Tier 2), password/OTP kabhi Zaara ke paas nahi, live
feed user ko dikhe ki kya ho raha hai, kabhi chup-chaap nahi.

### Stage C (design — abhi bana NAHI hai)
Chrome extension live companion: user ki spasht permission se current tab
padhna aur screen par step-by-step guide karna. Desktop Chrome only (phone
Chrome me extension nahi chalta). Privacy line: sirf opt-in, hamesha dikhne
wala indicator, ek tap par band.

### Stage D (design — abhi bana NAHI hai)
Native app (Capacitor → Play Store, $25 one-time): gehri device powers,
asli notifications (website band hone par bhi), background kaam. Paise/traffic
ke baad ka kadam, SANNI ka faisla.

Stage B–D ka koi jhootha daava nahi — aaj Stage A hai, imaandaari se.

## Files changed
- `lib/browse.ts` — TLD allowlist, code-naam exclusion, explicit-open rule,
  multi-page (`extractOpenPageUrls`, `fetchPages`), search-to-open detection,
  structured extraction (keemat/headings/links), page context.
- `lib/connect-guides.ts` — whole-word tokens, analytical veto.
- `lib/gmail-intents.ts`, `lib/content.ts` — analytical/long veto.
- `lib/code.ts` — math library, missing-import repair, guessed-result guard.
- `lib/workers.ts` — Gemini swarm provider + fallback chain.
- `lib/super-brain-run.ts` — Coder repair/verified flag, Critic dono notes +
  guessed reject, Researcher page-reading, browsed page research memory.
- `app/api/chat/route.ts` — deadline budget, multi-page compare,
  search-to-open, structured page reply, fan-out ack.
- `app/api/workers/route.ts` — maxDuration 60.
- `components/ChatBox.tsx` — no double heavy request, localized notice,
  page → research memory.
- `app/browser/page.tsx` — history (true deletion), slow loading, retry, 44px.
- `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts` — paheli rule.

## Verification (local, is build me)
- Unit checks 36/36 + extra 4/4: cyber prompt swarm/simulation/calculation,
  math.exp correction no-link, explicit link/domain open, email never,
  compare 2 pages, search-to-open, Benford no guide/Gmail/analytics,
  explicit YouTube/Gmail guide, import math real output (e = 2.718282),
  missing-import repair real output (-1.516327), guessed range rejected,
  visible prices, YouTube no-transcript, paheli rule chaaron jagah,
  emotional/greeting never swarm.
- Local API (bina provider key): correction → model path (link nahi),
  Benford → model path (guide/Gmail/analytics nahi), bare domain → browse,
  compare → browse tulna, YouTube guide → guide, channel analytics → analytics,
  content pack → pack, Gmail read → Gmail.
- `tsc --noEmit` PASS (0 errors), build PASS, UI-English PASS,
  10x smoke 60/60 (6 routes × 10).

## SANNI ke test steps (push ke baad, hard refresh karke)
1. Wahi lamba cybersecurity prompt dobara bhejo → turant "Suno... gehri soch"
   ack + status card, phir jawab. Connection error nahi aana chahiye.
2. Correction bhejo: "import math bhool gayi, math.exp chalega nahi, theek
   karo" → link error nahi, seedha jawab; code chalega to real output.
3. Benford forensic prompt bhejo → YouTube guide nahi, asli analysis/swarm.
4. Chess paheli poochho → teesra khud ke saath; khana gas par jaari.
5. Protein folding code chalane ko kaho → ya real output, ya imaandaar
   "chal nahi paya" — guessed range kabhi nahi.
6. Do link bhejkar "dono compare karo" kaho → tulna padhe hue page se.
7. "GitaTalk website kholo" kaho (bina link) → dhoondhkar kholegi.
8. Browser page kholo → history dikhegi, delete karne par sach me gayab.

Push SANNI ki alag approval se hoga — ye build abhi sirf local hai.

## Push stamp (local-only, rides next push)
- Commit: `152b9d40d971a7f4a8889fe14440fbd9543b8b6b` (parent `61817703`), pushed 2026-12-12 after SANNI's approval ("Haan, fix push karo"); GitHub approval card approved, not bypassed.
- Files: 14 changed (`lib/browse.ts`, `lib/connect-guides.ts`, `lib/gmail-intents.ts`, `lib/content.ts`, `lib/code.ts`, `lib/workers.ts`, `lib/super-brain-run.ts`, `app/api/chat/route.ts`, `app/api/workers/route.ts`, `components/ChatBox.tsx`, `app/browser/page.tsx`, `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`), `CHAT_CONNECTION_FIX.md` (new), plus `RAKSHA_BUILD.md` SHA stamp riding along. `tsconfig.tsbuildinfo` excluded.
- Verified before push: remote HEAD `61817703` matched sync record (75 entries); exactly these files modified since; secret scan clean; all UTF-8 text, no binaries; tsc 0 errors, build PASS, UI-English PASS, 10x smoke 60/60 (slowest 0.183s).
- Verified after push: GitHub HEAD `152b9d40`; remote blob SHA 3/3 match local (`app/api/chat/route.ts` `2c0ef7fc`, `lib/code.ts` `9fdb15c8`, `lib/browse.ts` `0ad82a1e`).
- This stamp section is local-only and rides on the next push.
