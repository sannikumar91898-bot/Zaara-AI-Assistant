# Exoplanet Upgrade (2026-12-13, SANNI pasted feedback)

Base HEAD: `ef4beccb` (Phase 16–20). Local only, NOT pushed.
The unpushed call-button colour fix ("Sirf botton calore") is
preserved untouched — see diff report below.

Feedback asked for: (1) built-in Python execution sandbox for
lightkurve, (2) live NASA MAST/ExoFOP TOI access, (3) fix the
generated-code bug `np.np.linspace`.

## What was built

### 1. `np.np.linspace` bug — fixed three ways (`lib/code.ts`)
- `repairCodeTypos()` collapses doubled module prefixes
  (np.np. / pd.pd. / plt.plt. / math.math. / lk.lk.).
- `repairCodeTyposInReply()` runs on every model reply
  (`applyReplyPolish` in chat route) inside code fences/inline code
  only — prose discussing the bug keeps its meaning.
- `repairSnippet()` now also fixes the typo + missing
  `import numpy as np`; chat code-run uses
  `runSafeSnippetWithRepair` and reports the repair honestly.
- Sandbox now really runs numpy basics: `np.linspace`,
  `np.arange`, `np.array`, `np.median/mean/std/sum/min/max`,
  `np.sqrt/exp/log/sin/cos`, `import numpy as np` honoured;
  `np.*` without import refused (real-Python parity).
- `codeSystemInstruction` forbids doubled prefixes + float-step
  `range()`.

### 2. Live NASA TOI access (`lib/exoplanet-live.ts`, `app/api/exoplanet/route.ts`)
- Primary: NASA Exoplanet Archive TAP `toi` table
  (exoplanetarchive.ipac.caltech.edu/TAP/sync), public, no key.
  Live-verified quirk: `top N ... order by toi_created desc`
  returns the OLDEST rows, so we fetch the last ~370 days and sort
  newest-first ourselves. Live test 2026-12-13: newest
  TOI-7942.01, created 2026-12-04.
- Fallback: ExoFOP-TESS `download_toi.php?sort=toi_alerted&output=csv`.
- Chat: "latest TOI dikhao" / "TESS naye candidate" / ExoFOP scan
  → live list with disposition meaning, period/depth/radius/Tmag,
  created date, ExoFOP target link per TOI, source citation.
  Candidate ≠ discovery + vetting rules in every reply.
  Total fetch failure → honest "man se nahi banaungi", no invented row.
- `GET /api/exoplanet?limit=8` — same data as JSON, per-IP rate
  limit 20/min, honest 502 on failure.
- Explanation asks ("TOI kya hota hai") and emotional chat are
  NOT hijacked; kids mode keeps the wonder persona path.

### 3. Transit sandbox — honest scope (`lib/exoplanet-live.ts`)
- Pure-TypeScript BLS-like box scan (no eval/shell): frequency grid
  with oversampling, 200 phase bins, sliding box widths, SNR depth
  score, odd-even depths, secondary-eclipse (phase 0.5) depth,
  transit count, folded 40-bin ASCII plot + SVG graph data
  (`svgFoldedPlot`).
- Input: pasted "time, flux" pairs (≥50 points, ≤5000) in chat, or
  "simulated transit test chalao" → deterministic simulated curve,
  always labelled SIMULATED. Simulated recovery verified:
  period 3.2927 d (injected 3.29), depth 6000 ppm, odd/even
  6061/5940 ppm, secondary ≈ −41 ppm.
- lightkurve itself CANNOT run on Vercel serverless (no Python,
  no FITS) — persona + replies say so plainly. Instead
  "TIC <id> ke liye lightkurve script banao" generates a correct
  Colab script: MAST SPOC download, sigma=10 flatten (sigma=5
  clips transits), `np.arange` period grid, `np.linspace`
  durations, transit-masked re-flatten, odd-even check, per-sector
  BLS. Syntax-verified with py_compile; no `np.np.` anywhere.
- Persona guidance EN/HI + Live line + seed skill steps/keywords
  updated (`lib/exoplanet.ts`); credit line kept.

## Verification
- `scripts/check-exoplanet-upgrade.mjs` — **38/38** (bug guard,
  command detection, mocked Archive/ExoFOP/failure fetch, sandbox
  recovery, Colab correctness, wiring). `npm run check:exoplanet-upgrade`.
- All existing check scripts PASS (incl. exoplanet 20/20,
  call-bottom 7/7 — button fix preserved).
- tsc clean, build PASS (`/api/exoplanet` route present),
  UI-English PASS, local smoke 60/60 (6 routes × 10).
- Local chat proof: simulated transit → transit-sandbox reply;
  lightkurve script → exoplanet-colab (content-pack hijack found
  and fixed by moving the branch earlier; YouTube pack still works);
  `np.np.linspace` code-run → repaired + output 5;
  "latest TOI dikhao" → live NASA rows.
- Secret scan on changed files: clean (no keys — TOI data is public).

## Diff report (vs HEAD ef4beccb, local only)
Exoplanet upgrade:
- NEW `lib/exoplanet-live.ts`, `app/api/exoplanet/route.ts`,
  `scripts/check-exoplanet-upgrade.mjs`, `EXOPLANET_UPGRADE.md`
- CHANGED `lib/code.ts`, `lib/exoplanet.ts`,
  `app/api/chat/route.ts`, `package.json` (check scripts)

Preserved unpushed button fix (untouched by this build):
- CHANGED `components/ChatBox.tsx` (button colours only)
- NEW `scripts/check-call-bottom.mjs`, `CALL_BOTTOM_FIX.md`

Recommendation: push together in one commit (both verified,
no overlap: ChatBox vs exoplanet files) after SANNI approval —
or button fix first alone if he wants the colour live sooner.

## SANNI phone test (after push + hard refresh)
1. "latest TOI dikhao" — live NASA candidate list + links.
2. "simulated transit test chalao" — labelled demo scan + graph.
3. "TIC 25155310 ke liye lightkurve script banao" — Colab script.
4. Code-run the old buggy snippet — repaired, output shown.

## Push stamp (local, rides next push)
Pushed 2026-12-13 with call button colours, commit `42b396c25026ced5907f20794398d0a0cf695947` (parent `ef4beccb`), 12 files, blob SHA 3/3 verified, sync record 97 entries.
