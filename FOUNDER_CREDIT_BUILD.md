# Founder Credit Build — 15 December 2026
Created & Architected by Sanni Thakur · Local build only, NOT pushed

SANNI asked twice for these exact lines; placed as asked.

## Exact lines, where

1. **About / Profile / Settings** (via `ZAARA_ABOUT_LINE`, one source
   of truth in `lib/credit.ts`; About page, Profile and Settings all
   read it, © 2026 added by UI):
   > Zaara — Your smart personal AI assistant. Founder: Sanni Thakur | Developed by: Sanni Thakur & Team. Created & Architected by Sanni Thakur. © 2026
   New constant: `ZAARA_FOUNDER_LINE` =
   "Founder: Sanni Thakur | Developed by: Sanni Thakur & Team".
   Existing "Created & Architected by Sanni Thakur" credit kept.

2. **System prompt / persona** (`lib/credit.ts` guidance, carried by
   `lib/persona.ts` EN+HI, kids in `lib/audience.ts`, live call in
   `lib/gemini-live-core.ts`):
   > Zaara ek AI assistant hai jiske founder Sanni Thakur hain, aur ise Sanni Thakur aur unki team ne banaya hai.
   Asked who made her / who is the founder, Zaara answers this warmly
   in the user's language; never names anyone else as creator.

3. **Share credit footer** (`lib/config.ts` `SHARE_CREDIT_FOOTER`,
   used by message Share + ShareModal copy-chat/share-via):
   > Baat dil se, jawab dimaag se.
   > Zaara — Created & Architected by Sanni Thakur
   > — Shared via Zaara (Founder: Sanni Thakur)
   > https://zaara-your-smart-personal-ai-assist.vercel.app/chat
   Plain Copy stays exact; Copy link stays the clean URL only.

## Table formatting verification (SANNI phone Test 2)

Added 5-city table case to `scripts/check-galti-free.mjs`:
`| Sheher | Khaasiyat |` with Delhi/Mumbai/Bengaluru/Chennai/Kolkata
parses to a real table block (5 rows, correct headers) and plain
text contains no raw `|` or `**`. Renderer logic is clean; phone
visual check still SANNI's after push.

## Files changed
- `lib/credit.ts` — founder line, about line, persona/kids/live guidance
- `lib/config.ts` — share footer line
- `scripts/check-credit.mjs` — expectations updated (27/27)
- `scripts/check-galti-free.mjs` — 5-city table tests (27/27)

Persona/voice/face/pricing untouched. English UI chrome kept.

## Tests
- TypeScript clean
- Production build PASS (`/chat` 53.8 kB)
- check-credit 27/27, check-galti-free 27/27, check-feel-batch2 20/20
- All 36 check scripts PASS

## Status
Local only. Push only on SANNI's approval; live/phone verification
after push. Score stays honest 89/100.
