# Creator Credit Build

SANNI approved 2026-12-12: "Haan, har jagah mera naam-credit jodo" —
credit protection for his work and discoveries, so nobody else can
take credit for what Zaara finds. Built locally on HEAD `da055218`
(Self-Research). **No GitHub push yet — awaiting SANNI approval.**

## One source of truth — `lib/credit.ts`

- `CREATOR_NAME` = "Sanni Thakur"
- `ZAARA_CREDIT_LINE` = "Created by Sanni Thakur"
- `ZAARA_ARCHITECT_LINE` = "Created & Architected by Sanni Thakur"
- `ZAARA_COPYRIGHT_YEAR` = 2026
- `ZAARA_ABOUT_LINE` = "Zaara — Your smart personal AI assistant.
  Created & Architected by Sanni Thakur."
- Research header/footer, SANNI's exact format:
  `Researcher: Sanni Thakur | Assisted by Zaara AI | YYYY-MM-DD HH:MM UTC`
- Persona/kids/Live guidance strings.

Every surface reads these, so the credit cannot drift or be quietly
dropped in one place. Tasteful, small, English UI chrome, no chat
clutter, no fake claims, no pricing/avatar changes.

## Where the credit now appears

- **Settings** — new About section at the end: About line + © 2026.
- **Profile** — small credit footer with © 2026.
- **About page** — credit line under the title, © 2026.
- **Footer** (login screen) — © 2026 Zaara. Created & Architected
  by Sanni Thakur.
- **Workers / Knowledge vault** — "Researcher: Sanni Thakur |
  Assisted by Zaara AI" under the vault heading; page footer with
  Architected line + © 2026.
- **Research summaries** — every topic-update summary and
  "kya naya mila?" reply is wrapped with the researcher
  header + footer (date & timestamp), idempotent so it never
  stacks. Morning Digest research lines end with the credit line.
  Research memory cards in Workers show the footer with the saved
  date.
- **Skill Vault metadata** — learned skills carry
  `author: "Sanni Thakur"` + `createdAt` (seed skill and every new
  skill; older stored skills are backfilled on read). Workers shows
  "Author: Sanni Thakur · Created YYYY-MM-DD · Reused N times".
  The exoplanet seed skill description also ends with the credit.
- **Persona (HI + EN), kids, Gemini Live** — if asked who made
  her, Zaara answers warmly: "Mujhe Sanni Thakur ne banaya hai" /
  "Sanni Thakur created me." Never another person or company,
  never "I made myself".
- **README** — "Created & Architected by Sanni Thakur. © 2026"
  under the title.

## Verification

- `scripts/check-credit.mjs` **27/27** (strings, timestamped
  header/footer, idempotent append, guidance wiring, seed + new
  skill author/created_at, UI surfaces, README).
- Existing checks all pass: medical 78/78, co-pilot 50/50,
  ancient 57/57, exoplanet 20/20, self-research 57/57 (digest
  check updated for the credit line), UI-English PASS.
- `tsc --noEmit` 0 errors, production build PASS,
  10x smoke **60/60** (6 routes × 10, slowest 0.186s).

## Files

New: `lib/credit.ts`, `scripts/check-credit.mjs`, `CREDIT_BUILD.md`.
Changed: `lib/persona.ts`, `lib/audience.ts`,
`lib/gemini-live-core.ts`, `lib/self-research.ts`,
`lib/learned-skills.ts`, `lib/exoplanet.ts`,
`app/settings/page.tsx`, `app/profile/page.tsx`,
`app/about/page.tsx`, `app/workers/page.tsx`,
`components/Footer.tsx`, `README.md`, `package.json`
(`check:credit` script), `scripts/check-self-research.mjs`,
`scripts/check-copilot.mjs`, `scripts/check-exoplanet.mjs`
(credit dependency in transpile lists).

## SANNI test steps (after push + hard refresh)

1. Settings ke aakhir me About — "Created & Architected by
   Sanni Thakur" + © 2026 dikhega.
2. Workers page — Knowledge vault ke neeche Researcher line,
   skill par Author + Created date.
3. Zaara se bolo "meri research update karo" — jawab ke upar-neeche
   "Researcher: Sanni Thakur | Assisted by Zaara AI | date time".
4. Zaara se poochho "tumhe kisne banaya?" — jawab: "Mujhe Sanni
   Thakur ne banaya hai."

## Pushed

Commit `3a8723d193c4ec527894947def5930f7cfe770db` on main (2026-12-12). This stamp section is local-only and rides the next push.
