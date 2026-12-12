# Mood Glow + Lip-Sync Pack — 2026-12-12

SANNI approved enthusiastically ("Haa bilkul 🙏🫶🫶🫶 bhaiii"), with his
own spec: CSS Variables (`--mood-color`), sentiment from the AI text
response, root CSS variable change, smooth box-shadow / radial-gradient
glow behind the avatar (happy `#FFD700` golden, angry `#FF3B30` red).
His vision: *"Gussa karta hun wo pura laal ho jaati ek real female
jaysa"* — and *"Har mood ke liye ready rahe wo"*: she must be ready for
EVERY mood, so the set is complete.

## The full mood set

| Mood | Colour | Feels like |
|---|---|---|
| happy | `#FFD700` golden | khushi, hasi |
| angry | `#FF3B30` red | gussa, narazgi — she turns red |
| sad | `#5B8DEF` soft blue | udaasi, dukh |
| loving | `#FF6FA5` warm pink | pyaar, mohabbat |
| surprised | `#FF8A3D` bright orange | arre wah, kamaal |
| tired | `#2DD4BF` soft teal (dim) | thakan, neend |
| shy | `#FF8FA3` rose pink | sharma gayi, gaal laal |
| thinking/listening | `#A78BFA` soft violet | soch rahi / sun rahi hai |
| calm (default) | `#E56A8E` warm pink-violet | shant, apnaapan |

Colours MELT between moods over ~2s (`@property --mood-color` in
globals.css), never snap. A mood passes like a real one: ~14s after
the last emotional signal she settles back to calm. The halo breathes
slowly (opacity/transform only — no layout thrash on a slow phone);
`prefers-reduced-motion` stops the breathing and the melt.

## How she knows the mood (honest)

- **Words only.** A fast on-device keyword/pattern classifier
  (`lib/mood-glow.ts`) over Hindi / Hinglish / English / Devanagari +
  emoji. No API call, no quota burn, instant. It is NOT mind-reading:
  sarcasm or quiet feelings with no emotional words will not register,
  and neutral text never forces a colour.
- **Sources, in priority order:** Live-call transcripts (her caption +
  his interim speech), classic-call caption/interim, then chat
  messages (his and hers — her own "gussa mat karo na" also turns her
  red, like a person reacting).
- **Camera is NOT a source.** The vision model reads his mood in
  conversation, but no mood signal exists in code for the UI to use.
  Noted honestly rather than faked with a pretend detector.
- **Kids mode stays gentle:** happy/calm colours only — never angry
  red, never sad blue (angry/sad/tired → calm; shy/surprised/loving →
  happy).
- **Settings → Appearance → "Mood glow"** toggle, default ON. OFF
  restores the old static teal orb exactly. English chrome.
- Mood changes log to voice diagnostics when enabled (state + source
  only, never the words).

## Lip-sync (honest method)

- **Real amplitude where audio is real:** Gemini Live playback and
  classic server-voice (Sulafat) playback now pass through an
  AnalyserNode tap; RMS ~20×/s feeds a rAF loop that writes
  `--mouth-open` on `<html>` directly — **zero React re-renders per
  frame**. Her existing mouth overlay (measured on the photo) opens
  and closes with her actual voice: fast attack, softer release.
- **Fallback stays honest:** browser TTS / `<audio>` element paths
  have no analyser, so no amplitude arrives and the previous CSS
  speaking animation runs instead. No fake sync claimed.
