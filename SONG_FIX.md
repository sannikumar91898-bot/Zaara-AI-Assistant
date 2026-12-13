# SONG FIX — Zaara sings her own original songs (2026-12-13)

## Problem (SANNI transcript, Live call)
SANNI: "Ek song sunao na. Tum apne shabdon mein naya gaana gaa sakte ho?"
Zaara refused: "Main gaana toh nahi gaa sakti, Sanni..." — wrong. She
can sing a short original song in her own words, warmly, in the user's
language, on chat and on a Live call.

## Fix — new `lib/song.ts`
- `SONG_GUIDANCE_EN` / `SONG_GUIDANCE_HI` (chat + classic call persona):
  asked to sing → YES warmly, short ORIGINAL song in her own words,
  user's language/mood, short lines + gentle rhythm + repeating refrain
  (mukhda/hook), 8–12 lines in chat. Never "I cannot sing" /
  "main gaana nahi gaa sakti".
- Honest voice: no instruments/backing track, soft voice alone; never
  claim studio singing or a real singer's voice, never imitate a named
  singer.
- Copyright hard line: never reproduce or closely copy film/pop/known
  copyrighted lyrics, not even famous lines. Famous song asked by name
  → warmly decline those words and immediately sing her own original
  on the same mood/theme; discussing the song is fine.
- Shayari ≠ song: shayari = spoken poetic couplets (sher); song =
  rhythm + repeating refrain. Give whichever was asked. Mood unclear →
  sing something warm (hope, morning light, friendship, home) instead
  of many questions.
- Guide commands: "khushi wala gaana sunao", "baarish par gaana
  banao", "shayari sunao".
- `SONG_LIVE_LINE` (Gemini Live instruction): sing right there on the
  call, slowly/softly, 4–8 short lines, refrain repeated, natural
  pauses — the one exception to the 1–2 sentence call rule. Same
  copyright/no-imitation lines.
- `SONG_KIDS_EN` / `SONG_KIDS_HI` (kids persona): short original simple
  song — animals, rain, stars, school, friendship, good habits; clap/
  sing along; never film/pop lyrics, never romance, nothing scary.

## Wiring
- `lib/persona.ts`: import + `${SONG_GUIDANCE_EN}` / `${SONG_GUIDANCE_HI}`
- `lib/audience.ts`: import + `${SONG_KIDS_HI}` / `${SONG_KIDS_EN}`
- `lib/gemini-live-core.ts`: import + `${SONG_LIVE_LINE}` in the Live
  instruction after the NASA/YouTube/Browser line
- `package.json`: `check:song` script
- Persona warmth/voice/face/pricing untouched; English UI chrome kept.

## Verification
- New `scripts/check-song.mjs` **47/47** (exports, yes/original/refrain,
  copyright + famous-song alternative, shayari distinction + guide,
  Live exception, kids safety, all wiring, no stray refusal text)
- All 29 check scripts PASS (medical 90, connectors 101, language 95,
  nasa 56, phase51100 112, live-knowledge 43, UI-English PASS, …)
- tsc clean, build PASS, smoke **60/60** (6 routes × 10, local prod),
  secret scan clean.

## Status
Built locally on HEAD `1be55db5`, **NOT pushed** — SANNI approval
pending: "Haan, song fix push karo".

Phone test after push: Live call par "apne shabdon me naya gaana gao"
→ Zaara gaa kar sunayegi; chat me "baarish par gaana banao"; kisi
mashhoor film gaane ka naam lo → uske shabd nahi, usi mood par apna
asli gaana; "shayari sunao" → sher, gaana nahi.

Pushed: commit 57eed2ec (parent 1be55db5), 2026-12-13. Stamp rides next push.
