# NASA API Integration — Build Note (2026-12-13)

SANNI got his own NASA developer key from api.nasa.gov. Zaara now
uses it server-side for live space data. **The key itself is never
in this repo, never in chat, never logged, never sent to the
browser.** SANNI adds it himself in Vercel:

- Vercel → Zaara project → Settings → Environment Variables
- Name: `NASA_API_KEY` — Value: the key from his NASA email
- Then redeploy (or wait for the next push deploy).

## What was built

- `lib/nasa.ts` (server only) — command detection (Hindi + English),
  upstream fetch with in-memory cache, quota guard, sanitised
  errors, warm honest reply formatting with NASA source links and
  the Sanni Thakur research credit.
- Chat commands (deterministic router in `app/api/chat/route.ts`,
  before the model; explanation asks like "asteroid kya hota hai"
  still go to the model):
  - "aaj ki NASA photo" / APOD → Astronomy Picture of the Day,
    title, explanation, photo/HD link, photo credit.
  - "asteroid paas aa raha hai" / NeoWs → today's tracked asteroids,
    closest first, distance/size/speed, JPL links, calm framing —
    list membership is not danger. Kids mode: extra gentle.
  - "space weather" / DONKI → last 7 days of NASA space-weather
    notes, shortened, no-danger-to-people line.
  - "earth events" / EONET → open natural events from satellites.
    EONET is public; the key is NOT sent there.
- `GET /api/nasa` → door state only `{ configured: boolean, kinds }`.
  `GET /api/nasa?kind=apod|neows|donki|eonet` → live data JSON,
  rate-limited per IP (20/min), honest 503 when no key, 502 on
  upstream failure. The key is never in any response.
- `/api/health` → `doors.nasaConfigured` boolean only.
- Persona guidance (EN + HI): key never shown/logged/asked in chat;
  missing key → tell SANNI to add `NASA_API_KEY` in Vercel himself;
  never invent a photo/asteroid/flare/event; candidate ≠ discovery.

## Rate-limit respect

NASA allows 1,000 requests/hour per key. Replies cache in memory
(APOD 6h, NeoWs 3h, DONKI/EONET 1h); `X-RateLimit-Remaining` is
tracked and stale cache is served when quota runs low; HTTP 429
gets an honest "try later" (or the cached copy). Cached replies
say so plainly.

## Honest limits

- Without `NASA_API_KEY` in Vercel, APOD/NeoWs/DONKI replies say
  exactly that and how SANNI adds it. EONET works without a key.
- APOD explanation is NASA's English text, shortened — Zaara does
  not fake a translation of it in the deterministic reply.
- Asteroid/space-weather data is NASA's; Zaara adds calm framing,
  never a danger announcement or a discovery claim.

## Verification (2026-12-13, local, no real key used)

- `scripts/check-nasa.mjs` 30/30 (mocked fetch: detection, no-key
  honesty, key absent from reply/error/EONET URL, cache single
  upstream call, 429/network honesty, kids calm, ChatBox clean).
- All 27 check scripts PASS (incl. mobile-audit 30/30 — the
  unpushed mobile audit fix is preserved untouched).
- tsc clean, UI-English PASS, build PASS, smoke 60/60.
- Local server: `/api/nasa` → `configured:false`;
  `/api/nasa?kind=apod` → honest 503 noKey; `/api/health` →
  `nasaConfigured:false`. Secret scan clean.

## Push recommendation

Push together with the pending mobile audit fix in one commit
(no file overlap except `package.json` script entries and
`lib/persona.ts` guidance lines). After push + SANNI adds
`NASA_API_KEY` in Vercel + redeploy, phone tests:
"aaj ki NASA photo dikhao", "asteroid paas aa raha hai",
"space weather", "earth events".


Pushed: commit 7fbf9605 (parent 30fc42cf), 2026-12-13. Stamp rides next push.
