# fal.ai Image + Video Generation — Build Note

Local only, 2026-12-10 ~22:40 IST. **Nothing pushed, nothing deployed.**
SANNI made a fal.ai account and will put the key in Vercel env himself.
No key exists anywhere in this repo or conversation — only the
placeholder `YOUR_API_KEY` from his pasted snippet.

## What was built

1. **Image upload in the chat box** — already existed and was kept:
   the "+" menu "Photo upload" picks a photo, downscales it to a
   small JPEG, shows a preview chip above the composer, and sends it
   with the message. Added: a **10 MB cap** with an honest refusal
   ("Photo 10 MB se badi hai — chhoti photo bhejo") instead of a
   hanging upload.
2. **fal.ai client, server-side only** — `lib/fal.ts` uses exactly
   SANNI's pasted pattern: `@fal-ai/client`, `fal.subscribe` semantics
   via the queue API (`fal.queue.submit` → poll `fal.queue.status` →
   `fal.queue.result`), key from env `FAL_KEY` (fallback `FAL_API_KEY`).
   The key is read only on the server, never sent to the browser,
   never logged, never stored in any file. No key → honest 503:
   "fal.ai ki key nahi mili — Vercel env me FAL_KEY daalo".
3. **Image from your own photo** — `fal-ai/pulid`: prompt +
   `reference_images: [{ image_url }]` (the uploaded photo as a data
   URI), `num_images: 1`, `id_scale: 0.8`. The prompt is prefixed with
   "The same person as in the reference photo" so the model keeps the
   uploader's own face. Output: `images[0].url`.
4. **Video from your own photo** — `fal-ai/wan/v2.2-5b/image-to-video`:
   `image_url` + prompt, `num_frames: 81` (~5s), 24fps, 720p.
   Output: `video.url`. The old `fal-ai/wan/turbo/image-to-video` is
   **deprecated** — deliberately not used.
5. **Chat integration** — `lib/fal-intent.ts` detects
   "meri is photo se video banao" (photo attached + generation words;
   a question like "meri photo kaisi hai" never triggers it; video
   wins when both nouns appear). `ChatBox.send()` runs the fal flow
   instead of the normal chat reply: POST `/api/fal` submits to the
   queue and returns a `request_id` at once, then polls
   GET `/api/fal?request_id=…` every 5s (max ~5 min) with an honest
   "ban raha hai…" progress message. The result appears in chat as an
   image/video with a download link. Stop cancels the polling for
   real. No fake image, ever.
6. **Video rendering** — `ChatMessage.video` (new field in
   `lib/types.ts`); `components/Message.tsx` renders an assistant
   video with `<video controls>` + download link, same style as images.
