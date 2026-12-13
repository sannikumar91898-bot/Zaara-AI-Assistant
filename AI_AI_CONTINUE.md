# AI-to-AI Continue Batches (2026-12-14)

SANNI: "Unlimited karo jab tak chup na karway" — the 12-turn cap is
now a **batch** size, not a total limit.

## What changed

- One batch = 4/6/8/12 turns (chosen on the page, max 12 per batch).
- When a batch ends, the page pauses with three choices:
  - **Continue +N turns** — one more batch, transcript keeps growing.
  - **Keep going until I press Stop** — batch after batch automatically
    until Stop, an error, or the rate limit pauses it honestly.
  - **Finish** — end here; in Debate mode the judge vote opens.
- **Stop** during a run ends fetching + speech at once and lands in
  Finished, so the debate judge vote opens after Stop or Finish —
  however many batches ran.
- Settings (topic, languages, batch size, mode, voice, save) are
  snapshotted at Start; Continue always uses that same session.
- A new batch continues naturally — prompt says do not restart or
  greet again, and a batch ending is never a goodbye/closing. The
  closing argument only happens when a caller marks `finalTurn`.

## Quota honesty

- Every turn spends free AI quota. The page says so plainly before
  Start, with the exact server limit.
- Server rate limit: **60 turns per 10 minutes per connection**
  (`AI_CONVERSATION_RATE_LIMIT_TURNS`). Hitting it returns 429 with
  "Rate limit reached — the free AI quota needs a pause. Wait a
  little, then press Continue." The page pauses (transcript intact)
  instead of failing silently.
- Cost stays bounded on long runs: only the last 12 turns are sent
  as model context (`AI_CONVERSATION_CONTEXT_TURNS`), each reply is
  capped at 600 chars, one turn per request. The server validates
  the global turn index, bounded history length and speaker parity;
  a sanity bound (10,000) rejects absurd indexes.

## Files

- `lib/ai-conversation.ts` — batch/context/rate-limit constants,
  global turn index, bounded context validation, continue prompt.
- `app/api/ai-conversation/route.ts` — rate limit from constants,
  honest 429, `totalTurns`/`batchTurns`/`batchDone` response, GET
  limits.
- `app/ai-conversation/page.tsx` — phase machine
  (idle/running/paused/finished), Continue / Keep going / Finish,
  quota warning, live total-turn + batch line, judge vote after
  Stop/Finish, saved transcript updates across batches and on vote.
- `scripts/check-ai-conversation.mjs` — continue-batch behavioural
  tests (turn 12+, long-run context, parity, no-goodbye, final-only
  closing, quota UI, judge-after-stop).

## Phone test (after push)

Hard-refresh → AI-to-AI Conversation → topic "baarish", 12 turns,
Start → batch ends → **Continue +12 turns** (transcript grows past
12) → **Keep going until I press Stop** → Stop mid-batch (silence at
once). Then Debate mode → run 2 batches → Finish → judge vote.
