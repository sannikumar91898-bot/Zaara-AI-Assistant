# Live weather/search fix — 2026-12-13

Base HEAD `57eed2ec`. NOT pushed — SANNI approval pending.

## Problem
Live call transcript: SANNI asked "Mausam ka haal", Zaara replied
live search is something she cannot do and told him to ask in chat.
Wrong: chat already searches real-time facts, and the chat gate did
not even catch "mausam ka haal" (only fixed phrases matched).

## Fix
- **Live function tools** (`lib/live-tools.ts`): Gemini Live setup now
  declares `get_weather` + `search_web`. Live persona line: use the
  tools for weather/news/price/score/latest, ask city if unnamed,
  answer only from tool result, never "live search nahi kar sakti",
  honest fail + exact typed chat command. General/emotional/creative
  questions need no tool.
- **Weather** (`lib/weather.ts`): Open-Meteo geocoding + forecast,
  keyless/free. Temperature, condition in plain words, feels-like,
  humidity, rain chance, day max/min. Unknown city / dead upstream =
  honest ok:false, never invented temperature.
- **Server route** (`app/api/live-tools/route.ts`): executes tool
  calls; search uses the same real-source chain + `needsWebSearch`
  gate as chat; Tavily/Serper keys server-env only; per-IP rate
  limit; bounded args; unknown tool 400.
- **Call engine** (`lib/gemini-live.ts`, `lib/gemini-live-core.ts`):
  parses toolCall/toolCallCancellation, runs tool on server, returns
  toolResponse; cancelled (barge-in) results dropped; failure returns
  honest summary so the turn never hangs.
- **Chat persona EN+HI** (`lib/persona.ts`): weather/real-time search
  is a real power in chat and on Live call; ask city; source-backed;
  never invent.
- **Search gate** (`lib/search.ts`): any "mausam"/"मौसम" phrasing,
  "khabar kya", headline, temperature/garmi/thand kitni now trigger;
  score/price/latest unchanged.

## Verification
- `scripts/check-live-weather.mjs` 47/47; all 30 check scripts PASS
  (incl. UI-English); tsc clean; build PASS; smoke 60/60
  (6 routes × 10, all 200, local production).
- Local live test: POST /api/live-tools get_weather Patna →
  real Open-Meteo summary (17°C at test time); search_web with a
  non-real-time query → gate refusal summary, no search fired.
- Secret scan clean; no key anywhere (weather keyless, search keys
  server-env only). Persona warmth/voice/face/pricing untouched.

## Files
NEW: `lib/live-tools.ts`, `lib/weather.ts`,
`app/api/live-tools/route.ts`, `scripts/check-live-weather.mjs`,
`LIVE_WEATHER_FIX.md`.
CHANGED: `lib/gemini-live-core.ts`, `lib/gemini-live.ts`,
`lib/persona.ts`, `lib/search.ts`, `package.json`.

## Phone test after push
Live call: "Patna ka mausam batao" → tool se asli mausam boli me;
"mausam ka haal" → sheher poochegi phir batayegi; "aaj ki khabar
batao" / "aaj ka score batao" → search karke jawab; kahani/emotional
baat → bina search seedha jawab.

Pushed: commit 6b42163f (parent 57eed2ec), 2026-12-13. Browser-power local changes excluded (package.json browser-agent line held back locally, restored after push). Stamp rides next push.
