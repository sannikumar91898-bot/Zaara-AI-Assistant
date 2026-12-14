# Coding intent + NASA widening fix — 2026-12-14

Approved by SANNI: "Haan, coding + NASA dono fix banao aur push karo".

## Root causes (live-verified failures)

1. **Coding**: "Is Python code ka output batao aur bug theek karke samjhao"
   (mutable-default benchmark question, code pasted without a fence) hit the
   code-RUN branch because RUN_SIGNALS contained "code ka output" and was
   checked before FIX; unfenced pasted code was never extracted, so Zaara
   only asked for the code to be resent in a fenced block. No output, no
   fix, no explanation.
2. **NASA**: NASA_API_KEY was live and typed "aaj ki NASA photo dikhao"
   returned real APOD data, but only 4 narrow Roman command patterns
   triggered NASA. Satellite/upgrah/ISS, general "NASA data lao" and
   Devanagari asks fell through to the model (Gemini answered from its own
   knowledge — SANNI spotted this), "नासा की आज की फोटो दिखाओ" was hijacked
   by fal ("pehle apni photo bhejo"), and the Live voice call had no NASA
   tool at all, so call answers could never fetch NASA data.

## Changes

- `lib/code.ts`: fix/explain intent now beats run/output; explicit
  "chalao/run karo" still goes to the safe sandbox; "output batao" with
  pasted code is a trace/explain ask for the model; new
  `extractUnfencedCode` recognises raw pasted code lines (indentation and
  order preserved, prose kept as task); generic fix/explain wording only
  counts with code context, so science "samjha kar batao" is never a code
  request.
- `lib/nasa-intent.ts`: Devanagari triggers (नासा/फोटो, अंतरिक्ष मौसम,
  धरती घटना, क्षुद्रग्रह), photo-before-NASA order, explain+action asks
  still fetch, and two deterministic guide kinds — `satellite` (honest:
  no live satellite/ISS position, camera or control; offers the four real
  NASA doors) and `menu` (general NASA data asks list the four doors).
  Satellite/menu answers are never improvised by the model.
- `app/api/chat/route.ts`: guide kinds answered deterministically before
  the fal guard, so Devanagari NASA photo can no longer be hijacked.
- `lib/live-tools.ts` + `app/api/live-tools/route.ts`: new
  `get_nasa_data` Live-call tool (apod/neows/donki/eonet/satellite/menu)
  running the same server `fetchNasa` as chat, 12s timeout so a call
  never hangs; key stays in Vercel env only.
- `lib/gemini-live-core.ts` + `lib/persona.ts`: call prompt now says the
  NASA tool is on THIS call (fetch and speak the result; Back to typing
  only to SEE the photo); persona EN+HI updated to match.

## Honest limits (unchanged)

- No live satellite/ISS tracking, camera view or control exists. The
  satellite guide says so plainly every time.
- MFCC scientific answer delivery is still not live-verified (provider
  errors on re-test); this fix does not claim it.

## Tests

- check-audit-fixes 40/40 (9 new code-intent checks incl. the exact
  mutable-default prompt), check-nasa 81/81, check-live-weather 51/51,
  check-live-knowledge 45/45, all 34 check scripts PASS, tsc clean,
  next build PASS, secret scan clean.

Created & Architected by Sanni Thakur
