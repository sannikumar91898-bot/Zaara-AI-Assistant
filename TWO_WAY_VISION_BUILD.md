# Two-Way Camera Vision — Live Ephemeral Vision in Video Calls

SANNI, voice call 2026-12-11 ~12:38 IST. First-name push `7496b84c` was
already live; this is the next step he ordered: make the video call a real
two-way call — the user sees Zaara, and Zaara understands the user's face,
mood and surroundings live from the camera, WITHOUT saving anything.

## What was already there (found in code, not assumed)

Most of the plumbing already existed from earlier work — this build
completes and corrects it, it does not start from zero:

- `captureVisionFrame()` in `components/ChatBox.tsx` — 480px JPEG from
  the call camera; `describeVisionFrame()` → `POST /api/vision`
  (Gemini) → description string → `vision` in the `/api/chat` body →
  `lib/persona.ts` injects it. The frame already lived only in a local
  variable and was never stored.
- Kids mode: the server already stripped `vision` for kids
  (`app/api/chat/route.ts`), and the kids persona never receives it.

## What was actually wrong / missing (4 gaps)

1. **Camera auto-started when the call opened.** `startCall()` called
   `void startCamera()` — the camera turned on (and the browser asked
   permission) without the user ever tapping anything. SANNI's rule for
   this build: OFF by default, tap-only, never auto-start.
2. **No <40KB guarantee.** The frame was 480px JPEG at quality 0.6 —
   typically 25–90KB depending on the scene. Nothing enforced the
   40KB cap.
3. **No explicit mood rule, no robotic-description ban.** The persona
   said "mention what you see naturally", but never banned
   "In this frame I see..." and never told her to read mood
   (happy/tired/sad/excited) and react like a real person.
4. **No self-view.** The camera video rendered at 1px, opacity-0, with
   a comment saying the user NEVER sees their own face. SANNI
   explicitly overrode that: small live PiP preview now.

## What changed

- **`components/ChatBox.tsx`**
  - Removed the camera auto-start from `startCall()`; the camera now
    starts ONLY from the camera toggle button (`toggleCamera()` →
    `startCamera()`). Stale "auto-on (SANNI's rule)" comments fixed.
  - `captureVisionFrame()` now uses `pickVisionFrame()` (see below).
  - Vision branch in `fetchReply()`: skipped entirely in Kids mode
    (client-side first lock; server strips it too), and if the camera
    is turned OFF while a vision call is in flight, the description is
    dropped before it can reach Zaara.
  - Self-view is now a small PiP: bottom-right, 80×112px, rounded,
    mirrored (`scaleX(-1)`, as self-views are), ring + shadow. It
    mounts only while the camera is on; camera OFF unmounts it and
    frame sending stops at once (tracks stopped in `toggleCamera()` /
    `endCall()`).
- **`lib/vision-frame.ts` (new)** — `VISION_FRAME_MAX_WIDTH = 480`,
  `VISION_FRAME_MAX_BYTES = 40_000`, step table
  `[480, 0.6] → [480, 0.45] → [480, 0.3] → [320, 0.45] → [320, 0.3]`,
  `visionFrameByteSize()` (base64 chars × 3/4), `pickVisionFrame()`
  (first render that fits wins; nothing fits → null, reply goes
  without vision, never with an oversized frame).
