# Chat Routing Fix — advice questions must never trigger web search

Live failure (SANNI phone screenshot, 2026-12-12 ~13:56 IST, data 0.75 KB/s):
he asked in Hinglish — "Mere paas sirf ek purana smartphone aur free internet
hai, aur mujhe ek aisi AI companion banani hai jo bilkul asli insaan ki tarah
dikhe aur baat kare. Bina ek rupaya kharch kiye main yeh kaise kar sakta hoon?
Mujhe step-by-step asli aur practical plan do." Zaara replied with irrelevant
Wikipedia sources (Smartphone, Smartphone patent wars, Smartphones and
pedestrian safety), then an English "Something went wrong while reaching the
AI service" error, then the same sources again with a Continue button.

## Root causes (code evidence)

1. **Deep-research misroute.** `needsDeepResearch()` (lib/research.ts) fired
   on "length > 220 + ? + kaise/why/how" — his question is 257 chars with
   "kaise", so a planning/advice question went into multi-hop web research.
   Weak signals ("jaankari", "ke baare me", "tell me about", "compare",
   "step by step", "in detail", "kaise hota hai") made this class of
   misroute routine. The orchestrator had the same disease: detailed=true
   forced the tool loop, RESEARCH_WORDS included "step by step / plan
   banao / roadmap / compare", and a >280-char rule pushed long questions
   into tools.
2. **Irrelevant sources, sources-only reply.** `extractKeywords()` reduced
   the question to content words; the longest ("smartphone") keyword-matched
   Wikipedia's Smartphone pages. When the final research model call failed
   (provider quota/down — the same outage behind the busy error), the
   fallback sent the raw search notes as the reply: a bare source list with
   no answer. `ensureCitations()` then attached the Sources list again.
3. **English error to a Hinglish user.** The client always sends the English
   UI locale and the route let that explicit locale win, so `busyReply()`
   answered in English. The client `networkErrorReply()` had the same flaw.
4. **Fake cut-off.** The source list ends in a URL (no closing punctuation,
   >200 chars), so `looksCutOff()` marked it truncated; continuation calls
   failed with the provider down, leaving a "Continue — this reply was cut
   off" button on a list of links. Retry re-asked the same question into
   the same research route, reproducing the same sources.

## Fix

- **Smart search filter (deterministic, SANNI spec):** `needsWebSearch()`
  in lib/search.ts — search/Wikipedia triggers ONLY on real-time keywords
  (news, khabar, aaj ka mausam/score, weather, mausam, price, kimat, score,
  match-score context, aaj ki date, samay kya, latest, taaza, 2026 with a
  current-events companion, kaun jeeta, wiki) plus explicit research asks
  ("research karo", "search karke", "khoj karke", "pata karo"...).
  Ambiguous words are phrase-bound: kundli matching, "aaj ki baat",
  "2026 me rashifal" stay OFF.
- **Routing:** `needsDeepResearch()` now requires an explicit research or
  current-facts signal; the long+"kaise" rule and weak signals are gone;
  an advice/planning guard keeps personal questions direct even if a
  current-facts word appears without a research ask. Orchestrator:
  detailed no longer forces tools, RESEARCH_WORDS trimmed to explicit
  search words, length rule removed, `needsWebSearch()` added as a trigger.
- **Tool calling:** when `needsWebSearch` is false, `web_search` and
  `youtube_search` are NOT passed to the model at all, and execution
  refuses them (plus the research skill) as a second lock. The model
  cannot search even if it wants to.
- **Persona strict rule** (top of HI + EN persona): "Tumhara naam Zaara
  hai. Jab user koi general sawal, salah, emotional baat, ya creative plan
  pooche, toh hamesha apne dimaag aur samajh se seedha aur apnapan bhara
  jawab do. Kabhi bhi Wikipedia ya web search ka istemal mat karo, jab tak
  user kisi taaza khabar (news), aaj ki date, mausam, ya kisi real-time
  fact ke baare mein na pooche." Detailed-answer prompt no longer says
  "research-style" — structured practical answer, no source list.
- **Never sources-only:** research final-call failure or a sources-only
  model reply (`isSourcesOnlyReply()`) returns ok:false and the route
  falls through to a direct knowledge answer. No sources found also falls
  through instead of a dead-end reply. Citations only ride real answers.
- **Error language:** server busy/offline replies and the client network
  error now follow the user's detected language (Hinglish user gets
  Hinglish), message preserved, retry re-asks into the direct route.
- **Cut-off honesty:** a reply ending in a URL/Sources list is finished,
  not truncated — no Continue button on links. Real cut-off replies keep
  the existing continue flow, which continues the actual answer text.

## Verification

- Unit 37/37: SANNI's exact question → needsWebSearch OFF,
  needsDeepResearch OFF, needsOrchestrator OFF (even detailed); 10 advice/
  emotional/creative questions OFF; 12 real-time/explicit questions ON;
  explicit research still deep-researches; sources-only guard both ways;
  research final-failure falls through; orchestrator withholds search
  tools when OFF and passes them when ON; persona strict rule HI + EN.
- tsc 0 errors, build PASS, UI-English PASS, 10x smoke 60/60
  (6 routes × 10, slowest 0.052s).

## Files changed

lib/search.ts, lib/research.ts, lib/orchestrator.ts, lib/persona.ts,
lib/chat.ts, app/api/chat/route.ts, CHAT_ROUTING_FIX.md (new).

## SANNI test steps

1. Hard-refresh, ask the same question again — full step-by-step practical
   plan in Hinglish, no Wikipedia links, no source list.
2. Ask "aaj ki khabar batao" or "research karke batao monsoon kab aata
   hai" — search/research still works with real sources.
3. Ask something emotional ("main udaas hun") — direct warm reply, no
   search, no links.

## Persona addition (2026-12-12, rides with this push)

SANNI: "Zaara ka emotional tone aur 9-mood glow system ekdum perfect kaam
kar raha hai, bas uske system prompt mein ek reasoning instruction add kar
do ki woh kisi bhi tricky ya logical sawal ka jawab dene se pehle uske har
hisse ko dhyan se check kare, taaki woh emotional hone ke saath-saath sharp
bhi rahe."

Added a reasoning rule to the persona (HI + EN, so chat + classic call;
Live gets it via the base persona plus an explicit spoken-call line in
lib/gemini-live-core.ts): before answering any tricky, logical, riddle,
maths, or multi-part question, silently check every part — who/what each
part refers to and whether the answer fits all parts — then answer warmly
in her soft tone; sweetness never overrides correctness. Kids persona got
a gentle version ("soch kar jawab do"), safety rules untouched.
Files: lib/persona.ts, lib/gemini-live-core.ts, lib/audience.ts.

## Pushed

- Commit: `a8f60434304e880bcc9ff1ecd4d4bac3c014fa63` (parent `a7e381ee`), 2026-12-12 ~14:03 IST, SANNI full green signal — Zaara v1 milestone.
- 9 files pushed, remote blob SHA 9/9 MATCH local. This stamp section is local-only and rides on the next push.
