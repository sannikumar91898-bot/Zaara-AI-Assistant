# Voice Call — Realtime Build (2026-12-11)

SANNI reported live on his phone: in avatar video call mode Zaara
struggles to hear his voice, and replies come very late. He asked for
4 fixes, then added 5 more upgrades (2 overlap — built once each).
Total distinct pieces: **7**. All built locally, **nothing pushed**.

## What was slow / broken (root causes, found in code)

1. **Listening waited on the browser's own pause.** `startListening`
   used `continuous: false`, so Chrome ended the turn on its own
   silence timeout (often seconds), and `beginListening` only reacted
   to a final result — interim results were never even passed to the
   call loop, so the user saw nothing while speaking.
2. **Replies waited for the FULL text, twice over.** `attemptStreamReply`
   was built to stream but never sent `stream: true` — the route
   streams only when that flag is set — so every reply arrived as one
   JSON body. Then the call loop called `speak(fullText)`, which
   fetched the whole ElevenLabs audio before a word was heard.
3. **The empty placeholder burned the speak.** The in-call effect
   fired on the empty in-progress message (`speak("")` → false →
   `afterSpeech()` → listening restarted mid-stream) and marked its id
   spoken, so a streamed reply's finished message was then skipped.
   (Latent until fix 2 made streaming real — fixed together.)
4. **Mic check used a bare `{ audio: true }`** — no echo/noise
   handling, and no barge-in at all: while Zaara spoke, the mic was
   effectively deaf (phase-gated), so the user could never interrupt.

## The 7 pieces

### Fix 1 — Native instant Speech-to-Text (`lib/voice.ts`, `components/ChatBox.tsx`)
- `createRecognition` / `startListening` take `{ continuous: true }`
  for calls (composer dictation keeps one-shot `false`, untouched).
  `interimResults: true`, language from `VOICE_LANG[locale]`
  (hi-IN for Hindi, etc.). Results are now **aggregated** — every
  callback gets all final results joined + the current interim tail
  (the old code read only the last result, losing earlier phrases in
  a continuous session).
- `checkMicrophone` now requests
  `{ echoCancellation: true, noiseSuppression: true, autoGainControl: true }`
  on the getUserMedia probe stream.
- **Honest note:** those constraints apply to the probe stream.
  Chrome's SpeechRecognition captures through its own pipeline, not
  through getUserMedia — so the real echo protection is the barge-in
  watch + echo guard below, not these constraints. Both layers kept.
- Unsupported browser (no SpeechRecognition): same honest path as
  before — call opens, only listening stays off, mic button retries.

### Fix 2 — 1.2s fast silence trigger (`lib/voice.ts`, `components/ChatBox.tsx`)
- `CALL_SILENCE_MS = 1200`, `createSilenceTrigger(ms, onFire)` — one
  trigger per listening turn; every interim/final result restarts the
  countdown; when it fires, the transcript locks and goes through
  `send()`. A settled flag is the second lock (timer vs `onEnd`
  racing). Empty silence just listens again.
- `onEnd` with words in hand sends them instead of dropping them.

### Fix 3 — Sentence-by-sentence streaming voice (`lib/voice.ts`, `components/ChatBox.tsx`)
- **Found while wiring:** `attemptStreamReply` never sent
  `stream: true`, so the server never streamed. Now sent — typed
  chat gets the faster first token it was designed for, and call
  mode gets the deltas sentence TTS needs. Non-simple branches still
  answer JSON; that path is unchanged.
- New `SentenceSpeaker` (browser TTS only): `push()` feeds streamed
  text, complete sentences (`. ? ! ।`, decimal-safe via
  `extractCompleteSentences`) speak the moment they end; `finish()`
  flushes the tail; `onEnd` fires once when drained; `cancel()` stops
  everything and never fires `onEnd`. Registered centrally so
  `stopSpeaking()` cancels it like any other voice.
- **Why browser TTS, not ElevenLabs, for streaming:** one ElevenLabs
  call per sentence costs a network round trip (~0.5–2s) per sentence
  — that IS the delay SANNI reported. Browser speechSynthesis starts
  in ~50–200ms with no network. Full (non-streamed) replies still
  try ElevenLabs first via `speak()`.
- Wiring: `attemptStreamReply` takes `onDelta`/`onStreamEnd`
  (deltas that look like a JSON object are never fed to the speaker);
  `fetchReply` creates the speaker lazily on the first real delta and
  marks the message id in `streamSpokenRef`, so the in-call effect
  never re-speaks it whole. The speaker's `onEnd` is the ONLY resume
  path after a streamed reply. The in-call effect ignores empty
  (placeholder) messages — the bug in root cause 3.
- Stopped mid-stream: the speaker is cancelled with the request, the
  tail of a stopped reply is never spoken.

### Fix 4 — Clear listening feedback + mic behaviour (`components/ChatBox.tsx`)
- Live interim text under the status line while listening
  (`"…"`, `aria-live="polite"`), cleared when the turn sends.
- Pulsing mic rings (`animate-mic-wave`, same as the composer mic)
  on the call mic button — rendered ONLY while `callListening` is
  true, never a fake state.
- **Mic while she speaks:** a full pause would make barge-in
  impossible, so the mic stays in **watch mode** while she speaks —
  transcripts are never sent to chat, they only decide whether the
  user is interrupting (see Barge-in). This supersedes the original
  "pause/mute the mic" wording, deliberately: pause + barge-in
  cannot both be true.

