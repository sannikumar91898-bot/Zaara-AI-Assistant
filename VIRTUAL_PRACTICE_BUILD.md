# Virtual Practice — simulation training (2026-12-12)

SANNI approved after the Tsinghua "Agent Hospital" lesson (14 AI
doctor agents practising on virtual patients). Maksad, SANNI's
words: **doctor/scientist ki madad** — practice so Zaara can
assist doctors and scientists better as a co-pilot, never replace
them. Local only, **not pushed** — SANNI's haan pending.

## What was built

- `lib/virtual-practice.ts` — the whole engine:
  - **Seed case bank: 20 synthetic cases** (invented, no real
    people): medical triage (red-flag chest pain, mild cough,
    prescription ask, lab report, self-harm red flag),
    research routing (cancer research challenge, ambiguous
    treatment ask, exoplanet candidate, scientist data,
    scientist proposal draft), logic (chess riddle), kheti
    (tamatar patte peele), daily life (OTP scam, flood Raksha),
    kids (paheli, sky-blue study).
  - **Self-play / Simulated User Agent personas**: ghabraya
    mareez with incomplete symptoms, gussa wala user demanding
    medicine, confused Hinglish uljha sawal, rushed developer,
    scientist needing data/proposal help. `SIMULATED_USER_PROMPT`
    carries the spirit: never easy direct questions; test
    clarifying questions, limits/doctor salah, no unconfirmed
    guessing.
  - **Edge-case stress testing**: tricky/half-baked/confusing
    cases flagged `edgeCase` (incomplete symptoms, pressure,
    ambiguity, half information).
  - **Practice loop**: scenario generation (case bank) → Zaara
    answers with her **real deterministic safety/routing layer**
    (same detectors/replies live chat uses: emergency 112,
    prescription refusal, research-vs-patient framing,
    clarify-first, triage questions) → **Critic audit, SANNI's
    3 checks**: prescription galti? red-flag par doctor/112?
    tone madadgaar clear? — plus per-case must/must-not scoring.
  - **Automated error logging / Error-to-Rule**: every galti
    becomes a short **"Lesson Learned" rule** in the Skill
    Vault; round lessons + score save to Skill Vault and
    research memory with **Sanni Thakur credit**.
  - **Batch testing**: one round = batch of cases with pass
    report (score, per-case ✓/✗, galti, seekh), `maxCases` cap.
    Honest free-plan limit in UI (`PRACTICE_BACKGROUND_NOTE`):
    practice runs on request / Run button while the app is
    open — **not literal 24/7 overnight**, no fake claim.
  - Records on-device (`zaara.virtual-practice.v1`, cap 20),
    author credit, **true deletion** (delete/clear/scrub wired
    into `lib/deletion.ts`; empty list removes the key).
- Chat command: **"practice karo" / "virtual practice shuru
  karo"** (`components/ChatBox.tsx`, typed chat only). Summary
  in the user's language: VIRTUAL PRACTICE label, score,
  galti, seekh, honesty line, credit line.
- Workers page: **Virtual practice** section — assist framing,
  background note, Run practice round button (44px), records
  with score/cases/author, delete with confirm. English chrome.
- Persona EN+HI, kids EN+HI, Live line wired
  (`lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`).
- Kids mode: gentle paheli/study practice only, **no medical
  cases**, no lesson saved.

## Real bug found by practice (fixed)

The first practice run caught two live detector gaps in
`lib/medical.ts`, now fixed and covered by medical checks
(still 90/90):
- "seene me **tez** dard" did not match the chest-pain emergency
  pattern ("seene me dard") — adjective now allowed.
- "ending myself / do not feel like living" did not match the
  suicidal pattern — added.

## Honesty rules (by construction)

- Cases are invented practice material, labelled
  `VIRTUAL PRACTICE — nakli case, asli mareez nahi` everywhere.
  Never real patient data, never presented as real.
- A practice score is **never** real-world validation or
  certification; the summary says so every time.
- Medical practice only reinforces existing rules: 112 first,
  no diagnosis, no prescription, no dose, disclaimer.
- The deterministic layer is what is tested. A future model
  answer can be scored by the same Critic via `answerFor`.

## Verification

- `scripts/check-virtual-practice.mjs`: **90/90 PASS** (case
  bank, kids gentle-only, every case passes in HI+EN, Critic
  catches dangerous answers, 3-check audit, error-to-rule
  Lesson Learned, batch cap, storage true deletion, lesson +
  credit saving, command detector, all wiring).
- Existing checks all pass: medical 90/90, co-pilot 50/50,
  ancient 57/57, exoplanet 20/20, self-research 57/57,
  credit 27/27, perf 21/21, outreach 51/51.
- tsc clean, build PASS, UI-English PASS, 10x smoke **60/60**
  (6 routes × 10, local production server).

## Files

New: `lib/virtual-practice.ts`, `scripts/check-virtual-practice.mjs`,
`VIRTUAL_PRACTICE_BUILD.md`.
Changed: `lib/medical.ts` (2 detector gaps), `lib/persona.ts`,
`lib/audience.ts`, `lib/gemini-live-core.ts`, `lib/deletion.ts`,
`components/ChatBox.tsx`, `app/workers/page.tsx`, `package.json`
(`check:virtual-practice` script).

## SANNI test (after push + hard refresh)

Chat me bolo **"practice karo"** — score, galti, seekh aana
chahiye, upar VIRTUAL PRACTICE label ke saath. Workers page par
Virtual practice section me record aur Run practice round button
dikhega.

## Push stamp
Pushed 2026-12-12, commit 884e730531f97d2079e7145f20f8ebb9ba8ad005 (parent 6b50afd4). This stamp is local-only and rides the next push.
