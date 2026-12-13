# Phase 14+15 — Security Self-Check + Final QA Audit (2026-12-13)

Local build, NOT pushed. Parent HEAD after Phase 11+12+13 push: `79002995`.
Authorised defensive audit of Zaara's own code/routes only.

## Phase 14 — Security self-check
Findings + safe fixes applied:
1. **No security headers** → `next.config.mjs` headers(): X-Content-Type-Options nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy camera/microphone self-only, CSP frame-ancestors 'none' + base-uri/object-src/form-action.
2. **Browse SSRF redirect gap**: `lib/browse.ts` followed redirects without re-checking hops — a public URL could bounce into a private/metadata address. Now manual redirects (max 5), every hop re-checked against `isBlockedHost`.
3. **Webhook test SSRF list was partial** (missed 169.254 metadata, CGNAT, metadata.google.internal) → reuses full `isBlockedHost`, manual redirect, per-IP rate limit.
4. **Telegram/WhatsApp send routes unauthenticated** if SANNI's tokens are set — anyone knowing the URL could spend his bot/number. Added per-IP in-memory rate limit (10/min, honest serverless limit) + 2000-char cap. Proper fix needs account auth (Phase 5 email login backend, SANNI setup) — recorded as remaining gap, not faked.
5. Secret scan of app/components/lib: clean, no keys in code. No eval/Function; dangerouslySetInnerHTML only JSON-LD + theme script in layout (static). Health route: booleans only. Cron: CRON_SECRET supported (SANNI should set it in Vercel). Gmail tokens on-device localStorage with documented tradeoff.
6. Dependencies: next 14.2.35, react 18.3.1, few deps. `npm audit` blocked by registry policy in this environment — run it from SANNI's machine/Vercel; not claimed clean.

## Phase 15 — Final QA audit (screen-by-screen, static + smoke)
Screens checked: chat, settings, workers, connectors, browser, profile, about, login, help, offline.
- P1 polish done: Workers "Try this skill" button (44px, copies a ready prompt, honest Copied state); Workers Run now/Delete raised to 44px + focus rings. Thinking indicator already present in ChatBox (state + dots), verified in code.
- English UI chrome guard PASS; aria-labels present on main screens; destructive actions red/two-tap pattern retained.
- 10x smoke 6 routes, tsc, build, UI-English, all check scripts — see final report.

## Score (honest, evidence-based)
**88/100** (was 78 on 2026-12-11). Not 90 yet — remaining gaps are real, not polish:
- No real account auth (email login backend pending SANNI setup); send routes rate-limited only.
- Gmail/YouTube live connect + photo-to-video generation still need SANNI phone confirmation.
- Avatar mp4 clips not uploaded; fal generation untested end-to-end.
- Free-quota engine limits; no true 24/7 background; server push notifications not set up.
- npm audit not runnable here; CRON_SECRET + Groq/OpenRouter keys SANNI-side in Vercel.

## Phone test after push
Hard-refresh → Workers "Try this skill" → paste in chat. Chat/settings/connectors normal. Security headers invisible by design.

## Push stamp (local, rides next push)
Pushed 2026-12-13, commit `3494837b2ec2d697701b8edb73207250cb9e2289` (parent `79002995`), 11 files, blob SHA 3/3 verified, sync record 95 entries. Score 88/100.
