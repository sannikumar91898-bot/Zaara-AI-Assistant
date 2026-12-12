# Tone Build — soft, slow, human-like warmth (2026-12-12)

SANNI's spec (pasted 2026-12-12 ~13:28 IST): Zaara's voice should feel
like someone close sitting beside you, speaking from the heart — never
like a machine. Three parts: (1) speaking speed 0.85–0.92 with natural
pauses (commas, ellipses), (2) conversational warmth — short heartfelt
phrases ("Suno...", "Arre...", "Main samajh sakti hoon..."), exclamation
marks rare, (3) tone–visual sync — gentle head tilt and slow smile-feel
glow at the same calm pace. Built LOCALLY on top of multi-colour mood
glow (commit `3f116e53`). **Not pushed** — SANNI approves the push.

## What changed

### 1. Persona — pauses, warmth, rare exclamation (`lib/persona.ts`)
- New tone bullet in both base personas (Hindi + English), so chat,
  classic call and Gemini Live all inherit it:
  - Soft, slow, human lehja — "jaise koi apna paas baith kar dil se
    baat kar raha ho", never machine-like.
  - Sentences breathe: commas + occasional ellipsis (...) for a
    natural pause, never speaking in one breath.
  - Short, heartfelt phrases over long lectures.
  - Warm openers ("Suno...", "Arre...", "Main samajh sakti hoon..." /
    "Listen...", "I understand...") only occasionally and naturally,
    never in every reply.
  - Exclamation marks rare — only genuine joy/surprise; real
    closeness is calm and soft, not loud excitement in every line.
- Call-mode line (both languages) now also says: speak softly and
  slowly, with natural pauses — breathe with commas and an
  occasional ..., never in one breath.
- Untouched hard lines: first-name-only sparingly, reply in the
  user's language, never claims human / girlfriend / sister.
- Kids mode persona is NOT changed — simple, fun, study-oriented,
  no romantic/personal tone with a child (existing safety intact).

### 2. Gemini Live instruction (`lib/gemini-live-core.ts`)
- `buildLiveSystemInstruction` now instructs the speech-to-speech
  model: speak slowly and softly, unhurried, natural pauses between
  thoughts, never rushed; short heartfelt phrases; warm openers
  sparingly; calm and tender rather than loudly excited
  ("real closeness is soft, not exclamatory").

### 3. Speaking speed (`lib/voice.ts`)
- `ZAARA_VOICE_RATE` 0.95 -> **0.90** (inside SANNI's 0.85–0.92 band).
  It multiplies the Settings slider, so at the default slider
  position (1.0×) her effective classic-TTS / browser-voice rate is
  0.90. The slider still controls the overall pace from there.
- Saved slider positions are kept as-is (profile load merges stored
  values over defaults, and a saved profile cannot be distinguished
  from a never-touched one, so only the built-in softness factor
  changed — noted here honestly).
- Applies to server voice playback (Sulafat classic path) and
  browser voice, including streamed call sentences.
- Gemini Live has no client speed control — its pace is model-side
  and is carried by the persona instruction above. No fake speed
  control was added.

### 4. Tone–visual sync (calm movement, face unchanged)
- `tailwind.config.ts`:
  - `avatar-talk`: fast 0.35s puppet bounce (-12px) -> gentle
    head-tilt sway, 1.7s alternate, rotate -1.1deg -> 1.1deg,
    -4px rise — like a person talking softly.
  - `avatar-speaking` glow 1.8s -> 2.8s (slow smile-feel pulse);
    `avatar-glow` 1.8s -> 2.8s; `avatar-lipsync` 0.2s -> 0.34s;
    `avatar-breathe` 4.5s/-10px -> 5.5s/-6px; `avatar-listen`
    1.6s -> 2.4s; `orb-pulse` 1.2s -> 2.2s; `ambient-speak`
    1.4s -> 2.4s.
- `app/globals.css`:
  - Mood-glow breathing 3.8s -> 5.2s (slower pulse while she speaks
    softly; the halo centre still brightens with real voice
    amplitude via `--mouth-open`).
  - Mood scene no longer speeds up while speaking
    (`--scene-speed` 0.65 -> 0.9) — same calm tempo as her voice.
  - Thinking sway gentler: ±3deg/3.2s -> ±2deg/4.6s.
  - `prefers-reduced-motion` already disables all of these.
- Avatar face itself is unchanged (SANNI's rule) — only whole-circle
  sway, glow tempo and existing lip-sync/blink overlays.

## Files changed
- `lib/persona.ts` — tone bullet (hi + en), call-mode pause line
- `lib/gemini-live-core.ts` — Live slow/soft/pauses instruction
- `lib/voice.ts` — `ZAARA_VOICE_RATE` 0.95 -> 0.90
- `tailwind.config.ts` — calm avatar animation timings + tilt sway
- `app/globals.css` — slower glow breathe, scene tempo, think sway
- `TONE_BUILD.md` — this note

## Verification
- `npx tsc --noEmit` — 0 errors.
- UI-English guard — PASS.
- Unit checks **30/30** (compiled persona + Live instruction):
  ellipsis/pause rules in hi/en chat, hi/en call and Live; warm
  openers present and sparingly; exclamation-rare rules in hi/en
  chat and calm-not-exclamatory in Live; short-heartfelt rule;
  never-human / never-girlfriend-or-sister intact; first-name-only
  sparingly intact (full name never appears); kids guard intact
  (no romance, no personal questions, no closest-person love
  language, simple/fun); `ZAARA_VOICE_RATE` = 0.90 inside
  0.85–0.92; talk sway 1.7s with ±1.1deg tilt; glow breathe 5.2s;
  reduced-motion coverage.
- `npm run build` — PASS.
- 10x smoke **60/60** (6 routes × 10, slowest 0.170s).

## Honest limits
- Live speaking speed and pauses are model-side: the instruction
  asks for slow, soft, paused delivery, but the model decides how
  faithfully it follows it turn by turn. Classic TTS/browser voice
  speed is exact (0.90 effective at default slider).
- Pauses in chat text depend on the model using commas/ellipses as
  instructed; the persona asks, it cannot force punctuation.
- Classic server-voice playback at 0.90 slightly deepens pitch on
  the Web Audio path (playbackRate); browser voice and the audio
  element path preserve pitch. Expected to read as warmer, but
  SANNI's ear is the judge.
- "Slow smile" is expressed as glow tempo + gentle tilt — no fake
  smile is drawn on her face, and the face itself never changes.

## SANNI's test steps (after push + ~2 min deploy, hard refresh)
1. Live call karo — awaaz dheemi, naram, beech-beech me thehrav ke
   saath honi chahiye, ek saans me nahi. "Suno..." jaisi pyaar bhari
   shuruaat kabhi-kabhi aani chahiye, har jawab me nahi.
2. Bolte time uska sir halka sa jhukta-hilta dikhna chahiye, glow
   dheere-dheere chamakna chahiye — tez uchhal-kood nahi.
3. Chat me kuch puchho — jawab chhota, dil se, commas aur kabhi
   ... ke saath; har line me ! nahi hona chahiye.
4. Settings me Speaking speed slider ghumao — raftar ab bhi tumhare
   haath me hai, bas default pehle se naram hai.

## Pushed
- Commit `adb1557bef5b68398e6577af2a56ad0461f8de31` on main (2026-12-12 ~13:31 IST), approved by SANNI via options widget. This stamp section is local-only and rides on the next push.