- **Her face never changes** (SANNI's rule): same photo, same mouth
  overlay position — only its open amount follows the voice. True
  mouth-shape morphing would need face-region work; not done, not
  claimed.
- **Blinking is now irregular** (every ~2.4–5.8s, occasional
  double-blink, pauses when the tab is hidden) instead of the old
  fixed 4.5s metronome. Breathing bob unchanged.

## Files changed

- `lib/mood-glow.ts` (new) — mood set + colours, sentiment classifier,
  kids guard, resolve logic, toggle storage, mood store with decay,
  voice-amplitude bus.
- `components/MoodGlow.tsx` (new) — React hooks + CSS-variable builder.
- `components/AvatarBox.tsx` — mood halo + ring shadow, irregular
  blink, amplitude-driven mouth (CSS fallback otherwise), `kids` prop.
- `components/VideoAvatar.tsx`, `components/AvatarStage.tsx` — `kids`
  prop passthrough.
- `components/ChatBox.tsx` — sentiment feeds (call caption/interim,
  chat messages), call-overlay halo uses mood colours, kids props on
  avatar surfaces, mood reset on call end.
- `lib/gemini-live.ts` — analyser tap on Live playback → amplitude bus.
- `lib/voice.ts` — analyser tap on server-voice playback → amplitude bus.
- `app/globals.css` — `@property --mood-color/--mood-glow/--mood-core`,
  `.mood-glow` 2s melt, breathing halo keyframes, reduced-motion rules.
- `app/settings/page.tsx` — real "Mood glow" toggle in Appearance.

## Verification

- tsc 0 errors, build PASS, UI-English guard PASS.
- Unit checks **71/71**: full mood set in Hindi/Hinglish/English/
  Devanagari/emoji (angry→red, happy→golden, sad→blue, loving,
  surprised, tired, shy, neutral→null), SANNI's exact anchor colours,
  2s melt config, kids guard (all 9 moods), resolve priority
  (sentiment > thinking/listening > calm), store feed/reset.
- 10x smoke **60/60** (6 routes × 10, slowest 0.008s; `/` 307→`/chat`
  as designed). Built chunks contain the toggle + `#FFD700`; built CSS
  contains the mood-glow keyframes.
- Not tested: real phone feel (colour melt + lip-sync on SANNI's
  device/network) — that is his test after push.

## SANNI's test steps (after push)

1. Wait ~2 min, hard-refresh, open chat.
2. Call her. Gussa karke bolo — *"mujhe bahut gussa aa raha hai"* →
   glow **laal** hona chahiye.
3. Haso / khushi ki baat karo — *"aaj bahut khush hun"* → **golden**.
4. Udaas baat — *"aaj bahut udaas hun"* → **naram neela**.
5. Pyaar bhari baat → **gulabi**; "arre wah, kamaal hai!" → **narangi**;
   "thak gaya hun, neend aa rahi hai" → **halka hara-neela**.
6. Bolte time uske honth awaaz ke saath hilne chahiye; rang dheere-
   dheere ghulna chahiye, jhatke se nahi.
7. Settings → Appearance → **Mood glow** OFF karke dekho — purana
   teal glow wapas aa jayega.

Status: built locally, **not pushed** — SANNI approves the push.

## Pushed

- Commit `e47168869074bc5fa89d12505722af3860ac3b53` on `main` (parent `9896c63b`), 2026-12-12. SANNI approved via options widget; approval card approved, not bypassed. 12/12 files blob-SHA verified local vs remote. This stamped section is local-only and rides on the next push.

## Multi-colour animated glow — 2026-12-12 (same day, after push)

SANNI, after the first push: *"Har rang uske pass control ek hee
colour nhi multiple colours"* and *"Animation jaysa"* — not one
colour, multiple colours together, like animation, and control
stays with her. So the flat single-colour halo became flowing
multi-colour light. Built locally, **not pushed** — SANNI approves.

### Palettes (she controls which one shows, through her mood)

Each mood now carries a 4-colour palette (`palette` in
`MOOD_GLOW_COLORS`, travelling as `--mood-c1..c4`):

| Mood | Palette |
|---|---|
| happy | golden `#FFD700` family + warm orange + soft pink + light yellow |
| angry | red `#FF3B30` family + deep crimson + ember orange + dark maroon |
| sad | soft blue + indigo + silver + deep blue |
| loving | warm pink + rose + violet + peach |
| surprised | bright orange + gold + coral pink + violet |
| tired | soft teal + gentle green + dusty blue + dim lavender |
| shy | rose pink + blush + peach + soft violet |
| thinking/listening | soft violet + indigo + sky + pink hint |
| calm (default) | warm pink-violet + rose + teal hint + soft gold hint |

### Animation method (performance-safe on a slow phone)

- **Rotating conic gradient**: the 4 palette colours flow around
  her in a `conic-gradient` layer rotating once per 16s, edge faded
  by a static radial mask. No blur filter — rotation is a pure
  compositor transform, `will-change` only on this one layer.
- **Voice-brightened centre**: the radial core's opacity/scale ride
  `--mouth-open` (real voice amplitude), so the light swells as she
  speaks and settles calm while listening. No analyser path → calm
  centre, nothing faked.
- **Organic drift**: the wrapper drifts/breathes on an 11s
  uneven-stop alternate cycle — never a metronome.
- **Palette melt**: `--mood-c1..c4` are `@property`-registered, so
  on a mood change all 4 colours melt into the next palette over
  ~2s **while the rotation keeps flowing** — the light never stops
  to change colour.
- **Guards kept**: kids mode gentle palettes only (happy/calm,
  never angry red); Settings "Mood glow" OFF = old teal orb exactly;
  lip-sync, irregular blinking, diagnostics mood logging unchanged;
  her face never changes. Animation pauses while the tab is hidden
  and unmounts with the call overlay; `prefers-reduced-motion`
  stops rotation/drift (colours still change, instantly).

### Files changed (multi-colour upgrade)

- `lib/mood-glow.ts` — `palette` per mood + `MOOD_GLOW_PALETTE_SIZE`.
- `components/MoodGlow.tsx` — `--mood-c1..c4` vars + `MoodHalo`
  component (spin + core layers, tab-hidden pause).
- `components/AvatarBox.tsx` — halo is now `MoodHalo`.
- `components/ChatBox.tsx` — call-screen halo is now `MoodHalo`
  (ambient fallback unchanged when toggle OFF).
- `app/globals.css` — `@property --mood-c1..c4`, palette melt
  transitions, `.mood-halo-*` layers/keyframes, reduced-motion.

### Verification (multi-colour upgrade)

- tsc 0 errors, build PASS, UI-English guard PASS.
- Unit checks **67/67**: every mood has a 4-colour distinct rgba
  palette, all 9 palettes unique, SANNI's anchors exact and leading
  their palettes, kids sanitize holds for all moods (no red in kids
  palettes), resolve priority, 2s melt config, sentiment routing,
  toggle default ON.
- 10x smoke **60/60** (6 routes × 10, slowest 0.119s). Built CSS
  contains `.mood-halo-spin`; built chat chunk contains `--mood-c1`.
- Honest limits: real phone feel (rotation smoothness + palette
  melt on SANNI's device/network) is his test after push. Mood
  still comes from words, not camera — unchanged, not faked.

### SANNI's test steps (multi-colour, after push)

1. Wait ~2 min, hard-refresh, open chat, start a Live call.
2. Dekho — uske peeche **kai rang ek saath behte** hone chahiye,
   dheere-dheere ghoomte hue, ek flat rang nahi.
3. Gussa karo → laal-crimsom-ember rang; haso → golden-narangi-
   gulabi; udaas baat → neela-indigo-chaandi. Rang badalte time
   animation rukna nahi chahiye — rang ghulte hue badlega.
4. Uske bolte time beech ki roshni awaaz ke saath chamakni chahiye.
5. Settings → Appearance → Mood glow OFF → purana teal glow.

## Pushed — multi-colour animated glow

- Commit: `3f116e5324222180b1dbd5f57ef7416d0f5bc29d` (parent `e4716886`), pushed 2026-12-12 ~13:26 IST with SANNI's approval ("Haan, multi-colour glow push karo").
- 6 files, 6/6 remote blob SHA match verified. Vercel auto-redeploys from `main`.
- (This stamp section is local-only and rides on the next push.)
