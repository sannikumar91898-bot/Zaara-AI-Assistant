# P0 Fixes — QA Audit 78/100 → Flagship (2026-12-11)

Independent QA audit scored the app **78/100**. Local-first model, English UI,
Share modal and Zaara's persona passed 10/10. These 3 P0 blockers were the gap
to 90+. All fixed locally, verified 10x. **Nothing pushed yet.**

## P0-1 — Voice entry & /api/voice 502

### Root causes (found in code, not assumed)

1. **Send opening the call UI — real mechanism found.** `send()` never calls
   `startCall()` (verified by grep: only two call sites, both explicit
   buttons). The real bug is the composer button morph: the Send (↑) and
   Call buttons occupy the SAME slot — empty input shows the blue Call
   button, typed text swaps in Send. Sending clears the input, the Send
   button unmounts and the Call button mounts in its exact place. On
   mobile the tap's click can land on the newly mounted Call button
   (tap retargeting / double-tap), opening the full-screen
   "Talking with Zaara" UI right after a text send.
2. **/api/voice 502 — cause classified.** The route answered 502 for EVERY
   upstream failure. The likely live cause is an ElevenLabs 401 (bad or
   expired key) or 429 (free ~10k chars/month quota exhausted) — both
   were flattened into 502. (No key at all answers 503, so a 502 means a
   key IS set and upstream rejected it. The key itself lives in Vercel
   env and cannot be checked from here.)
3. **"Back to typing" residual — one real leak.** The overlay itself
   unmounts cleanly with `inCall` (`{inCall && (...)}`, plus
   `document.exitFullscreen()` in `endCall`). But `avatarFullscreen`
   state was never reset, so the next call showed the wrong
   (exit-fullscreen) icon — stale call chrome surviving the exit.

### Fixes

- `components/ChatBox.tsx`
  - New `lastSendAtRef`: `send()` stamps it; `startCall()` ignores any
    open within 800ms of a send. A real call tap never follows a send
    that fast. Voice UI now opens ONLY on an explicit Mic/Call tap.
  - `startCall`: when `speak()` returns false (no ElevenLabs AND no
    browser TTS), the call caption shows the clean English
    `chat.voiceUnavailable` message instead of a greeting that never
    speaks. The call still works (listening + captions) — it is just
    silent, never a broken screen.
  - `endCall`: now resets `setAvatarFullscreen(false)` — no residual
    call chrome after "Back to typing".
- `app/api/voice/route.ts`: upstream failures classified — 401
  (bad/expired key) → 503 `voice-unavailable`/`bad-key`; 429 (quota) →
  503 `voice-unavailable`/`quota`; only genuine network failure or
  upstream 5xx still answers 502. The client (`lib/voice.ts`) already
  falls back to browser TTS on any non-OK answer, so voice now
  degrades gracefully instead of showing a broken call UI.
- `locales/{en,hi,bn,ta,te,mr,gu,pa}.json`: new `chat.voiceUnavailable`
  key in all 8 (97 chat keys each, parity kept). English string
  everywhere (UI chrome is English-only; `ce()` resolves English).

## P0-2 — Avatar video filenames with spaces

### What the audit got right, and what it didn't

- **Right:** `components/VideoAvatar.tsx` referenced
  `/avatar/videos/idle%20.mp4`, `hair%20.mp4`, `listening%20.mp4`,
  `thinking%20.mp4`, `talking%20.mp4` — spaces in filenames.
