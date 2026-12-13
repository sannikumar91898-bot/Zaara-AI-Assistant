# Phase 16–20 — Closing 88→90 code-side gaps (2026-12-13)

Local build, NOT pushed. Parent HEAD: `3494837b` (Phase 14+15, score 88/100).
Goal: close every gap code can close honestly. No fake claims,
no secrets in code/chat, no pricing change, avatar face unchanged.

## Phase 16 — Account/auth hardening doors
- New `lib/auth-doors.ts`: owner-token door for Telegram/WhatsApp
  send routes (`ZAARA_SEND_TOKEN`, 16+ chars, Vercel env only;
  `Authorization: Bearer` or `x-zaara-send-token`, constant-time-ish
  compare). Token set → 401 without it. Token not set → routes stay
  rate-limited only, and Settings/health say "Rate-limited only"
  plainly — auth is never claimed when it does not exist.
  Note: with the token set, the in-app test-send also needs the
  token and honestly refuses until a signed-in owner flow exists.
- Cron accepts Vercel's own `Authorization: Bearer <CRON_SECRET>`
  header plus legacy `?key=`; guide in Settings.
- `/api/health` adds door booleans only (fal / send-token / cron) —
  never values. Settings "Security doors" shows Locked / Set /
  Connected vs honest not-set states + owner guides.
- Session security: "Sign out on this device" clears only the
  profile name; memories untouched until deleted in Memory.
- Email login remains Coming Soon (secure backend, owner setup).
  Password/OTP/token never asked in chat. Persona EN+HI wired.

## Phase 17 — Photo-to-video test pack
- New `lib/fal-test-pack.ts` + Settings "Photo to video test":
  live fal.ai status (Connected/Not connected from health boolean),
  7-step checklist with checkboxes, copyable sample prompts
  (video + image), recovery table keyed to the REAL fal error
  codes (no-key, credits, bad-key, content-refused,
  image-too-large, network) with meaning + fix.
- Pack spends nothing by itself; generation only from the user's
  own photo in chat; credits are the owner's. Persona EN+HI wired.

## Phase 18 — Avatar clip upload UI (local preview)
- Settings clip slots now preview an .mp4 on-device
  (`URL.createObjectURL`, validate type/size ≤25 MB, honest errors,
  Remove preview revokes the URL). Preview is NOT upload and NOT
  live — UI says so; permanent clips still go to
  `public/avatar/videos/` via the existing GitHub steps.
  Missing clip still honestly shows her photo. Face unchanged.

## Phase 19 — Performance/INP round 3 + accessibility
- 44px targets: About/Help back buttons, Header nav/CTA/menu,
  Menu, Browser buttons, ChatBox chips/buttons/composer textarea
  (36→44px), ChatSidebar search, Workers/Connectors inputs+buttons.
  Focus-visible rings added on touched controls (global
  `:focus-visible` outline already present, verified).
- INP: Settings search filtering coalesced to one paint per frame
  (requestAnimationFrame + cancel). Lazy/async decoding on chat
  and browser thumbnails. `compress: true`, `poweredByHeader: false`.

## Phase 20 — Re-audit (honest, evidence-based)
**Score: 89/100** (was 88). Code-side checklist is now complete:
auth doors, test pack, clip preview, a11y/perf round 3 all built
and checked. The last point is NOT code — it needs SANNI-only
confirmation, and claiming 90 without it would be a fake claim:
- Phone: Gmail/YouTube live connect confirmation.
- Phone: photo-to-video real generation (Settings checklist).
- Avatar mp4 clips generated + uploaded to GitHub.
- Vercel env by SANNI himself: `CRON_SECRET`, `ZAARA_SEND_TOKEN`
  (optional lock), Groq/OpenRouter free keys, fal key if absent.
- `npm audit` from a machine where the registry allows it.
- Real email-login backend + server push + true 24/7 remain
  future infrastructure, honestly Coming Soon / not set up.

## Verification
See final report: all check scripts, tsc, build, UI-English,
10x smoke, secret scan. Check script: `scripts/check-phase1620.mjs`
(`npm run check:phase1620`).

## Phone test after push (SANNI)
Hard-refresh → Settings: Security doors states, Photo to video
test checklist + Copy prompt, Avatar clips Preview clip file with
an mp4 (preview only), Sign out on this device. Chat normal.

## Push stamp (local, rides next push)
Pushed 2026-12-13, commit `ef4beccb94da1b7240e752e688f1844e1e86e305` (parent `3494837b`), 23 files, blob SHA 3/3 verified, sync record 96 entries. Score 89/100.