7. **Safety copy** — progress message, result caption and a hint under
   the pending-photo chip all say: only your OWN photo
   ("Sirf apni khud ki photo se banega — fal.ai credits tumhare
   account se katenge"). No face-swap of other people, no
   celebrity/politician faces, no deceptive media of anyone else.
   No voice cloning, no payments — fal.ai bills per generation on
   SANNI's own account.

## Files changed / created

- `lib/config.ts` — `FAL_CONFIG` (endpoint IDs, caps, poll settings).
- `lib/fal-intent.ts` (new) — pure intent detection, client + server safe.
- `lib/fal.ts` (new) — server-only fal client (submit + status).
- `app/api/fal/route.ts` (new) — POST submit (202), GET status poll.
- `lib/types.ts` — `ChatMessage.video`.
- `components/Message.tsx` — assistant video block.
- `components/ChatBox.tsx` — MINIMAL changes only: fal import, 10 MB
  photo cap, `runFalGeneration` + hookup in `send()`, own-photo hint
  under the pending-photo chip. `app/api/chat/route.ts` NOT touched
  (the Menu/Automation/Speed batch was pushing it at the same time).
- `package.json` + `package-lock.json` — `@fal-ai/client` 1.11.0 added.

## Model IDs — how verified

- `fal-ai/pulid`: fal.ai model page + skill docs — input `prompt` (required),
  `reference_images` (required, ideally 4, list of `{image_url}`),
  `id_scale` default 0.8, `num_images`. Output `images[]`.
- `fal-ai/wan/v2.2-5b/image-to-video`: fal.ai API docs — input
  `image_url` + `prompt` (required), `num_frames` 17–161 (default 81),
  `frames_per_second`. Output `video` file. "Up to 5 seconds of video
  720p at 24FPS".
- `fal-ai/flux-pulid` (PuLID Flux, image-to-image) is recorded in
  `FAL_CONFIG.altImageEndpoint` as the fallback if PuLID ever stops;
  not wired in.
- Client: `@fal-ai/client` 1.11.0 — `fal.config({credentials})`,
  `fal.queue.submit/status/result` signatures checked against the
  installed package's own `.d.ts` files.

## Verification (local)

- `npx tsc --noEmit --incremental false`: **0 errors**.
- `npm run build`: **PASS**.
- Intent checks (node, 9 cases): **9/9 pass** — "meri is photo se
  video banao" → video, "meri photo se ek achhi image banao" →
  image, "meri photo kaisi hai" → null, Devanagari too.
- Prod-server smoke test (no key set, as expected here):
  - POST `/api/fal` valid shape → **503** with the honest Hindi
    no-key message (`noKey: true`).
  - POST bad kind → **400**; POST no image → **400**;
    GET no params → **400**.
  - `/chat` → **200**.

## What SANNI must do (his side only)

1. Vercel dashboard → Zaara project → Environment Variables → add
   **`FAL_KEY`** = his fal.ai API key → Redeploy. (Never paste the
   key in chat.)
2. fal.ai billing is on his account — each image/video costs fal.ai
   credits; Zaara shows the cost note in the chat hint.

## Honest limits — NOT live-verified

- **No real generation has run** — there is no key in this
  environment, so PuLID/Wan outputs, queue timing and the poll loop
  against live fal.ai are all untested. First live test needs
  SANNI's key in Vercel + a real photo + "meri is photo se video
  banao".
- Client poll loop, progress message and video rendering are
  implemented but only smoke-tested via the missing-key path, not
  with a real completed job.
- Text-only "video banao" with NO photo attached — FIXED in the
  "Video trigger fix" section below (2026-12-10 ~23:00 IST): the
  client now asks for the photo, and the server guard in
  `/api/chat` returns the "photo bhejo" reply instead of a normal
  chat answer.
- The Menu/Automation/Speed push finished while this was built
  (sync record now 47 entries, latest `a7a00f3b`); this batch's
  files are local-only and ride on the next push. `ChatBox.tsx`
  locally already contains that batch's menu fix plus these fal
  changes — no conflict, but the next push should verify the file
  hashes again.

## Video trigger fix — 2026-12-10 ~22:57 IST (local only, NOT pushed)

SANNI tested live: he uploaded his own photo in Zaara chat and asked
for a video, but Zaara replied in text "main video toh nahi bana sakti
na, mere paas waisi koi power nahi hai... par image bana deti hun" —
the fal.ai image-to-video route never fired.

### Root causes found (all three real, all fixed)

1. **Persona never mentioned video.** `lib/persona.ts` said only "You
   can also create images... never say you cannot create images" — so
   any LLM fallback reply knew about images but believed video was
   impossible. The exact words SANNI got match this line.
2. **Photo and request arrive in separate messages.** The client
   trigger needed the photo AND the words in the SAME `send()` —
   but people upload the photo, hit send ("Ye photo dekho"), and
   only then type "video banao". That follow-up message has no
   attachment, so the trigger missed and the LLM answered instead.
3. **Intent wording gaps.** `detectFalIntent` required a verb token
   from a short list — "banane", "banake", "banana", "banaunga",
   "chahiye", "kar do" all missed, so "is photo se video banane"
   matched nothing. A bare "is photo ka video" (no verb) missed too.
4. **No server backstop.** `toApiTurns` drops the image, so
   `/api/chat` never saw the photo at all — the server could not
   route a missed video request to fal.ai either.

### What changed

- `lib/fal-intent.ts` — verbs widened (banane/banake/banana/
  banaunga/chahiye/kar do/karna/karne...), nouns + "motion"/"vdo",
  bare-video rule ("is photo ka video" fires when the photo is named
  and it is not a question), question veto (a question word next to a
  soft verb — "kaisa banega batao" — asks, it does not order; a
  direct order like "banao"/"bana do" always wins), and a "pack"
  guard ("Reel pack banao" goes to the content-pack branch, never
  to fal). Intent tests: **30/30 pass** (incl. SANNI's exact
  phrasing, Devanagari, and negatives like "meri photo kaisi hai",
  "ye video kaisa hai", "video upload karo youtube par").
- `lib/persona.ts` (EN + HI) — Zaara now knows she CAN make images
  AND videos from the user's own uploaded photo via fal.ai; video
  takes a little while; only ever from the user's own photo.
- `components/ChatBox.tsx` — `lastPhotoInSession()`: the trigger now
  uses this message's attachment OR the last photo already in the
  chat, so "photo bhejo, phir video banao" works across turns.
  Text-only "video banao" with NO photo anywhere gets a local
  "photo bhejo" reply instead of a normal chat answer. Kids mode
  never runs fal generation. The poll loop is now the shared
  `pollFalUntilDone()` helper; new `pollFalJob()` polls a job the
  server already submitted. The composer hint also shows when the
  photo came from an earlier turn.
- `lib/chat.ts` — `sendChat` takes `attachedImage` (sent ONLY when
  the last message asks to make an image/video from a photo) and
  returns `fal: { kind, requestId }` from the server.
- `app/api/chat/route.ts` — server-side guard, placed BEFORE the
  image branch: a video/image request WITH an attached photo is
  submitted to fal.ai directly and returns `fal: { kind, requestId }`
  for the client to poll; without a photo it returns the "photo
  bhejo" reply; without a key the honest no-key reply. Kids mode
  is excluded. Content packs never reach it (pack guard in the
  intent function).

### Verification (local, 2026-12-10 ~23:00 IST)

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**.
- Intent tests: **30/30 pass** (compiled `fal-intent.ts` standalone).
- Local prod server smoke test:
  - `/chat` → 200; built chat chunk contains the new client code.
  - `/api/fal` GET no params → 400 honest.
  - `/api/chat` "meri is photo se video banao" + attachedImage, no
    key → `fal-no-key` honest message (guard fired — previously this
    went to the LLM, which said she cannot make videos).
  - `/api/chat` video with NO photo → `fal-photo-needed`, the
    "photo bhejo" reply.
  - `/api/chat` "aaj ka Reel pack banao" → content pack, NOT fal.
  - `/api/chat` plain "namaste zaara" → honest offline reply.
  - Test server stopped afterwards.

### Honest limits — NOT live-verified

- **No real generation has run here** — no fal.ai key in this
  environment, so PuLID/Wan outputs and the live poll loop are still
  untested. First live test after push needs SANNI's real photo in
  Zaara chat + "video banao" (his `FAL_KEY` is already in Vercel).
- SANNI's phone may also have had the OLD JS chunk cached when he
  tested at ~22:57 IST (fal build only went live ~22:50) — after
  this push he should hard-refresh / reopen the chat before
  re-testing, or the old code will answer again.
- Files changed in this fix: `lib/fal-intent.ts`, `lib/persona.ts`,
  `lib/chat.ts`, `app/api/chat/route.ts`, `components/ChatBox.tsx`,
  this note. Nothing pushed — SANNI approves the push separately.

## Push record
- Pushed to GitHub `sannikumar91898-bot/zaara-ai-assistant` (main) at commit `6625935e7c263d7ed6c27ad6546ec5b36b2332ba` (parent `a7a00f3b`), 2026-12-10 ~22:44 IST, SANNI-approved. Files pushed: lib/config.ts, lib/fal-intent.ts, lib/fal.ts, app/api/fal/route.ts, lib/types.ts, components/Message.tsx, components/ChatBox.tsx, package.json, package-lock.json, FAL_AI_BUILD.md. Remote blob-hash check 7/7 MATCH. Vercel auto-redeploys from main (~2 min). Live generation still needs SANNI to add `FAL_KEY` in Vercel env himself and redeploy.

- Video trigger fix pushed to GitHub `sannikumar91898-bot/zaara-ai-assistant` (main) at commit `4c086d2bd10b743ed9df2f73ed90f52bd55a0422` (parent `6625935e`), 2026-12-10 ~23:09 IST, SANNI-approved. Files pushed: lib/fal-intent.ts, lib/persona.ts, components/ChatBox.tsx, lib/chat.ts, app/api/chat/route.ts, FAL_AI_BUILD.md. Remote SHA-256 check 6/6 MATCH. Vercel auto-redeploys from main (~2 min). SANNI must hard-refresh/reopen the chat on his phone before re-testing, or the old JS chunk will answer again.

## Live failure round 2 — 2026-12-11 ~07:17 IST (SANNI's phone screenshots)

SANNI sent 4 screenshots: (1–2) Zaara chat — "Video generate karo" still
answered "main video toh nahi bana sakti na..."; a second attempt with his
photo failed with "Maaf karo, ye abhi ban nahi paya — dobara koshish karo.";
an Instagram reel link failed with "page is too big to read (over ~500KB)".
(3–4) ChatGPT's "+" menu (Camera / Photos / Files / Plugins / Think harder)
as the reference for Zaara's attach menu.

### What the screenshots actually prove (diagnosis, checked in code)

1. **The old "video nahi bana sakti" line does NOT exist in code any
   more.** Repo-wide grep for "nahi bana sakti" / "power nahi hai" /
   "cannot make" finds only the persona line saying she CAN make
   videos, plus code comments describing the old bug. The replies in
   the screenshots match the PRE-fix server exactly (no guard →
   wantsImage failure + LLM refusal). The fix (commit `4c086d2b`) was
   pushed 2026-12-10 ~23:09 IST and live-verified working at ~23:13
   IST — so the conversation in the screenshots predates the fix (or
   his phone served a cached JS chunk). No code change can fix a stale
   conversation: the definitive re-test must be a FRESH "Nayi chat"
   after hard-refresh/reopen. If the old line EVER appears in a fresh
   chat after this push, that means the Vercel deploy did not stick
   and the deployment status must be checked — it cannot come from
   the current code.
2. **The "ban nahi paya" failure was opaque by design — and that hid
   the real cause.** Three real holes, all found in code:
   - `getFalJob` only checked for COMPLETED; any other queue state
     looked like "processing" forever.
   - The route (`/api/fal` POST + GET) and the chat-route guard
     replaced every fal.ai error with the same generic line, and the
     client only showed the server's reason for 503 (no key).
   - `handlePhotoFile` fell back to the RAW multi-MB data URL when
     downscaling failed — past the server's 1M-char cap, so the
     request was rejected and the user saw only the generic line.
   - Verified against fal.ai docs 2026-12-11: a base64 data URI IS a
     supported `image_url` input ("publicly accessible or base64 data
     URI"), so NO storage-upload step is needed. The data URI itself
     was never the problem.
   - The exact fal-side cause of SANNI's attempt (credits? bad key?
     model refusal?) cannot be known without a key or server logs —
     which is exactly why the transparency fix below exists: the NEXT
     failure will say its reason on the phone itself.
3. **Instagram was never a size problem.** Instagram serves a huge
   login-walled page to any server fetch; the 500KB cap just fired
   first and blamed the size. Instagram's oEmbed also needs a
   Facebook app token, which Zaara does not have — so there is no
   real server-side way to read a reel. The reply now says that.

### Files changed in this round

- `lib/fal.ts` — `FalErrorCode` + `classifyFalError()` (credits /
  bad-key / content-refused / validation / network / image-too-large
  …) + `falReasonText()` (plain Hindi/English reasons); `getFalJob`
  now fails fast on a FAILED queue job with the classified reason;
  submit failures carry `{ code, detail }`; detail is sanitised (no
  keys, no UUIDs, max 160 chars). Data-URI input confirmed supported
  per fal.ai docs — documented in the file header.
- `app/api/fal/route.ts` — POST failures and GET `failed` now return
  the real Hindi reason + `code` instead of the generic line.
- `app/api/chat/route.ts` — guard submit-failure reply uses the real
  reason; browse branch answers Instagram links with a dedicated
  reply (no "send the link again" — retrying a login wall never helps).
- `lib/browse.ts` — Instagram hosts return early with an `INSTAGRAM:`
  error explaining the login wall and pointing at the Chrome
  extension / "Browser me kholo".
- `components/ChatBox.tsx` — Camera option in the "+" menu
  (`capture="environment"`, new `chat.takePhoto` key); photo
  downscale retries at 768px and then REFUSES honestly instead of
  storing a raw multi-MB data URL; submit failures now show the
  server's reason for any status, not just 503. No fake Plugins /
  Think-harder entries added — only things that really work.
- `locales/{en,hi,bn,ta,te,mr,gu,pa}.json` — `chat.takePhoto` key
  (all 8 files, 83 chat keys each, parity kept).
- This note.

### Verification (local, 2026-12-11)

- `npx tsc --noEmit`: 0 errors. `npm run build`: PASS.
- Unit checks (compiled `fal-intent.ts` + `lib/fal.ts` standalone):
  9/9 pass — SANNI's exact phrasings ("Video generate karo", long
  video ask) → "video"; "meri photo kaisi hai" → null; "Reel pack
  banao" → null; classifier 402 → credits, 401 → bad-key, policy →
  content-refused, fetch failed → network; long-token sanitisation
  verified ("bad key [key]").
