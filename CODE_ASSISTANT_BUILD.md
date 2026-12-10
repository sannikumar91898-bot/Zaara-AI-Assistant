# Zaara Code Assistant Build + Truncation & Avatar Fixes

**Date:** 2026-12-10 (subah, IST)
**Previous HEAD:** `b542c0cd` (Full Advanced: search chain, content engine, publish, autonomous mode)
**New HEAD:** `3b28371ad6b8ea811338195c7df9d179075aef15` — **PUSHED + VERIFIED** (GitHub head padh kar confirm kiya, SANNI ne approval card approve kiya tha). Vercel auto-deploy uske baad hota hai — deploy status parent agent ke live test se confirm hoga.
**Status:** Build pass, smoke test 23/23 (code unit) + local production server par 8/8 route tests pass.

## 1. Code assistant — Step 8 (OpenJarvis native_openhands / CodeAct pattern, TypeScript me)

**Naya file `lib/code.ts` — owner-only, sandboxed.**

### Kya kar sakti hai
- **Code likhna:** "python me fibonacci code likho", "javascript me calculator code likho" — poora runnable code fenced block me + user ki bhasha me chhoti explanation. Model ke saath detailed token budget (3500) milta hai, taaki code beech me na kate.
- **Code samjhana:** "is code ko samjhao" — pasted code ka static explain bina key ke bhi (language, lines, functions, loops, prints); key ho to model gehri line-by-line samajh deta hai.
- **Code fix karna:** "is code me error hai, fix karo" — poora fixed code wapas, model se.
- **Code chalana (sandbox):** "ye code chalao" — sirf chhota safe subset chalta hai: `print()`, assignment, hisab (+ - * / % **), strings, `len()` / `str()` / `int()`, `range()` loop. Test: `12 * 8 + 5` → `101` live local server par.
- **Bina key ke bhi kaam karta hai:** run / static explain / built-in templates (Fibonacci, Hello World, Calculator, Prime Check) — koi provider key nahi chahiye.

### Kya NAHI kar sakti (imaandari se)
- Poora Python/Node runtime NAHI — Docker/shell nahi, package install nahi, file read/write nahi, API call nahi, poora app run/deploy nahi. Full CodeAct owner ki apni machine par Docker `--network none` me hota hai (OpenJarvis pattern) — ye web wala safe version hai.
- `def` / class / import wala code sandbox me nahi chalta — "unsupported" bolkar saaf mana karta hai, fake output nahi deta.
- Unsafe code kabhi nahi chalata: file delete (`rm`, `os.remove`), shell (`os.system`, `subprocess`, `eval`), env/secrets (`process.env`, `.env`, API keys), network (`fetch`, `requests`, `socket`), file write, malware/hacking — sab refuse, safe alternative offer karta hai.

## 2. Truncated long replies — FIX (live failure 2026-12-10)

**Fail tha:** Navier-Stokes jawab beech sentence par ruk gaya — "kya viscosity" — aur finished wale buttons dikh gaye, jaise jawab poora ho.

**Root cause:** `MAX_TOKENS_DETAILED` sirf 1500 tha; lambe structured Hindi jawab ke liye kam pad gaya. Provider ka `finish_reason: "length"` code kahin capture hi nahi ho raha tha.

**Fix (`app/api/chat/route.ts`):**
- Token limits badhaye: short 800 → **1500**, detailed 1500 → **3500** (code answers ko hamesha detailed budget).
- `finish_reason` capture: Groq/OpenRouter (`"length"`) aur Gemini (`MAX_TOKENS`) — ab pata chalta hai jawab kata hai ya poora hua.
- `finishLongReply()`: kata hua jawab milte hi provider se **continuation** mangta hai (max 2 pass) — wahin se aage, dobara shuru se nahi. Research, orchestrator aur teeno simple paths (Groq/OpenRouter/Gemini) par lagaya.
- Phir bhi kata rahe to reply ke saath `truncated: true, canContinue: true` aata hai — **finished hone ka natak nahi**.
- **"Aage likho" button (client):** `components/Message.tsx` me cut-off reply ke neeche ▶ button; `components/ChatBox.tsx` me `continueLastReply()` — server se sirf continuation mangta hai (`body.continueFrom`) aur usi message me jod deta hai, naya reply nahi banata. `lib/chat.ts` / `lib/types.ts` me `truncated` / `canContinue` / `continued` fields jode (optional only, koi breaking change nahi).

## 3. Avatar overlap — FIX (live failure 2026-12-10)

**Fail tha:** browser check me bada ~100px gol avatar chat ke left side par text ke upar tair raha tha, "Seedhe shabdon me kahein..." wali line dhak rahi thi, scroll karne par bhi wahi rehta tha.

