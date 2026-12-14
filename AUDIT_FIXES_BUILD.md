# Audit fixes — build note (2026-12-14, local only, NOT pushed)

From SANNI's pasted "Zaara AI — Evaluation & System Audit Report"
(14 Dec 2026, 23.6/25). Both recommendations verified in code and
built; neither is live until SANNI approves the push (same push
can carry the already-built Roast Battle + Soft/Tez).

## 1. Research vs Clinical Intent Classifier (Doctor Visit Card bug)

Root cause confirmed: `detectMedicalIntent` classified a message
mentioning खांसी/khaansi as symptom, and the route appended the
Doctor Visit Card for every symptom/disease reply — so feedback
ABOUT the guardrail re-triggered the card. Research framing only
knew ilaaj-khoj style phrases, not technical/meta or
build-a-detection-model talk, and not Devanagari research words.

Fix (`lib/medical.ts`, gate wired in `app/api/chat/route.ts`):
- `TECH_META_RE`: talking about the card/guardrail/intent
  classifier/keyword/regex/backend/audit = ordinary technical
  discussion, not medical — no card, no disclaimer, no triage.
- `BUILD_RESEARCH_RE`: bio-acoustics, MFCC, log-mel, spectrogram,
  STFT, ZCR, "khaansi ki awaaz se pehchanne wala AI banana",
  Devanagari शोध/रिसर्च/मॉडल बनाना = medical-research.
- New exported `isPatientQuery(text)`: true only for a real
  patient symptom/disease/early-warning query. Both card paths
  (streaming + polish) now require it.
- Present-person symptom still wins over meta ("mujhe khaansi hai
  aur card bhi aata hai" = patient). Emergency 112 unchanged.
- Bonus bug found by the new test: roman "khaansi" (double-a)
  was not in the symptom regex at all — now `kha+nsi` everywhere
  in medical detectors.

## 2. Rolling Summary Buffer (memory)

Actual window is 12 messages (6 turns, `maxMessagesSent`), close
to the report's 4–5-turn estimate. Older facts vanished.

Fix (`lib/rolling-summary.ts`, wired in chat route):
- Deterministic, extractive — no extra model call, no token-cost
  blowup, no invented fact, nothing stored on a server.
- From messages outside the window it keeps the user's own words
  carrying identifiers (error codes, IDs, versions) or stated
  facts (yaad rakho, mera naam…), plus first/last older topics;
  capped at 700 chars, injected into this request's system prompt.
- Kids mode excluded (same rule as persona memory). Deleting the
  chat deletes its messages, so the summary dies with them —
  true deletion untouched.

## Tests (local)

- `node scripts/check-audit-fixes.mjs` — **25/25 PASS** (exact
  guardrail-feedback sentence, cough-AI research, real patient,
  emergency, route wiring, ERR-4821 surviving the window).
- `node scripts/check-medical.mjs` — 90/90 PASS (no regression).
- `node scripts/check-ai-conversation.mjs` — 113/113 PASS
  (Roast Battle build still intact).
- UI-English guard PASS, `npx tsc --noEmit` clean,
  `npx next build` passed (exit 0).

Re-test round (same morning, still local): tester re-ran on the
LIVE site — fix was not pushed yet, so the card correctly still
appeared there. Their clue (Symptoms = old message, Timeline =
current) exposed two more real weaknesses, now fixed locally:
Devanagari "आवाज़ से बीमारी पहचाननी हो" was still classified
patient, and the card's Symptoms source scanned any
symptom/disease history. Now `shouldShowDoctorVisitCard` decides
on the LATEST user message only (research/meta latest = no card
whatever history holds; triage follow-up after a real patient
query still earns it), and Symptoms come from patient messages
only. Exact re-test scenario is a regression check.

## After push (SANNI phone test, 2 minutes)

1. Zaara ko bolo: "khaansi ki awaaz se bimari pehchanne wala AI
   banana hai" — research jawab, Doctor Visit Card NAHI.
2. Bolo: "mujhe 2 din se halki khaansi hai" — triage sawal +
   card aana chahiye.
3. Lambi chat me shuru me ek error code batao, 7+ turn baad
   poochho — Zaara ko yaad rehna chahiye.

Not pushed, not deployed — awaiting SANNI's go-ahead. Score stays
honest 89/100 until his phone test passes; the audit's 23.6/25 is
the tester's score, not a claim we make ourselves.
