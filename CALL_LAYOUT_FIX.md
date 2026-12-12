# Call layout fix — avatar jump while thinking (2026-12-12)

SANNI (phone screenshots ~13:41 IST): "Thinking karte wakt uper Chal
jaata hai" — corrected: "Katta nhi bs uper chal jaata hai" (not
cropped, it just moves up). Pure position jump between call states.

## Cause (evidence)

The call overlay centre column (`components/ChatBox.tsx`) was
`flex-1 flex-col justify-center overflow-y-auto` with variable-height
children below the avatar: live interim text, fallback/camera/see-you
notes, the caption block (up to `max-h-44`), and the speaking bars.
Centring a column whose height changes per state moves the avatar:
the taller the text below, the higher she sits. While thinking, the
previous caption/notes are still mounted, so she jumped up; while
speaking with a short caption she sat lower/centred.

Layout model from the actual classes (avatar top, px from screen top):

| Viewport | Listening | Thinking | Speaking | Thinking+notes |
|---|---|---|---|---|
| 360×640 | 76 | 6 | 46 | −18 |
| 390×844 | 168 | 98 | 138 | 74 |
| 360×740 | 126 | 56 | 96 | 32 |

Up to ~90px of jump between states. The sway/breathing animations
(translateY −4…−6px) were not the cause — two orders smaller.

Second bug found in the same screenshots: name/status/duration/
caption/control labels were invisible — `MoodScene` is an
absolutely-positioned layer and painted over the static content rows.
All content rows now carry `relative z-10`.

## Fix (components/ChatBox.tsx only)

- Centre column is now anchored from the top (`justify-start`,
  `overflow-hidden`, `min-h-0`): fixed 2dvh spacer, fixed-height
  talking/name/status/duration rows. Avatar top is a pure function
  of viewport height — identical in listening/thinking/speaking,
  camera on/off, captions appearing or not.
- All variable text (notes, interim, caption, voice note) moved
  into a shrinkable zone BELOW the avatar (`flex-1 min-h-0`); the
  caption scrolls inside it. Speaking bars get a reserved 24px row
  in every state.
- Avatar size keeps `min(72vw, 44dvh, 400px)` plus a
  `calc(100dvh - 400px)` budget cap so the circle always fits short
  phone screens with browser chrome (360×640: 259→240px; tall
  screens unchanged, 390×844 stays 281px).
- Header/back padding slightly tightened; diagnostics panel capped
  at 18dvh with its own scroll so it can only shrink the caption
  zone, never move her.
- Everything else untouched: mood glow palettes/animation,
  lip-sync, blinking, head-tilt sway (transform-only, never moves
  the layout box), Live/classic call, "● Zaara can see you" badge,
  English chrome, 44px+ targets, no self-view.

New avatar top (all states, computed): 360×640 → 101px,
390×844 → 105px, 360×740 → 103px, 1280×800 → 104px. Constant.

## Verify

- tsc 0 errors, build PASS, UI-English PASS.
- Layout computation above (old vs new, 4 viewports × 4 states).
- 10x smoke 60/60 (6 routes × 10 rounds, slowest 0.122s; first
  attempt was invalidated by a parallel build churning `.next` in
  the same workspace — re-run clean after rebuild, fix confirmed
  in the built chat chunk).

## SANNI test steps

1. Wait ~2 min after push, hard-refresh, open chat, start a call.
2. Talk, then stay quiet while she thinks, then let her speak —
   her circle must stay in exactly the same place in all three.
3. Camera ON/OFF — same position; "● Zaara can see you" still shows.
4. Name, status, timer and captions should now be visible too.
