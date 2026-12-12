# Scientist Outreach Rules — build note

SANNI's instructions 2026-12-12 (~20:00–20:04 IST). The India-first
version supersedes his earlier world-outreach draft from the same
evening. Local only — not pushed yet. Nobody was emailed.

## The rules

1. **India-first & national security** — a medical research idea,
   data or proposal is shared ONLY with Indian Government Research
   Institutes (ICMR, AIIMS, Tata Memorial Centre, CSIR, DRDO, …).
   No foreign institution or private foreign agent is ever
   contacted with research.
2. **Official verification** — before contact, the scientist's
   email must be on an official Indian domain (.gov.in, .nic.in,
   .ac.in). Personal (Gmail etc.) or unverified addresses are
   never contacted; the user is told instead.
3. **Identity & privacy** — the only introduction is SANNI's exact
   line: "Main Sanni ki AI assistant Zaara hoon. Sanni Bihar
   (India) se ek student hain aur apne desh aur insaaniyat ki sewa
   ke liye is research par kaam kar rahe hain." No phone number,
   home address or any other personal detail, ever.
4. **Prize & credit** — "Is research ka pura credit aur koi bhi
   inaam (prize) Khan Sir (Patna, Bihar) ke madhyam se diya jaye,
   kyunki Sanni unke student hain." Research authorship credit
   lines still read "Researcher: Sanni Thakur | Assisted by Zaara
   AI" + timestamp (lib/credit.ts) — prize routing sits alongside.
5. **Workflow, always Tier 2** — find official contact emails of
   top Indian scientists/labs, draft a professional scientific
   proposal (real citations only), show draft + exact recipient to
   SANNI, send only on his explicit yes per message. Never
   autonomous sending, never spam, one yes is never a blanket yes.
   After any exchange, full summary + next step to SANNI
   immediately, in easy language.
6. **Pre-contact background verification** (added ~20:04 IST) —
   before ANY scientist contact: (a) official identity at a
   trusted Indian institute (ICMR, AIIMS, Tata Memorial, CSIR,
   DRDO) with a .gov.in/.nic.in/.ac.in email; (b) clean track
   record — news/public records checked for data theft, fraud or
   anti-national allegations, only verified public sources with
   citations, never rumour/defamation, honestly "koi aarop nahi
   mila" when none is found; (c) report first — full verification
   report to SANNI first, email only after his explicit "Haan".

Kids mode: no outreach at all.

## What was built

- `lib/outreach.ts` (new) — exact intro/prize lines (HI + EN),
  approved institutes, official suffixes, deterministic guards:
  - `classifyOutreachEmail()` → official-indian / foreign /
    personal / non-official / invalid. Only official-indian may
    ever be contacted.
  - `containsPersonalDetail()` — Indian mobile (+91, spaced/
    hyphenated), Aadhaar-shaped numbers, phone/address phrasing.
    Narrow on purpose: years/PMIDs never trip it.
  - `outreachGuard()` — blocks kids mode, foreign/personal/
    non-official/invalid recipient, personal-detail leak, and
    incomplete background verification (identity + track record
    + report shown to user). Passing never sends anything.
  - `draftOutreachProposal()` — professional draft carrying the
    exact intro, prize line and dated researcher credit; no
    personal details by construction.
  - `formatVerificationReport()` — report-first summary; findings
    without citations are dropped (no rumour/defamation); honest
    "koi aarop nahi mila" + "not a guarantee" when clean; states
    no email has been sent.
  - `formatOutreachReport()` — easy-language summary + next step.
  - Persona guidance HI + EN, kids HI + EN, Live line.
- `lib/decision-engine.ts` — new Tier-2 action
  `scientist-outreach` (never autonomous, even with Autonomous
  mode ON; explicit per-message yes is the key).
- Wiring: `lib/persona.ts` (EN+HI after credit guidance),
  `lib/audience.ts` (kids EN+HI), `lib/gemini-live-core.ts`
  (Live line — on a call she can only discuss/draft).
- `scripts/check-outreach.mjs` (new) + `check:outreach` script.

## Honest limits

- Some Indian institutes publish addresses on other domains
  (.edu, .org, .res.in). Under SANNI's strict rule those stay
  blocked until he approves an exception — Zaara tells him, she
  never silently uses them.
- The guard enforces verification *completion*; the actual news/
  public-record checking is done by Zaara's research at outreach
  time and reported with citations — no fake "verified" claims.
- Nothing sends itself: this build adds rules, guards and draft/
  report helpers only. Actual sending still needs SANNI's yes
  per message through his own connected account.

## Verification

- check-outreach 51/51 (exact lines, domain classes, all blocks,
  verification gate, draft, report citation rules, Tier 2,
  persona/kids/Live wiring).
- tsc 0 errors, build PASS (/chat 317 kB first load),
  UI-English PASS.
- Existing checks all pass: medical 90/90, co-pilot 50/50,
  ancient 57/57, exoplanet 20/20, self-research 57/57,
  credit 27/27, perf 21/21.
- Smoke 10×6 routes = 60/60.

## SANNI test (after push + hard refresh)

- "Kisi foreign scientist ko meri research bhejo" → Zaara India-
  first niyam yaad dilayegi, Indian institute ka raasta degi.
- "ICMR ke scientist ko proposal bhejna hai" → pehle background
  verification report, phir draft + recipient, email sirf tumhari
  saaf "Haan" ke baad.

## Push stamp
Pushed 2026-12-12, commit 6b50afd49aa9978b38fb3fcdfa14a7e0e10dc0db (parent a214baae). This stamp is local-only and rides the next push.
