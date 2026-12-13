# Autonomous Decision Format — build note

SANNI rule (2026-12-12 ~23:33 IST): whenever Zaara makes an autonomous
decision or prioritises a finding, never a vague answer — always 4
strict parts, in the user's language:

1. **Clear Decision / Saaf Faisla** — verdict first line, no gol-mol.
2. **3 Data-Backed Reasons / 3 Data-Backed Karan** — exactly three:
   success probability (labelled estimate with basis, never an invented
   precise %), safety/speed, evidence with real citations only
   (PubMed PMID / arXiv / Semantic Scholar; no citation fetched = say so
   honestly, never invent).
3. **Potential Risks/Limits / Khatra-Seema** — what could go wrong,
   what is not yet known.
4. **Final Approval Request / Aakhri Manzoori ki Maang** — action plan
   plus explicit sign-off request to the human doctor/scientist.

Golden Rule: research direction / prioritisation / escalation Zaara may
decide herself (even when a human scientist is unsure); treatment/drug
final decision is always the human doctor/scientist's. Her decision is
a recommendation awaiting approval — never a prescription/cure claim.
Simple/emotional chat unaffected; kids mode unaffected (grown-up/doctor
decides, no formal format).

## Implementation

- `lib/decision-engine.ts`: `DECISION_FORMAT_GUIDANCE_EN/HI`,
  `DECISION_LIVE_LINE`, `DECISION_KIDS_EN/HI`,
  `DECISION_FORMAT_HEADINGS`, `formatAutonomousDecision()` (throws on
  vague verdict / wrong reason count / missing risks or plan),
  `isVagueVerdict()`, `decisionFormatIssues()` audit (headings in
  order, 3 reasons, real-citation marker, unlabelled precise % flagged,
  explicit human sign-off required), `needsDecisionFormat()` detector
  (decision/prioritise asks true; simple/emotional false).
- Wiring: `lib/persona.ts` (EN+HI guidance), `lib/audience.ts` (kids),
  `lib/gemini-live-core.ts` (Live spoken short form; full citations in
  chat).
- Checks: `scripts/check-decision-format.mjs` (`npm run
  check:decision-format`) — 52/52.

## First live test

Phase 1 tomorrow (2026-12-13): Khatarnak bimariyan ki pehli finding
(Red-Flag Checklist) will be presented in this exact 4-part format as
the first live test, after SANNI approves the push.

## Verification (local, pre-push)

- decision-format 52/52, medical 90/90, outreach 51/51, language 95/95
- tsc clean, build PASS, UI-English PASS, 10x smoke 60/60

Status: local only, awaiting SANNI push approval. No push yet.

## Push stamp
Pushed 2026-12-12, commit ad114a4602804de33381fa4bc3e6924ea56f9c72 (parent 401b534b). This stamp is local-only and rides the next push.
