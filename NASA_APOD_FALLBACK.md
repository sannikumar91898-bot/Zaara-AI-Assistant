# NASA APOD Fallback Fix (2026-12-13)

## Problem
Live routing was fixed and the NASA handler answered, but
api.nasa.gov APOD upstream returned 503 / timed out, so Zaara could
only reply with an honest failure. One flaky upstream = no photo.

## Fix (`lib/nasa.ts`, checks in `scripts/check-nasa.mjs`)
- **Retry with backoff:** transient failure (network error, timeout,
  HTTP 502/503/504) is retried — APOD 3 tries with a 20s timeout,
  other NASA doors 2 tries / 12s. Backoff 400ms, then 1200ms.
  HTTP 429 and other 4xx are never retried (quota/permission answers
  do not change in a second).
- **Second APOD door:** if api.nasa.gov still fails, Zaara reads the
  public NASA feed `https://science.nasa.gov/wp-json/wp/v2/apod-basic`
  (the endpoint NASA itself announced as the APOD API successor).
  No API key is needed there and none is sent. The payload (array,
  newest first; HTML in explanation/credit; `url` = article page,
  `hdurl` = image) is normalised to the api.nasa.gov APOD shape:
  HTML stripped, "Explanation:" prefix and "Tomorrow's picture"
  tail removed, photo = hdurl, full-page permalink shown, credit in
  plain text. Source line names science.nasa.gov.
- **Stale cache fallback:** if every door is down but an earlier real
  NASA copy is in memory (even past its TTL), that copy is served
  and the reply says it was fetched earlier. Applies to all kinds.
- **Honest fail preserved:** both doors down + no cache = plain
  failure naming both upstreams, "andaza nahi lagaungi", nothing
  invented. Garbage/empty fallback payload normalises to null.
- **Key safety unchanged:** NASA_API_KEY is read server-side from
  Vercel env only, sent only to api.nasa.gov, never to
  science.nasa.gov, never logged, never in a reply or error
  (errors sanitised). No-key behaviour unchanged (honest Vercel
  guidance, never ask in chat).

## Verification
- `node scripts/check-nasa.mjs` — 56/56 (mocked fetch, no real key):
  503-retry-then-success, backoff 400→1200, 503→fallback success,
  timeout→fallback, fallback URL/reply carry no key, HTML stripped,
  both-down honest fail, stale cache served + marked, garbage null.
- tsc clean, build PASS, UI-English PASS, smoke 60/60, secret scan clean.

## Status
Local only, NOT pushed — waiting SANNI approval:
"Haan, NASA APOD fallback push karo" (base HEAD 3e64da50).
Phone test after push: hard-refresh, "aaj ki NASA photo dikhao"
→ real APOD title + photo even if api.nasa.gov is down.

Pushed: commit 131e3c71 (parent 3e64da50), 2026-12-13. Stamp rides next push.