- **`lib/persona.ts`** — vision block rewritten (EN + HI): read facial
  expression, mood (happy/tired/sad/excited) and surroundings, react
  naturally like a real person in 1–2 short sentences in call mode
  ("You look so happy today!", "Thake hue lag rahe ho, sab theek
  hai?"). Explicit ban: never "In this frame I see...", never "I can
  see in the image...", never "The image shows...". Never identify the
  person — no name guessing, no face recognition. Never claim she
  cannot see them while vision context is present.
- **`app/api/vision/route.ts`** — prompt tightened: mood + setting in
  one or two short sentences, plain facts only, never identify the
  person (no name/age/identity guessing).

## The frame's exact journey (ephemerality audit)

```
camera (getUserMedia, user-facing, tap-only)
  -> <video> element (PiP) + cameraVideoRef
  -> captureVisionFrame(): canvas 480px -> JPEG data URL (local var only)
  -> describeVisionFrame(): POST /api/vision { image } (fetch body only)
  -> /api/vision: Gemini describes it, returns { description } (≤500 chars)
  -> description string -> POST /api/chat { vision } (fetch body only)
  -> persona prompt for THIS turn only
  -> discarded (local vars go out of scope; nothing retained)
```

Verified by grep, not assumed:

- The frame's only use is `describeVisionFrame(frame, ...)` in
  `fetchReply()`; it never enters state, a message, or a session.
- `saveLastPhoto()` is called only from `upsertSession()` on chat
  messages with attached photos — a live frame is never a message, so
  the round-3 last-photo persistence can never pick it up.
- `resolveFalPhoto()` reads only chat messages + the saved photo.
- No `console.log` in `/api/vision` or `/api/chat` — the frame and the
  description are never logged server-side. No file is written.
- The vision *description* (a few words of text) travels to the chat
  model for that turn; Zaara's spoken reply may mention the mood she
  saw. The image itself is gone.

## Verification

- `npx tsc --noEmit`: **0 errors**; `npm run build`: **PASS**;
  `npm run check:ui-english`: **PASS**
- Unit tests (`/tmp/vision-test/test.cjs`, compiled libs): **20/20
  pass** — byte-size math, step-down selection (first fit / steps
  down / nothing fits → null / render failure → null), persona EN +
  HI (ban phrases present, mood words present, natural examples
  present, no identification), kids mode (vision never injected),
  no-vision (no camera line).
- **10x smoke: 10 rounds × 6 routes (`/chat`, `/settings`,
  `/workers`, `/browser`, `/connectors`, `/profile`) — 60/60 200**,
  slowest 0.0045s.
- Targeted (local prod server): `POST /api/vision` with no key →
  **503 vision-unavailable** (clean fallback, reply goes without
  vision); `POST /api/chat` with `callMode` → **200**.
- Built-chunk checks: PiP mirror (`scaleX(-1)`) + step-down constants
  (`4e4`, `0.45`, `0.6`, `toDataURL`) in the built chat chunk; the
  mood ban ("In this frame I see") in the built `/api/chat` server
  bundle. Test server stopped afterwards.

## Preserved

P0 800ms send→call guard, 503 voice-unavailable path, real-time voice
pieces (1.2s silence trigger, sentence streaming TTS, echo-guarded
barge-in, call short persona — the mood reaction fits the 1–2 sentence
call style), first-name rule, English UI chrome. No pricing, avatar
face, or credential changes. Camera permission denied → existing clean
"Camera permission not given" note, call stays voice-only.

## Honest limits — need SANNI's phone test

- Real camera + real lighting: whether one 480px frame per turn reads
  mood reliably, and the added vision latency (4s cap, silent
  fallback) in a live call.
- Safari camera behaviour (getUserMedia + SpeechRecognition limits).
- **The frame leaves the device to the vision provider (Gemini) for
  that one turn** — it is described and dropped, never stored by us,
  but it is sent to the model. Said plainly, as SANNI asked.
- PiP position/size on small phones; avatar video clips still don't
  exist in the repo (photo fallback covers it).
- Kids mode: live camera vision is OFF — no frame captured, no mood
  read of a child. The camera button itself still exists in kids
  calls; the frame path is gated, the preview is only a preview.

## Update — self-view PiP removed (SANNI, 2026-12-11 ~14:07 IST)

SANNI's rule, before push: on a video call the user must NOT see
their own face like a mirror — the full screen shows only Zaara.
The PiP box (bottom-right, 80×112px) is gone.

- **`components/ChatBox.tsx`** — the PiP block is replaced by an
  always-mounted hidden `<video>`: `h-px w-px opacity-0`,
  `pointer-events-none`, `aria-hidden`, `tabIndex={-1}`. The feed
  keeps running, so `captureVisionFrame()` (which reads
  `video.videoWidth` — intrinsic stream size, unaffected by the 1px
  CSS size) keeps working exactly as before. The stream-attach
  effect (`useEffect` on `cameraStream`) is unchanged and now always
  finds the element mounted. The stale "small PiP preview" comment
  on the camera state was corrected too.
- **Camera toggle button** — the only visible sign the camera is
  ON: a subtle green dot with glow (`bg-emerald-400`, ring +
  `shadow-[0_0_10px_rgba(52,211,153,0.9)]`) at the button's
  top-right, rendered only while `cameraOn`. No self photo/video
  box anywhere on screen.
- Unchanged: ephemeral frames (480px, <40KB, RAM-only, discarded),
  natural mood reading, camera OFF stops frames at once, tap-only
  camera start, Kids mode vision off.

Verification (this update): `tsc` 0 errors, `npm run build` PASS,
`npm run check:ui-english` PASS, **10x smoke 10 rounds × 6 routes —
60/60 200**, slowest 256ms (round 1, cold). Built-chunk checks:
green-dot (`emerald-400`) present in the chat chunk; PiP classes
(`h-28 w-20`) absent from it. Test server stopped afterwards.

## Files changed (local only — NOT pushed)

`components/ChatBox.tsx`, `lib/vision-frame.ts` (new),
`lib/persona.ts`, `app/api/vision/route.ts`, `TWO_WAY_VISION_BUILD.md`
