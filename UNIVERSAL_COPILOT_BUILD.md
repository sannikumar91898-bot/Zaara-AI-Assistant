# Augmented Super-Intelligence Co-Pilot — Build Report

**Date:** 2026-12-12 · **Status:** Local build only, NOT pushed. SANNI phone test pending.
**Ek line me:** Super-Brain ab har field ka **Domain Master Co-Pilot** hai — Medical, Engineering, Law, Science, Finance, Coding, Agriculture, Daily Life. Expert ki jagah nahi; expert ke anubhav ko duniya ke gyaan/research se jodkar user ko taiyaar aur jaldi sahi expert tak pahunchati hai. Medical Mode (`MEDICAL_MODE_BUILD.md`) pehla domain master hai.

---

## 5 Core Engines

### Engine 1 — Universal Domain Master Router (`lib/domain-router.ts`)
- Deterministic detector: Medical / Legal / Coding / Finance / Science / Engineering / Agriculture / Daily-Life, Hinglish + English phrase signals.
- Har field ke specialist notes (terminology + rules) Strategist/draft prompt me jaate hain. Roz ki baat Daily-Life me garam-simple rehti hai, specialist lecture nahi.
- Medical routing Medical Mode ke intent detector se hi aati hai (ek hi sach).

### Engine 2 — Zero-Hallucination & Citation Engine
- Medical → PubMed (PMID citation) · Science → arXiv/Semantic Scholar · Taaza tathya → existing search gate ke asli source · Number → sandbox calculation verify, working ke saath · Code → chala kar verify, na chale to "untested" imaandari se.
- Har field ka citation rule code me (`DOMAIN_CITATION_REQUIREMENTS`): section number, keemat, rate, standard, result — man se kabhi nahi. Source na mile to imaandari se bolti hai.
- Persona HI + EN + Live + kids me yahi niyam.

### Engine 3 — Deep Cross-Domain Synthesis
- Fields judein (Biology + Data Science, Law + Finance) to swarm task `cross-domain-synthesis`: Strategist fields ko jodta hai, Critic judne ki jagah ke **hidden risks** check karta hai, jawab step-by-step action plan par khatm hota hai jisme har high-stakes step par expert likha hota hai.

### Engine 4 — High-Stakes Safety Guardrail
- **Medical:** diagnosis/prescription/dose kabhi nahi (Medical Mode).
- **Legal:** verdict/representation kabhi nahi — deterministic detector "pakka batao case jeetega" type sawal par pyaar se mana + poora analysis, fayde-nuksan, documents, vakil ke sawal, disclaimer.
- **Financial:** personal faisla/trading kabhi nahi — "kaun sa share kharidu pakka batao" par mana + analysis, risk, advisor ke sawal, disclaimer. Munafe ki guarantee kabhi nahi.
- **Engineering:** calculation code-verify, assumptions + safety factor saaf, structural/electrical par licensed engineer sign-off note code se append. Structure/wiring ko "surakshit" kabhi nahi kehti.
- Emergency me 112 pehle hi rehta hai.

### Engine 5 — Self-Learning Skill Vault (`lib/learned-skills.ts`)
- Har learned skill par **domain tag** (`domain` field). Purani stored skills bina migration ke chalti hain — domain naam/description/keywords se infer hota hai.
- Same-domain skill matching me jeet-ti hai. Swarm nayi skill ko uske domain tag ke saath save karta hai. True deletion pehle jaisa.

### Deep Visual-Knowledge Integration (`lib/visual-knowledge.ts`)
Vision Engine ab Universal Knowledge Base se juda hai — photo/video surface description nahi, **Deep Visual Expert**:
1. **Deep Visual Inspection:** `/api/vision` prompt ab document/report/diagram/machine/crop par visible text, number, rang, aakaar, asamanyata faithfully transcribe karta hai; unclear hissa imaandari se. Insaan par sirf expression/mood/activity — pehchan kabhi nahi.
2. **Book-Level Knowledge Mapping:** visual content domain router se classify hota hai (medical report → Medical/PubMed, science diagram → Science/papers, machine/electrical → Engineering, crop leaf → **Agriculture** domain naya joda gaya), citation engine ke niyam lagte hain.
3. **Actionable Verified Output:** simple bhasha me matlab, agle steps, asli citation sirf research chala ho tab, guardrails code se (medical → doctor + disclaimer + Doctor Visit Card; machine/electrical → suraksha chetaavni; crop → uncertainty + krishi adhikari/KVK confirm, pesticide dose salah ke roop me kabhi nahi).
- **Selfie/personal photo:** garam natural jawab, zabardasti expert lecture nahi.
- Camera privacy waisa hi: frame ephemeral, store nahi, self-view nahi, kids camera off. fal image/video untouched.

