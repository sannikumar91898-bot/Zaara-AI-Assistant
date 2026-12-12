# Self-Research & Knowledge Update — Build Note

Date: 2026-12-12 (evening IST)
SANNI's words: "Har cheez khojo aur Zaara ko itna power do ye sab khud kar le, karke rakhe, update ho sake."
Status: built locally, NOT pushed. Awaiting SANNI's approval.
Base HEAD: `3e5f5098` (medical disclaimer wording fix).

## What was built

### 1. Research Topics registry (`lib/self-research.ts`, new)
- Topics she keeps watching, stored on this device
  (`zaara.research-topics.v1`), truly deletable — empty store
  loses the key itself; clear-all and deletion scrub wired in
  `lib/deletion.ts`.
- Seeded once with today's three topics: **Khatarnak bimariyan**
  (medical), **Aushadhiya paudhe** (heritage), **Samundar ki
  anjaan species** (science). Seed-once flag: a deleted seed
  never comes back.
- Add via chat or Workers page; same name dedupes; max 12 topics.
  Hinglish names map to English API queries + domain
  ("antariksh" → space/science, "aushadhiya paudhe" → heritage).

### 2. Auto-update worker
- New worker type `self-research` (`lib/workers.ts`,
  `app/api/workers/route.ts`): newest real papers per topic —
  PubMed (newest-first `sort=pub_date`, added to `lib/medical.ts`,
  default relevance unchanged) for medical/heritage, arXiv +
  Semantic Scholar for science and the rest.
- Dedupe against every paper already seen (normalised titles
  stored per topic, capped); summary in the user's language with
  real citations only; genuinely new findings save to research
  memory. All sources failing = honest "jaanch nahi ho payi",
  nothing marked checked, nothing invented.
- Daily gate: a topic is due when it has not been successfully
  checked today (device-local date).

### 3. Knowledge vault (Workers page)
- New section: topics with domain, last updated, findings count,
  last summary; **Add topic**, **Update now**, **Delete topic**
  (two-tap confirm, red) — all 44px targets, English chrome.
- Honest background note shown plainly (free plan: no work or
  notification while the app is closed).

### 4. Chat commands (typed chat, like autonomous/remember)
- "antariksh par research karo aur yaad rakho" → topic saved +
  first update runs at once, summary follows as her message.
- "meri research update karo" → every topic checked now.
- "kya naya mila?" → answered from saved findings only.
- "mere research topics batao" → list with last-checked dates.
- Explicit shapes only: emotional/simple talk and bare research
  questions never spawn topic work (unit-checked both ways).

### 5. Decision tiers + kids + digest
- Researching/saving = Tier 1 (`background-research`): automatic
  daily due-check on app open only when Autonomous mode is ON
  (max 3 topics per open, decision-logged); OFF = updates only
  when asked. Sharing/posting findings = Tier 2, explicit yes.
- Kids mode: no topic/finding saving anywhere (chat, due-check,
  Workers page, digest).
- Morning Digest shows fresh research update lines (last 48h,
  from saved summaries only) via `DigestInput.researchUpdates`.
- Persona guidance HI+EN, kids guidance, Gemini Live line.

## Honest limits
- No true 24/7: updates run while Zaara is open, on app-open
  due check (Autonomous ON), on chat command, or Workers
  "Update now". Server cron cannot see device topics/dedupe
  state, so topics are deliberately not mirrored to cron.
- arXiv/Semantic Scholar reachability depends on the network;
  failures are named in the summary, never papered over.

## Verification
- `scripts/check-self-research.mjs` **57/57** (seed-once, add/
  dedupe, due gate, update dedupe + citation honesty with mocked
  APIs, all-sources-fail honesty, routing both ways, tiers,
  digest lines, true deletion, wiring).
- Existing checks: medical 78/78, co-pilot 50/50 (script
  transpile list fixed — it had broken when learned-skills gained
  the exoplanet import), ancient 57/57, exoplanet 20/20,
  UI-English PASS.
- `tsc --noEmit` PASS, `next build` PASS.
- 10x smoke: 6 routes × 10 = **60/60** HTTP 200.
- Live local worker test: medical topic → PubMed answered with
  6 genuinely new papers + real PMID citations; science topic →
  arXiv/Semantic Scholar unreachable from this sandbox network,
  honest failure summary, nothing marked checked.

## Files changed
- New: `lib/self-research.ts`, `scripts/check-self-research.mjs`,
  `SELF_RESEARCH_BUILD.md`
- Changed: `lib/workers.ts`, `app/api/workers/route.ts`,
  `lib/medical.ts` (PubMed sort option), `lib/deletion.ts`,
  `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`,
  `lib/ultron.ts`, `lib/chat.ts`, `app/api/chat/route.ts`,
  `components/ChatBox.tsx`, `app/workers/page.tsx`,
  `scripts/check-copilot.mjs` (transpile list fix), `package.json`

## SANNI test steps (after push + hard refresh)
1. Workers page kholo — Knowledge vault me 3 topics dikhne
   chahiye: Khatarnak bimariyan, Aushadhiya paudhe, Samundar ki
   anjaan species.
2. Kisi topic par **Update now** dabao — nayi research citation
   ke saath save honi chahiye, ya imaandaar "kuch naya nahi".
3. Chat me kaho: **"antariksh par research karo aur yaad rakho"**
   — topic save + pehli update ka summary aana chahiye.
4. Chat me poochho: **"kya naya mila?"** — save ki hui khoj
   batani chahiye.
5. **"meri research update karo"** — saare topics jaanch kar
   summary aana chahiye.
6. Autonomous mode ON karke app band karke phir kholo — due
   topics khud update hokar subah wala summary aana chahiye.
7. "good morning" kaho — Morning Digest me research update
   line dikhni chahiye (jab taaza update ho).
8. Ek topic delete karo — dobara kabhi wapas nahi aana chahiye.

## Pushed

Commit `da05521827cd6039d0fb3bd3e95f9698ac0cbaf5` on main (2026-12-12). This stamp section is local-only and rides the next push.
