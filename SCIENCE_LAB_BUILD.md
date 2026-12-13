# Autonomous Science Lab — Phase 3 Build (2026-12-13)

SANNI roadmap Phase 3: "Autonomous Science Lab nightly batch within
free limits, morning Discovery Report; honest limits, no literal
24/7 claim on free plan." Golden Rule above all: every lead is
verified by a real doctor/scientist before it goes to the world.

## Honest free-plan design

- Lab queue + Discovery Reports live **on this device**
  (`zaara.science-lab.topics.v1`, `zaara.science-lab.reports.v1`).
- A lab round runs when Zaara is open (app-open due check,
  Autonomous mode ON, **one due topic per open** — quota-safe),
  when asked in chat, or from Workers. App closed = no lab work,
  no notification — UI says so plainly
  (`SCIENCE_LAB_BACKGROUND_NOTE`). No fake "raat bhar chali" claim.
- No model call in a round: citations come only from real APIs —
  PubMed (medical/heritage), arXiv + Semantic Scholar (rest) —
  reusing `runTopicUpdate` from `lib/self-research.ts`, deduped
  against everything already seen. All sources fail → `ok:false`,
  nothing recorded as checked, no invented finding.

## What was built

- `lib/science-lab.ts` (new): queue seeded once with Phase 1
  **Khatarnak bimariyan**, Phase 2 **Drug Repurposing**, and
  **Samundar ki anjaan species** (+ user add, max 12, seed-once
  flag so deleted seeds never return); due/pick rotation
  (most-due first); `runLabRound` + `formatDiscoveryReport` —
  morning Discovery Report with real citations, top finding in
  SANNI's strict 4-part decision format
  (`formatAutonomousDecision`, labelled estimate, no invented %),
  creator credit header/footer, Golden Rule, no cure/prescription/
  dose; `recordLabRound` (stamps, findings count, dedupe memory,
  saved report, author Sanni Thakur); chat commands
  `science lab chalao` / `discovery report dikhao` /
  `lab queue dikhao` / `science lab me X jodo` (explicit shapes
  only — simple/emotional talk never spawns); morning-digest
  lines from the saved report only; persona HI+EN, kids, Live
  guidance.
- `lib/workers.ts` + `app/api/workers/route.ts`: new worker type
  `science-lab`, `job.labReport` outcome; client records on device.
- `components/ChatBox.tsx`: lab command handling (kids gate —
  never saves lab work for children), `runLabRoundClient`
  (record + research memory + decision log), app-open due round
  with morning Discovery Report message, digest lines ride along.
- `app/workers/page.tsx`: **Science Lab** section — queue with
  last round + findings count, total findings, Add topic,
  **Run lab round**, latest Discovery Report, delete topic/report
  (two-tap, red), honest background note, credit line, English
  chrome, 44px targets.
- `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`:
  lab guidance wired (HI+EN, kids simple wonder/no save, Live).
- `lib/deletion.ts`: lab topics/reports in content keys, scrubbed
  on memory/chat deletion, cleared on clear-all — true deletion.
- `scripts/check-science-lab.mjs` + `check:science-lab` script.

## Verification (local, 2026-12-13)

- science-lab checks **67/67** (seed/due/dedupe/report format/
  credit/Golden Rule/failure honesty/routing/kids/deletion/wiring)
- medical 90/90, co-pilot 50/50, ancient 57/57, exoplanet 20/20,
  self-research 57/57, credit 27/27, perf 21/21, outreach 51/51,
  virtual-practice 90/90, language 95/95, decision-format 52/52
- `tsc --noEmit` clean, UI-English PASS, `next build` PASS
- 10x smoke **60/60** (6 routes × 10, all 200)
- Local worker round ran end-to-end: arXiv answered, Semantic
  Scholar failed honestly, report said nothing genuinely new —
  no invented finding.

## Not done / honest limits

- **Not pushed** — awaiting SANNI approval ("Haan, science lab
  push karo"). Parent HEAD `ad114a46`.
- No literal nightly/24-7 lab on free plan; true always-on needs
  an always-on server later. Cron can run queued server jobs, but
  the lab queue/reports are device-local by design.
- SANNI phone test pending after push: hard-refresh, chat
  "science lab chalao", then "discovery report dikhao", Workers
  Science Lab section + Run lab round.

## Pushed
- Commit `5cd092d8dba15f3b6bf81f8913a1fbbd7de81a0f` (parent `ad114a46`), SANNI approved "Haan, science lab push karo", approval card approved. 13 files (incl. DECISION_FORMAT_BUILD.md stamp). Remote blob SHA 3/3 match. Vercel ~2 min + hard-refresh. Phone test pending.