### New 1 — Call-specific short persona prompt (`lib/persona.ts`, `lib/chat.ts`, `app/api/chat/route.ts`)
- Client sends `callMode: true` with the chat request (stream path
  AND JSON fallback path) only while a call is active.
- Server: `systemPromptFor(..., { callMode })` appends one line —
  reply in 1–2 short, natural, conversational sentences, like a real
  phone call; warm and loving as always, never dry. Applies to the
  base persona AND the kids persona. `detailed` is forced off for
  call turns, so a research-style answer never fights the short line.
  Text chat never sends the flag — full replies stay full.

### New 2 — Barge-in (interrupt support) (`lib/voice.ts`, `components/ChatBox.tsx`)
- While Zaara speaks (greeting, streamed sentences, full replies),
  a barge-in watch runs: recognition in watch mode, results checked
  by `shouldBargeIn(interim, spokenText)`.
  - Her own voice is echo: its words are a subset of the text being
    spoken, so they are ignored. One word interrupts only if it is a
    real interrupt word (`ruk`, `bas`, `stop`, `sun`… in either
    script) that she is NOT currently saying. Two+ words interrupt
    when at least 2 words are fresh and at least half are fresh.
  - A 500ms deaf window after TTS starts ignores startup transients.
- On interrupt: TTS + sentence speaker stop IMMEDIATELY, phase
  flips to listening, and the interrupting words seed the next turn
  (`transcriptPrefixRef`) so nothing the user said is lost; the 1.2s
  countdown starts at once, so a lone "ruk" is sent even if the user
  says nothing more.
- State-machine safety (found in review, fixed before testing):
  stale recognition sessions are ignored by handle identity
  (`callListenRef.current !== handle` → drop), so a superseded
  session can never inject text or restart listening in a loop.
  Speaker-off mid-stream resumes listening explicitly (the
  speaker's silent cancel never fires `onEnd`). Mic mute stops the
  watch; unmute during speaking restarts it.

### New 3 — Seamless video crossfade (`components/VideoAvatar.tsx`)
- **Already layered:** all 5 clips were already mounted stacked
  with an 800ms opacity dissolve. The real gap: a clip faded in the
  moment it became active, even while still buffering — a black
  circle on slow mobile data. Now a clip fades in ONLY after
  `onLoadedData` (first frame decoded); the photo underneath covers
  the gap. No mp4 clips exist in the repo yet (only `.gitkeep`) — the
  photo fallback is untouched and this costs nothing until SANNI
  uploads clips. No clip files invented.

## Files changed
`lib/voice.ts`, `lib/chat.ts`, `lib/persona.ts`,
`app/api/chat/route.ts`, `components/ChatBox.tsx`,
`components/VideoAvatar.tsx`, `VOICE_REALTIME_BUILD.md` (this note).

Untouched on purpose: the P0 800ms send→call guard (still in
`startCall`, line-checked), the `voice-unavailable` 503 path, persona
tone, pricing, avatar face, credentials.

## Verification (local, no keys, no real mic)
- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- Unit tests (compiled `lib/voice.ts` + `lib/persona.ts`, stubbed
  speechSynthesis, /tmp only): **32/32** — sentence splitting
  (incl. decimals, Devanagari danda, ellipsis), barge-in echo guard
  (9 cases), silence trigger (fires once, ~50ms after last activity
  at a 50ms setting; cancel prevents firing), SentenceSpeaker
  (sentences speak on arrival, tail waits, `finish()` speaks it,
  `onEnd` exactly once, cancel speaks nothing) — **8/8** persona
  tests (call line present only with `callMode`, both scripts, kids
  too, text chat clean).
- **10x smoke: 10 rounds × 6 routes** (`/chat`, `/settings`,
  `/workers`, `/browser`, `/connectors`, `/profile`) — **60/60 200**,
  slowest 167ms (round 1, cold), then ≤25ms.
- Targeted (local prod server): `POST /api/voice` (no key) → **503
  `voice-unavailable`** (P0 behaviour intact); `POST /api/chat`
  with `callMode: true` (+ `stream: true`) → **200**, honest offline
  reply (no keys here); built chat chunk contains `callMode`.
- Test servers stopped afterwards; temp test files kept only in
  `/tmp/voice-test/` (test.ts, test-persona.ts, tsconfig.json).

## Honest limits — needs SANNI's phone test
- **Real mic in a noisy room:** echoCancellation/noiseSuppression
  and the echo guard are code-verified only. On a loud speakerphone
  her voice can still be mis-recognised into fresh-looking words and
  trip barge-in; headphones make it near-perfect.
- **Real Hindi STT accuracy + 1.2s feel:** the trigger fires 1.2s
  after the LAST recognition result — if Chrome's interim results
  lag, the felt delay is longer. Only a real phone call shows it.
- **Real TTS latency:** first-sentence speech is browser TTS
  (instant start); ElevenLabs voice quality in calls is unchanged
  for full replies. If SANNI wants the ElevenLabs voice for
  streaming too, that is a per-sentence API call — slower, and it
  spends free quota per sentence.
- **Safari/Firefox:** SpeechRecognition is webkit-prefixed and
  limited/absent there — the honest fallback (call opens, listening
  off, mic button retries) is the behaviour; real Safari behaviour
  untested.
- **Short call replies:** the prompt line is unit-verified, but no
  live LLM reply was observed (no provider keys in this environment)
  — first real call must confirm replies actually come back in 1–2
  sentences.
- **Avatar video crossfade:** no clips exist, so the fade-in-after-
  load path is code-verified only; needs clips uploaded + a real
  state switch (listening → speaking) on the phone.