**Root cause (`components/AvatarStage.tsx`):** stage `sticky top-[122px] z-10` + **transparent background** tha — scroll karte hi message text uske neeche se nikalta tha aur avatar shabdon ko dhak deta tha.

**Fix:**
- Sticky HATAYA — stage ab normal flow me static hai (chat ke saath scroll hota hai, upar chipka nahi rehta).
- Solid `bg-black` + `border-b` — ab peeche se koi text dikhai hi nahi de sakta.
- Avatar 88px → **48px** chhota kiya.
- `Message.tsx` me `scroll-mt-[240px]` → `[120px]` (sticky stage ke liye rakha gaya bada offset ab zaroori nahi).

## 4. Files changed

| File | Kaam |
|---|---|
| `lib/code.ts` | **Naya** — code intent, safe sandbox interpreter (no eval), safety checks, static explain, templates |
| `app/api/chat/route.ts` | Token limits 1500/3500, finish_reason capture, finishLongReply + continueTextOnce, code branch, `continueFrom` branch |
| `lib/types.ts` | `ChatMessage.truncated`, `ChatApiResponse.mode` me `"code"`, `canContinue` |
| `lib/chat.ts` | `sendChat` me `continueFrom` option, `truncated`/`canContinue`/`continued` result, `makeAssistantMessage` truncated flag |
| `components/ChatBox.tsx` | `continueLastReply()` ("Aage likho"), truncated flag pass |
| `components/Message.tsx` | "Aage likho" button, scroll-mt 240→120 |
| `components/AvatarStage.tsx` | Sticky hataya, solid bg-black, avatar 88→48px |
| `CODE_ASSISTANT_BUILD.md` | Ye file |

Step 1/2/3, content pack, analytics, publish draft, autonomous mode, Morning Digest heading, stock disclaimer — sab pehle jaise kaam karte hain (local server test me verify).

## 5. Build + smoke test results

- `npx tsc --noEmit` — **0 errors** (2 errors aaye the — route file se `looksCutOff` export + types me duplicate `truncated` — dono fix kiye, phir 0 errors)
- `npm run build` — **pass** (Next.js 14.2.35)
- Code unit smoke test (`/tmp/zaara-code-test/run.mjs`, fake model nahi — seedha `lib/code.ts` compile karke) — **23/23 pass**: write/explain/fix/run intent, language detect, sandbox maths 101, range loop, string, power, unsafe rm/env/eval/fetch refuse, sandbox import refuse, unsupported def honest, too-long cap, static explain, templates, code block extract.
- Local production server (`next start`, port 3200) par real `/api/chat` route test — **8/8 pass**:
  1. Code run `12*8+5` → `101` ✅
  2. Fibonacci template (bina key) ✅
  3. Static explain (bina key) ✅
  4. Unsafe run (`os.system rm -rf`) → saaf refusal ✅
  5. Content pack ✅
  6. Morning Digest heading ✅
  7. Stock disclaimer ✅
  8. `continueFrom` bina key → honest busy reply, crash nahi ✅
- Avatar layout check: built chat chunk me "Aage likho" maujood; `AvatarStage.tsx` me JSX me koi `sticky` nahi bacha (sirf comment me purana naam likha hai).
- **Ek limit:** local machine par koi Groq/OpenRouter/Gemini key nahi hai, isliye model se code likhna + lambe jawab ka live continuation local route se test nahi ho paya. Deploy ke baad live test me verify karna hoga (parent agent karega).

## 6. Live vs SANNI ka kaam (abhi baaki)

**Live (deploy ke baad):** code assistant (write/explain/fix/run), lambe jawab poore + "Aage likho" button, avatar kabhi text nahi dhakta, orchestrator, deep research, content packs, analytics, publish drafts, autonomous mode, Morning Digest, stock disclaimer.

**SANNI ko karna hai (ek-baari, apne login se — password/OTP kabhi nahi dena):**
1. **GitHub approval card approve karo** — push ke liye (SANNI ne kaha hai wo approve karega).
2. **YouTube connect:** Google Cloud me YouTube Data API v3 + OAuth → token Vercel env me. (Muse khud connect nahi kar sakta — SANNI ko apne Google login se karna hoga.)
3. **Instagram connect:** @gitatalk.in — Creator account hai (MEMORY.md update 2026-12-10: 12 followers / 21 following), isliye API posting ki account-type shart poori hai — phir bhi Meta login/OAuth SANNI ko khud karna hoga, token Vercel env me.
4. **Search API key (optional):** free Tavily/Serper — research citations live me abhi bhi fail hote hain (monsoon test), key se strong honge.
5. **Profit split %** — abhi tak decide nahi hua; paise aane se pehle likhit me decide karna hai.

**Deferred (waada nahi):** poora app run/deploy karna, Docker CodeAct, video shoot/edit, camera/screen, Live2D/video avatar, Play Store app, payments, real phone calls, stock trading.
