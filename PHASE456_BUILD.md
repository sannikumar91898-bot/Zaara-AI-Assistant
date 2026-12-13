# Phases 4+5+6 Build (2026-12-13) — local, NOT pushed

SANNI: "4,5,6 ek saath Karo". Parent HEAD `5cd092d8` (Phase 3
Science Lab pushed). This combined build awaits SANNI approval
via parent ("Haan, phase 4-5-6 push karo").

## Phase 4 — Sensors/IoT doors + stronger memory
- `lib/sensors.ts`: 5 device doors (smartwatch future-connect;
  BP/oximeter/glucometer/scale manual-entry). NO fake readings,
  no device claimed connected. Manual readings typed in chat
  ("mera BP 120/80 note karo", sugar/SpO2/pulse/steps/weight/
  sleep) validated, on-device, trend summary + disclaimer,
  danger values → 112/doctor-soon, no diagnosis. Kids never save.
- `lib/memory-strength.ts`: recall = relevance + importance +
  recency; dedupe merge; stale (>180d) flagged for re-confirm,
  never auto-deleted. Chat "yaad ki haalat" / "memory health".
- Workers "Sensors & memory" section: doors, readings, delete
  (two-tap red), memory duplicate/stale counts. English, 44px.

## Phase 5 — Account identity (honest free version)
- `lib/account-transfer.ts`: guest vs named profile on-device;
  transfer code export/import (memory/research/skills/lab/
  readings/profile, author credit Sanni Thakur) phone-to-phone;
  email login = Coming Soon door (needs secure backend SANNI
  sets up himself), never fake server account, never password/
  OTP ask. Settings "Account & engines": profile name/guest,
  transfer make/import, Coming Soon badge. True deletion covers
  account + readings. Kids: no account/transfer saving guidance.

## Phase 6 — Backup engine + avatar clips
- `lib/backup-engine.ts`: order Gemini main → Groq Free →
  OpenRouter free (SANNI jaanch faisla; Kimi/NVIDIA not live).
  Honest connected/not-connected from env presence only; keys
  SANNI adds himself in Vercel, never chat. Quota 429 falls to
  next engine (mocked check). Workers plain rounds Gemini-first;
  chat stream raced with Gemini first in order. `/api/health`
  returns engine booleans only, no secrets. Settings engine list.
- `lib/avatar-clips.ts`: slot registry idle/listening/thinking/
  talking/hair with prompt hints; VideoAvatar reads registry;
  missing clip = honest photo fallback; face never changes.
  Settings lists slots/files. Clips themselves still SANNI-upload.

## Wiring
Persona HI+EN, kids, Live guidance for all three phases.
Deletion scrub/clear + content keys for readings/account.

## Verification (local)
- phase456 checks 48/48, science-lab 67/67, medical 90/90
- tsc clean, UI-English PASS, next build PASS, smoke 60/60
- /api/health locally: all engines not-connected (no local keys)
  — honest state verified.

## Files
New: lib/sensors.ts, lib/memory-strength.ts,
lib/account-transfer.ts, lib/backup-engine.ts,
lib/avatar-clips.ts, scripts/check-phase456.mjs, PHASE456_BUILD.md
Changed: components/ChatBox.tsx, app/workers/page.tsx,
app/settings/page.tsx, app/api/health/route.ts,
app/api/chat/route.ts (order doc), lib/workers.ts (engine order),
lib/persona.ts, lib/audience.ts, lib/gemini-live-core.ts,
lib/deletion.ts, components/VideoAvatar.tsx, package.json,
SCIENCE_LAB_BUILD.md (push stamp)

## Honest limits / phone test after push
- No real device connect, no real email login, no avatar clips
  in repo yet, Groq/OpenRouter keys not added yet (SANNI-side).
- Test: "mera BP 120/80 note karo" → "meri readings dikhao";
  Workers Sensors section; Settings named profile + transfer
  code make/import; engine list connected states.

## Push stamp
Pushed 2026-12-13, commit `a82c0f52549c31f8d530169bb2771a3b2365a41a`
(parent `5cd092d8`), 20 files, blob SHA 3/3 verified, sync 90 entries.