- Local prod-server smoke test (no key, as expected):
  - `/chat` → 200; built chat chunk contains the Camera input.
  - POST `/api/fal` (video + tiny test image) → 503 honest no-key.
  - GET `/api/fal?request_id=x&kind=video` → 503 honest no-key.
  - POST `/api/chat` "Video generate karo" (no photo) →
    `fal-photo-needed` — the guard fires, NOT the LLM refusal.
  - POST `/api/chat` Instagram reel link → dedicated Instagram
    reply (login wall, no "too big", no "dobara bhej").
  - POST `/api/chat` video + tiny attached photo, no key →
    `fal-no-key` honest message.
  - POST `/api/chat` "Namaste Zaara" → honest offline reply.
  - Test server stopped afterwards.

### Honest limits — NOT live-verified

- **No real generation has run here** — no fal.ai key in this
  environment, so PuLID/Wan outputs and the live poll loop are still
  untested. First live test after push needs SANNI's real photo in a
  FRESH Zaara chat (Nayi chat, hard refresh) + "video banao" (his
  `FAL_KEY` is already in Vercel). If that attempt fails, Zaara will
  now SAY the reason (credits? key? model refusal?) instead of the
  generic line.
- Files changed in this round: `lib/fal.ts`, `app/api/fal/route.ts`,
  `app/api/chat/route.ts`, `lib/browse.ts`, `components/ChatBox.tsx`,
  `locales/*.json` (8 files), this note. Nothing pushed — SANNI
  approves the push separately.