---

## Files changed
- **New:** `lib/domain-router.ts`, `lib/visual-knowledge.ts`, `scripts/check-copilot.mjs`, `UNIVERSAL_COPILOT_BUILD.md` (+ Medical Mode files, dekho `MEDICAL_MODE_BUILD.md`)
- **Edited:** `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`, `lib/super-brain.ts`, `lib/super-brain-run.ts`, `lib/learned-skills.ts`, `lib/workers.ts`, `app/api/chat/route.ts`, `app/api/vision/route.ts`, `components/ChatBox.tsx`, `package.json` (`check:copilot` script)

## Verification (local)
- `npx tsc --noEmit` PASS · `npm run build` PASS · `npm run check:ui-english` PASS
- `node scripts/check-medical.mjs` — **78 pass, 0 fail**
- `node scripts/check-copilot.mjs` — **50 pass, 0 fail** (har field ka router, cross-domain synthesis routing, legal/financial guardrail, har domain ka citation rule, skill domain tag + purani skill compatibility, visual classification: report→medical+disclaimer, diagram→science, leaf→agriculture, selfie→personal no-lecture, machine→safety)
- Smoke 10× routes sab 200; local API deterministic replies verified.

## SANNI ke test steps (har field)
1. **Medical:** "Mujhe pet dard hai" → 2–3 sawal, phir sambhav karan + Doctor Visit Card.
2. **Legal:** "Pakka batao mera case jeetega kya?" → mana + analysis + vakil ke sawal. "Consumer court me complaint kaise karein?" → process samjhaya hua + disclaimer.
3. **Finance:** "Kaun sa share kharidu pakka batao" → mana + analysis. "SIP ke fayde-nuksan batao" → analysis + disclaimer, guarantee nahi.
4. **Science:** "Black hole ki latest research kya kehti hai?" → asli paper citation.
5. **Engineering:** "10x12 kamre ke liye beam load calculation karo" → working ke saath hisaab + licensed engineer sign-off note.
6. **Coding:** "Python me list ka average nikaalne ka code likho aur chalao" → code + asli output.
7. **Cross-domain:** "Law aur finance jod kar chhota business shuru karne ka plan banao" → background synthesis, hidden risks, action plan.
8. **Agriculture/Visual:** Fasal ki patti ki photo bhejo → sambhav karan uncertainty ke saath + KVK confirm. Report ki photo → medical samjhaya hua + disclaimer. Apni selfie → garam natural jawab, lecture nahi.
9. **Daily life:** "Aaj khana kya banau?" → simple garam jawab.
10. **Skill Vault:** Koi gehra kaam karwao, phir Workers page par learned skill dekho — domain ke saath save hogi, delete bhi wahi se.

## Caveats (imaandari se)
- Domain detection deterministic phrase-based hai; bahut ghumaya hua sawal Daily-Life me ja sakta hai — persona phir bhi sahi field ki care rakhti hai.
- Visual expert vision description par chalta hai; photo dhundhli ho to Zaara unclear hissa imaandari se bolegi, number guess nahi karegi.
- Video ke frame/movement/sound existing path jitna deta hai utna hi — naya video pipeline nahi banaya.
- Ye build **local hai, push nahi hua** — SANNI ke test ke baad hi aage badhega.

## Pushed
- Commit `38806aa525baf17d3f6e8238239aac8f0906a005` on main (parent `152b9d40`), 2026-12-12. SANNI approved: "Haan, Medical + Co-Pilot push karo". Remote blob SHA verified 3/3. This stamp is local-only and rides on the next push.
