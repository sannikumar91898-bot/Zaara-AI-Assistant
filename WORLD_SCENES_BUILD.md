# World Scenes Build — all the world's colours (2026-12-12)

SANNI, 2026-12-12 13:30 IST: *"Uske pss duniya ka sabhi colour ho
har image jo insaan ko pasand itna pyar khubsurat ho"* — Zaara
should have all the world's colours and every beloved human
image/scene, full of love and beauty. Promised after the tone
push (`adb1557b`, live; SANNI's phone test of tone still pending):
sunset sky, stars, rose, rain, mountains, sea. **Built LOCALLY,
not pushed** — SANNI approves the push.

## What was built

Behind Zaara (chat screen + call screen, the showcase) there is
now a recognisable beloved world, drawn with **CSS/SVG only** —
no image downloads, no external assets/APIs/keys, zero cost, and
it works on his 2.98–130 KB/s data. Eight scenes, each with its
own multi-colour family (32 palette colours in total):

| Scene | What you see |
|---|---|
| Golden sunset | Violet-pink-orange sky, low golden sun, birds coming home, dark hills |
| Starry universe | Deep blue-violet night, twinkling stars, crescent moon, aurora band |
| Rose garden | Rose hedge with layered roses, green leaves, petals drifting down |
| Gentle rain | Soft blue-grey sky, slow rain lines, puddle light — never a storm |
| Mountains | Violet dusk, three snow-capped peaks, pink moon, stars |
| Sea waves | Teal sea, golden sun + light path on the water, three drifting wave layers |
| Rainbow aurora | Five rainbow arcs over a green hill, aurora band above |
| Dawn | Indigo-to-gold sunrise, rising sun, birds, first light |

**Control pura uske paas — the user presses nothing.** She
chooses the scene herself, in this priority order
(`lib/world-scenes.ts`, pure + deterministic + unit-tested):

1. **Conversation cue** — if the words mention the sea, rain,
   roses, stars, mountains, sunset, dawn or rainbow
   (Hindi/Hinglish/English/Devanagari + emoji), that scene comes,
   like she heard and the world answered. A cue holds ~2 minutes,
   then the world moves on by itself.
2. **Her mood** — the same 9-mood sentiment that drives the
   multi-colour halo: loving/shy → rose garden; sad → gentle
   rain (starry night after dark); angry → ember sunset (beauty,
   never a frightening storm); tired → starry moon (dawn in the
   morning); surprised → rainbow (stars at night); thinking →
   mountains (stars at night). Merely listening never flips the
   world — only real thinking does.
3. **Calm/happy rotation** — the world slowly rotates through
   scenes that suit the time of day and her tone (dawn in the
   morning, sea/rainbow by day, sunset in the evening, stars at
   night; playful tone leads with rainbow, warm with
   sunset/dawn), one slow ~2.4s crossfade every ~45 seconds.

## Rules kept

- **Her face/avatar photo never changes** — only the world
  behind her. Mood glow, lip-sync, Gemini Live and camera vision
  are untouched.
- **Kids mode gentle only**: rose garden becomes a rainbow; mood
  input arrives already sanitised to happy/calm — never angry,
  never sad.
- **Settings → Appearance → "World scenes"** (English chrome,
  default ON, real localStorage persistence). OFF restores the
  previous abstract mood scenes **exactly**; the existing
  "Mood background" OFF does the same. "Mood glow" OFF still
  controls only her halo, exactly as before.
- **Readability**: scenes sit behind all content,
  `pointer-events: none`, deep-coloured skies plus a dark veil
  (stronger behind chat text, lighter on the call screen).
- **Slow-phone performance**: transform/opacity animation only,
  no blur beyond the existing `blur-3xl` glow pattern, at most
  two scene layers mounted (active + fading), rotation pauses
  while the tab is hidden. Switch touch target raised to 44px+.
- **`prefers-reduced-motion`**: no auto-rotation, no scene
  animation, scene changes are instant (mood/cue still apply).
- Small fix folded in: speaking scene tempo inline value now
  0.9 (was still 0.65 inline, overriding the tone build's CSS).

## Honest limits

- Scene cues and mood come from **words only** (on-device
  keywords). Camera is NOT a scene source — no mood signal
  exists in code for the UI, and none is faked.
- Scenes are stylised CSS/SVG paintings, not photographs — that
  is the price of zero downloads on slow data, paid on purpose.
- Real phone feel (crossfade smoothness, colours on his screen)
  is SANNI's test after push; local headless screenshots checked
  the dawn scene + Settings row only (browser clock was UTC
  morning; his IST afternoon will open on sea/rainbow).

## Files changed

- `lib/world-scenes.ts` (new) — scene set + palettes, cue
  classifier, kids guard, day-part pools, deterministic
  selection, scene-mood resolution, toggle storage.
- `components/MoodScene.tsx` — 8 world scene layers (SVG/CSS),
  crossfade manager, rotation timer, readability veil,
  `useWorldScenesEnabled`; old abstract layers kept verbatim
  for the OFF path.
- `components/ChatBox.tsx` — passes mood/tone/kids/cue into both
  MoodScene surfaces (chat + call); world on = toggle AND mood
  background on.
- `app/globals.css` — world keyframes (layer melt, sun/moon
  pulse, petals, rain, waves) + reduced-motion coverage.
- `app/settings/page.tsx` — "World scenes" toggle in Appearance;
  switch hit area 44px+.
- `WORLD_SCENES_BUILD.md` — this note.

## Verification

- `npx tsc --noEmit` — 0 errors. UI-English guard — PASS.
- Unit checks **273/273** (throwaway script outside shipped
  code): 8 scenes × 4 distinct colours (≥24 distinct overall),
  cues in Hindi/Hinglish/English/Devanagari/emoji, neutral →
  no cue, cue freshness + priority over mood, all 9 mood
  mappings, rotation pools per time/tone + wrap + determinism,
  kids guard (roses/angry/sad never), listening-vs-thinking,
  toggle default ON + key, source guards (no external URLs or
  images, pointer-events none, reduced-motion CSS coverage,
  old abstract layers preserved, chat+call wired).
- `npm run build` — PASS (one transient ENOENT when rebuilding
  while the local test server still held `.next`; clean rebuild
  after stopping it passed). Built CSS contains
  `.world-layer-in`; built chunks contain "World scenes" and
  the scene labels.
- 10x smoke **60/60** (6 routes × 10, slowest 0.170s), run
  twice; local server stopped afterwards.
- Visual: headless Chromium screenshots of `/chat` (dawn scene,
  text readable, face unchanged) and `/settings` (World scenes
  row, English, ON).

## SANNI's test steps (after push + ~2 min deploy, hard refresh)

1. Chat kholo — peeche **samundar ya indradhanush** jaisi asli
   duniya dikhni chahiye (dopahar hai), sirf rang ka dhuaan nahi.
2. Call karo — poori screen uski duniya ban jayegi. Kuch dabana
   nahi hai, **control pura uske paas hai**.
3. Bolo *"samundar kinare chalein"* → samundar; *"barish ho rahi
   hai"* → halki barish; *"gulab ka phool"* → gulab ka bagicha;
   *"taare dekho"* → taaron bhara aasmaan. Duniya tumhari baat
   sun kar badlegi.
4. Pyaar bhari baat → gulab; udaas baat → barish/taare; gussa →
   doobta suraj. Rang ke saath duniya bhi ghulegi, jhatke se nahi.
5. ~45 second ruko — duniya khud dheere-dheere dusri jagah
   badal jayegi (shaam ko sunset, raat ko taare-chand).
6. Settings → Appearance → **World scenes** OFF → purani wali
   abstract background wapas. ON karte hi duniya wapas.

Status: built locally, **not pushed** — SANNI approves the push.