## Pushed — 2026-12-11 ~08:30 IST
Live failure round 2 fix (error transparency + Camera option + Instagram login-wall reply) pushed to GitHub `sannikumar91898-bot/zaara-ai-assistant` (main) at commit `fb824258166702ef3e33a38f4472b8223b827b4d` (parent `a0098ba8`), SANNI-approved, together with UI Batch 3. Remote SHA-256 check 21/21 MATCH. Vercel auto-redeploys from main (~2 min). SANNI must hard-refresh/reopen the chat on his phone before re-testing, or the old JS chunk will answer again.

## Live failure round 3 — 2026-12-11 ~11:08 IST (SANNI's phone test)

SANNI reports: photo upload + vision work perfectly — Zaara
correctly described the photo's details. But saying "video banao"
with the photo only got a TEXT reply; the real fal.ai
image-to-video API call never triggered. His instruction: when the
user asks for a video/avatar from a photo, the backend must call
the fal.ai image-to-video endpoint with a loading spinner and
render the real video output in chat.

### Root causes found (TWO real ones, both proven — not assumed)

1. **"Avatar" was not a trigger word at all.** `detectFalIntent`
   had no "avatar" noun. Tested against the live detector
   (compiled standalone, before the fix):
   - "avatar banao" → `null` (NO trigger — falls through to the
     normal chat path, vision describes the photo in text).
   - "mera avatar banao" → `null`; "talking avatar banao" → `null`.
   - "is photo ka avatar banao" → `image` (WRONG kind — PuLID
     still image, not a video).
   SANNI's own words for this feature are "video/avatar" — an
   avatar from your photo IS an animated video of the person, so
   it must route to `fal-ai/wan/v2.2-5b/image-to-video`. This
   matches the reported symptom exactly: vision worked, text
   reply, no fal call.