- **Wrong / unverifiable:** no such files exist anywhere checkable.
  `public/avatar/videos/` locally holds only `.gitkeep`, and the GitHub
  snapshot sync record lists only `.gitkeep` under that path — no mp4
  has ever ridden a snapshot push (binaries can't). The 2026-12-07 code
  comment claimed the files live on GitHub with spaces, but that could
  not be verified from this environment (no live browser in this agent,
  no git repo locally). So there was **no binary file to rename** — and
  renaming references alone while spaced files (if any) still sit on
  GitHub would have broken the currently-working clips. That is exactly
  what the task forbade ("don't fake the rename").

### Fix (safe under both possibilities)

- `components/VideoAvatar.tsx`: canonical URLs are now the clean names
  (`idle.mp4`, `hair.mp4`, `listening.mp4`, `thinking.mp4`,
  `talking.mp4`). A one-step legacy fallback retries a clip once under
  its old spaced name if the clean name 404s — so already-uploaded
  spaced clips keep playing until they are re-uploaded clean, and
  clean uploads play first. Photo underneath still covers any missing
  clip, so the screen is never black.
- **Separate step still needed (flagged, not faked):** if the clips DO
  exist on GitHub with spaces in their names, SANNI (or the parent
  agent with a browser/git) must rename them on GitHub web to the
  clean names. Binary renames cannot ride the text-only snapshot push,
  and no mp4 is in this push at all.

## P0-3 — Photo-to-video (fal.ai) + loading/error states

### Verified complete in current local code — no missing piece found

The round-3 fix (avatar trigger + photo persistence) is already in
these files and was re-verified end to end, not assumed:

- **Trigger:** `send()` in `ChatBox.tsx` — attached photo OR
  `resolveFalPhoto` (last photo in chat / saved copy) + `detectFalIntent`
  (video/avatar/animate nouns) → `runFalGeneration`. Server guard in
  `app/api/chat/route.ts` (`fal-photo-needed` / `fal-no-key` / submit)
  catches anything the client missed.
- **Loading:** both `runFalGeneration` and `pollFalJob` post a progress
  message while the job polls, and `thinking` stays true so the
  "Zaara is thinking…" dots show. English progress text now literally
  reads "⏳ Creating video from your photo…" (audit wording).
- **Render:** `components/Message.tsx` renders `<video controls>` +
  Download link from `message.video`.
- **Honest errors:** `lib/fal.ts` classifies failures (credits / bad
  key / content-refused / validation / network) and the client shows
  the server's sanitised reason — no generic line reintroduced.

### One wording change only

- `components/ChatBox.tsx` (×2): English video progress text
  "Making a video…" → "Creating video from your photo…".

## Files changed

- `components/ChatBox.tsx` — send→call guard, voice-unavailable
  caption, endCall fullscreen reset, "Creating video…" wording
- `app/api/voice/route.ts` — 401/429 → 503 classification
- `components/VideoAvatar.tsx` — clean video names + legacy fallback
- `locales/{en,hi,bn,ta,te,mr,gu,pa}.json` — `chat.voiceUnavailable`
- `P0_FIXES.md` (this note)

Not touched (round-3 agent's area, as ordered): `lib/fal-intent.ts`,
`lib/memory.ts`, `lib/db/chat.ts`, `lib/config.ts`.

## Verification

- `npx tsc --noEmit`: **0 errors** (the new locale key initially
  failed type-check until added to all 8 locales — fixed, 97 chat keys
  each, parity kept)
- `npm run build`: **PASS**
- `npm run check:ui-english`: **PASS**
- Built-chunk checks: "Creating video from your photo", "Voice is
  temporarily unavailable", `/avatar/videos/idle.mp4` all present in
  the served chat chunk
- **10x smoke test: 10 rounds × 6 routes
  (`/chat`, `/settings`, `/workers`, `/browser`, `/connectors`,
  `/profile`) — 200 in all 60 checks. Slowest 146ms (round 1, cold).**
- Targeted (local prod server, no keys in this environment):
  - `GET /api/voice` → 200; `POST /api/voice` (no key) → **503
    `voice-unavailable`** (not 502 — the honest no-key answer)
  - `POST /api/chat` "mera avatar banao" + photo → **`fal-no-key`**
    (guard fired, not an LLM text reply)
  - `POST /api/chat` "meri is photo se video banao" + photo →
    **`fal-no-key`**
  - `POST /api/chat` "video banao" (no photo) → **`fal-photo-needed`**
  - `POST /api/chat` "meri photo kaisi hai" + photo → honest offline
    reply, NOT fal; plain "namaste zaara" → honest offline reply
  - `GET /avatar/videos/idle.mp4` and `idle%20.mp4` → **404** (no clip
    files exist in this build — photo fallback covers it, as designed)
- Test servers stopped afterwards.

## Honest limits — needs SANNI's phone test

- Real voice call (Mic/Call button, greeting voice, "Back to typing"
  cleanliness) — the send→call guard is code-verified; a real phone
  tap test is still needed.
- Real ElevenLabs audio — needs the Vercel `ELEVENLABS_API_KEY` to be
  valid and in quota; if it 401s/429s live, the route now answers 503
  and the browser voice takes over. A bad key still needs SANNI to
  replace it in Vercel — code cannot fix a bad key.
- Real fal.ai video generation — no key here; first live test needs
  SANNI's photo + "video banao" / "avatar banao" after push.
- Real avatar video playback — no mp4 clips exist in the repo; SANNI
  must generate/upload them with clean names (`idle.mp4` etc.).
- GitHub spaced-name clips (if they exist) still need renaming on
  GitHub web — binary step, cannot ride this push.
