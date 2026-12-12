# Exoplanet Lesson — TIC 365670764

SANNI approved saving this lesson into Zaara (2026-12-12):
"Haan, ye seekh Zaara me save karo". Local only, no push yet.
Base HEAD: `3fae0f84` (Ancient Wisdom).

## What happened

A Sector-15-only TESS signal around TIC 365670764 (P = 9.077 d,
depth ~304 ppm, ~1 Earth radius, SNR 8.6, odd-even consistent,
U-shaped) looked planet-like. The full 12-sector investigation
(2019–2024, 198,107 points) killed it: dip absent in the other
11 sectors (-9 ± 11 ppm), best period drifting 8.81–9.39 d
between sectors, joint depth ~66 ppm. Verdict: starspots on a
rotating star — a false positive, honestly declared. Full report:
`~/workspace/exoplanet/m-dwarf-hunt/CANDIDATE_REPORT.md`.

## The lesson saved

- One sector's signal is not a planet: same dip, same period,
  same depth, every sector — checked jointly.
- Starspots deceive; period drift between sectors = rotation.
- Before any claim: odd-even, secondary eclipse, centroid,
  nearby eclipsing binaries, catalogue check (TOI / Exoplanet
  Archive).
- Candidate ≠ discovery. Confirmation = ground photometry +
  radial velocity.
- An honest false-positive verdict is science, not failure.

## Where it lives

- `lib/exoplanet.ts` (new) — seed skill data + persona guidance
  EN/HI + kids EN/HI + Gemini Live line.
- `lib/learned-skills.ts` — seed-once into the Skill Vault:
  "Exoplanet Candidate Vetting", domain science, listed in
  Workers, reusable by the swarm, deletable like any skill.
  A seed-once flag (`zaara.learned-skills.seeded.v1`, no user
  content) means deleting it is true deletion — it never
  re-seeds, and clear-all does not resurrect it.
- `lib/persona.ts`, `lib/audience.ts`, `lib/gemini-live-core.ts`
  — guidance wired alongside the other domain lines. Kids get
  the wonder version: star blink, spots can fake it, scientists
  check again and again.

## Verification

- `scripts/check-exoplanet.mjs` — **20/20** (seed content/domain,
  guidance strings, seed present once, matcher, delete stays
  gone, clear-all no resurrection, wiring). `npm run
  check:exoplanet`.
- tsc 0 errors, build PASS, UI-English PASS, 10x smoke 60/60.

## SANNI test (after push + hard refresh)

1. Workers page — "Exoplanet Candidate Vetting" skill dikhegi.
2. Zaara se poochho: "Naya grah mila to pakka kaise karogi?" —
   candidate vs discovery, har sector jaanch, starspot chetaavni.
3. Skill delete karke dekho — wapas nahi aayegi.
