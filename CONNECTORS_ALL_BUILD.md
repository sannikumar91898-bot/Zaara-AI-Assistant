# Connectors All Build (2026-12-13) — local, NOT pushed

SANNI: "Sab kaam karne wala bnao connector" (list: Gmail, Instagram,
Calendar, Drive, Sheets, Facebook, Messenger, Threads, Instagram
Messages, Spotify, GitHub, Canva, Dropbox, Zoom, Meta Business,
Peloton, Eight Sleep, Debenhams/Argos/JustPark). Built after Phase
4+5+6 push (HEAD `a82c0f52`, sync 90 entries). Awaits SANNI approval
via parent ("Haan, connectors push karo").

## Honest states — no fake Connected, ever
- **Real flows:** Gmail, Google Calendar, Google Drive, **Google
  Sheets (new)**, YouTube, Instagram (server token), Telegram,
  WhatsApp, GitHub, Custom Webhooks. Connected shows only from real
  proof (stored connection + scope, live server token check, saved
  webhook).
- **Coming Soon (guide only, Details button — never a fake Connect):**
  Facebook, Messenger, Threads, Instagram Messages, Spotify, Canva,
  Dropbox, Zoom, Meta Business Manager, Peloton, Eight Sleep. Each
  guide: what SANNI must create, Vercel env NAMES, what Zaara will do
  once connected, kids note, confirmation rule. Env keys detected on
  server still show Coming Soon ("keys detected — flow still Coming
  Soon, not Connected yet").
- **Not in India:** Debenhams, Argos, JustPark (UK shopping/parking,
  no India service, no connector API) — plain badge + research-help
  alternative. Peloton/Eight Sleep guides also state no public API /
  not officially sold in India, manual-entry path instead.

## What was built
- `lib/connectors-catalog.ts` (new): 24 connectors, groups
  Productivity / Social & Entertainment / Messaging / Health &
  Fitness / Business & Developer / Custom Integrations, search,
  guidance HI+EN, kids lines, Live line. Env NAMES only.
- `app/connectors/page.tsx`: rows from catalog, group sections,
  search across name/desc/group, truthful badges (Connected / Not
  connected / Coming soon / Not in India), Details guide panels,
  Sheets panel, honest note, 44px targets, English chrome.
- **Google Sheets real flow:** `spreadsheets.readonly` scope
  (`/api/gmail/auth?for=sheets`), `app/api/sheets/read` +
  `readSpreadsheet()`/`parseSpreadsheetId()` in `lib/google-apis.ts`
  — paste link/ID, reads first 20×10 rows, read-only, user's own
  token, server stores nothing, honest 401/403/404 messages.
  Owner must also enable Google Sheets API in Google Cloud.
- Callback now stores scopes Google actually granted
  (`tokens.scope`) — re-consent no longer wipes earlier scopes.
- `app/api/connectors/status`: `envConfigured` booleans only for
  coming-soon env names; no values leave the server.
- `lib/connect-guides.ts`: chat guides HI+EN for sheets + all 14
  new kinds, detection specific-first (Instagram DM before
  Instagram, Meta Business before generic Meta), analytical/long
  prompt veto preserved.
- Persona HI+EN, kids persona, Gemini Live line wired: never claim
  connected, Coming Soon plainly, UK not-in-India, each user own
  account, owner never accesses users' accounts, send/post/delete
  explicit confirmation, never password/OTP/keys in chat. Kids: no
  account connect/post/message.

## Verification
- connectors checks **101/101** (`npm run check:connectors`)
- medical 90/90, copilot 50/50, ancient 57/57, exoplanet 20/20,
  self-research 57/57, credit 27/27, perf 21/21, outreach 51/51,
  virtual-practice 90/90, language 95/95, decision-format 52/52,
  science-lab 67/67, phase456 48/48
- `tsc --noEmit` clean, UI-English PASS, `next build` PASS
  (`/connectors` 6.36 kB, `/api/sheets/read` present)
- 10x smoke **60/60** (6 routes × 10, local prod server);
  `/api/connectors/status` envConfigured all false locally (honest);
  `/api/sheets/read` unauthenticated → 401 honest message
- Secret scan clean; no pricing/avatar touched

## Files (this build)
`lib/connectors-catalog.ts` (new), `scripts/check-connectors.mjs`
(new), `app/api/sheets/read/route.ts` (new),
`CONNECTORS_ALL_BUILD.md` (new), `app/connectors/page.tsx`,
`lib/connect-guides.ts`, `lib/gmail.ts`, `lib/google-apis.ts`,
`app/api/gmail/auth/route.ts`, `app/api/gmail/callback/route.ts`,
`app/api/connectors/status/route.ts`, `lib/persona.ts`,
`lib/audience.ts`, `lib/gemini-live-core.ts`, `package.json`.
(Phase456 stamp in PHASE456_BUILD.md may ride along if push agent
left it local.)

## Phone test after push + ~2 min Vercel + hard-refresh
Connectors page: groups + search "spotify" → Coming soon → Details
guide; "argos" → Not in India; Sheets Connect → Google Allow →
paste sheet link → rows dikhein; chat "Spotify connect kaise
karein" → imaandaar Coming Soon guide.

## Push stamp
Pushed 2026-12-13, commit `62d19090bfc8b90ab3449864e4c3382f6ed6750b` (parent `a82c0f52`), 16 files, blob SHA 3/3 verified, sync 91 entries.