2. **The photo did not survive a reload.** `upsertSession`
   (`lib/db/chat.ts`) strips `image` from every message before
   writing sessions to localStorage (quota — a generated image is
   a ~1MB data URI). So the moment the page reloaded, reopened,
   or the phone discarded the tab, the uploaded photo was GONE
   from the session — `lastPhotoInSession` found nothing, the
   trigger could never fire again, and "video banao" fell through
   to a plain text reply. This broke the exact scenario the
   2026-12-10 fix was built for ("photo bhejo, phir video banao"
   across turns) in the normal phone case, not just an edge case.

What was RULED OUT (checked, not the cause): the server guard in
`app/api/chat/route.ts` sits BEFORE the orchestrator and the
streaming branch, so it can fire; the client `send()` trigger,
`runFalGeneration` (progress message + 5s poll loop), `pollFalJob`,
and the `<video controls>` + Download render in
`components/Message.tsx` all exist and are wired; the composer
calls `send(input)` directly; `handlePhotoFile` downscales to a
≤690k-char JPEG that fal.ai accepts as a data URI.

### Files changed in this round

- `lib/fal-intent.ts` — "avatar"/"avataar"/"avtaar"/"अवतार" and
  "animate"/"animated"/"एनिमेट" added to the VIDEO nouns, so
  "avatar banao" / "is photo ka avatar banao" / "talking avatar
  banao" → "video". New `mentionsPhoto()` helper (does the text
  name a photo at all?) for the cross-chat fallback. Questions
  still veto ("avatar kaisa hai" → null; "mera avatar kaisa
  banega batao" → null). Content-pack guard untouched.
- `lib/config.ts` — new `STORAGE_KEYS.lastPhoto`
  (`zaara.lastPhoto.v1`).
- `lib/memory.ts` — `saveLastPhoto` / `loadLastPhoto(sessionId)` /
  `loadLastPhotoAny` / `clearLastPhoto`; wiped by
  `clearAllMemory` and by `deleteSessionById` for its own session.
  One downscaled JPEG, own device only, never a raw file.
- `lib/db/chat.ts` — `upsertSession` now saves the last user-sent
  photo via `saveLastPhoto` BEFORE stripping images for storage
  (single point — covers every persist path). Sessions are still
  stored without images, quota unchanged.
- `components/ChatBox.tsx` — `lastPhotoInSession(messages,
  sessionId?)` now falls back to the saved photo for that session;
  new `resolveFalPhoto(messages, sessionId, text)` resolves the
  photo in order: this message's attachment → last photo in this
  chat (in memory, else the saved copy) → last photo from ANY
  chat, but ONLY when the message names a photo ("meri is photo
  se video banao" in a fresh chat). Wired into `send()`,
  `fetchReply()` (server-guard `attachedImage`), and the composer
  fal hint. No other behaviour changed: vision description,
  PuLID image generation, text-only "video banao" → "photo
  bhejo", "meri photo kaisi hai" → no generation, Kids mode
  never generates — all preserved.

### Verification (local, 2026-12-11)

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**.
- Intent tests (compiled `fal-intent.ts` standalone): **25/25
  pass** — all avatar phrasings → "video" (previously null or
  "image"); questions/pack/upload still null; image generation
  unchanged; `mentionsPhoto` 4/4.
- Storage tests (compiled `lib/memory.ts` + `lib/db/chat.ts`
  with stubbed localStorage): **11/11 pass** — save/load per
  session, other-session isolation, photo survives
  `upsertSession` while the stored message image is still
  stripped, other-session upsert does not overwrite it,
  delete/clear-all wipe it, non-data-URI rejected.
- Local prod-server smoke test (no key, as expected):
  - `/chat` → 200; built chat chunk contains `zaara.lastPhoto`.
  - POST `/api/chat` "mera avatar banao" + attached photo →
    `fal-no-key` — the guard FIRED (previously this went to the
    LLM/vision text reply).
  - POST `/api/chat` "video banao" + attached photo → `fal-no-key`.
  - POST `/api/chat` "avatar banao" with NO photo →
    `fal-photo-needed` ("photo bhejo" reply).
  - POST `/api/chat` "meri photo kaisi hai" + attached photo →
    honest offline reply, NOT fal.
  - POST `/api/chat` "namaste zaara" → honest offline reply.
  - Test server stopped afterwards.

### Honest limits — NOT live-verified

- **No real generation has run here** — no fal.ai key in this
  environment, so the Wan video output, queue timing and the live
  poll loop are still untested. First live test after push needs
  SANNI's real photo in Zaara chat + "video banao" / "avatar
  banao" (his `FAL_KEY` is already in Vercel). If that attempt
  fails, Zaara now says the real reason (round-2 transparency)
  instead of a generic line.
- The reload fallback is client-side storage: it is proven by the
  11/11 storage tests + the built chunk containing the key, but a
  real phone reload-then-"video banao" still needs SANNI's live
  test to confirm end to end.
- Files changed in this round: `lib/fal-intent.ts`,
  `lib/config.ts`, `lib/memory.ts`, `lib/db/chat.ts`,
  `components/ChatBox.tsx`, this note. Nothing pushed — SANNI
  approves the push separately.
