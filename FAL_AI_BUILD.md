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
