# Live NASA + YouTube + Browser knowledge fix — 2026-12-13

Base HEAD `131e3c71`. **NOT pushed** — SANNI approval pending.

## Problem (SANNI transcript, Live call)

- Zaara said on a Live call that she cannot directly run YouTube
  links or search ("mera system abhi iske liye allow nahi karta") —
  wrong: chat CAN search YouTube and open pasted YouTube links as a
  preview/player card.
- Satellite/NASA talk confused her: SANNI had added the NASA API key
  and asked her to look at the satellite view; she did not explain
  NASA data vs live satellite camera, nor guide him to the chat
  commands that already work ("aaj ki NASA photo dikhao" etc.).
- SANNI add: "YouTube chrome browser ye sab aur live btay bhi" —
  Live persona must know and tell YouTube, in-app Browser, Chrome
  extension and NASA satellite data, with honest limits.
- Chat: pasting the assistant's satellite explanation into Zaara
  chat answered "Sorry, that couldn't be made right now".

## Root cause of the chat false trigger

The pasted text contains the noun "photo" and, many words later,
the soft verb "karna" ("satellite ko chalana ya control karna nahi
hoga"). With a photo already in the chat, `detectFalIntent` fired
fal generation, which failed with the generic sorry line. A
statement ABOUT making was treated as a request TO make.

## Fix

### Live persona (`lib/gemini-live-core.ts`)
New `NASA_YOUTUBE_BROWSER_LIVE_LINE`, included in
`buildLiveSystemInstruction`:
- NASA connected via SANNI's own server key; chat commands
  "aaj ki NASA photo dikhao" (APOD), "asteroid paas aa raha hai",
  "space weather", "earth events" fetch real NASA data.
- Satellite DATA, not a live satellite camera view; never controls
  any satellite — explain warmly, offer the NASA photo command.
- On the voice call she cannot fetch/show it herself, so she guides:
  Back to typing, write the command in chat. Never claim NASA or
  satellite connection is impossible.
- YouTube: chat CAN search videos/channels and open pasted
  watch/Shorts/live links as preview/player with real title/channel;
  cannot watch or read transcript, never invent a summary. Spoken
  link on call → ask to paste it or type
  "YouTube par <topic> search karo" in chat. Never say the system
  does not allow YouTube links/search.
- In-app Browser page (menu → Browser, /browser): bigger page,
  reader view, full screen — guide there.
- Chrome extension: computer Chrome only, free unpacked install,
  reads current tab only on user tap, never silently, never
  history/other tabs; phone Chrome does not support it the same way.
- Honest limit stated plainly: a website cannot control the user's
  own Chrome tabs/history (browser security boundary); preview
  card, Browser page and tap-to-read extension are the real routes.
- Rule: whenever chat can do what the call cannot, say exactly that
  and give the typed command; "I cannot" alone is wrong.

### Chat/classic persona (`lib/persona.ts`, EN + HI)
Same knowledge appended to the NASA line in both personas:
satellite data not live view, YouTube search/open preview, Browser
page, no watching/transcript invention, call → guide to chat,
extension tap-only, website cannot control Chrome tabs/history.

### Fal/image false-trigger guard (`lib/fal-intent.ts`, `lib/image-gen.ts`)
- Quoted words are reported speech, not orders — "'video banao'
  bolo" pasted into chat never generates (`stripQuotedSpeech`,
  `mediaTokens`).
- The make-word must sit near the media noun (imperative within 12
  tokens); a verb many words away in an explanation does not count.
- Soft want-words ("karna", "chahiye", "banega", "banane") only
  count in short direct asks (≤160 chars) with the verb within 4
  tokens of the noun.
- Bare "is photo ka video" only in short asks.
- `mentionsPhoto` ignores quoted photo mentions.
- `wantsImage` shares the guard: quoted speech stripped, verb must
  sit within 12 tokens of the image noun; NASA veto unchanged.
- Real requests preserved: "meri is photo se video banao",
  "video chahiye", "is photo se video banane", verb-first
  "banao ek video meri photo se", avatar, detailed long prompts
  with the imperative near the noun.

## Verification

- New `scripts/check-live-knowledge.mjs` **43/43** (pasted satellite
  text, quoted order, distant-karna explanation, questions, content
  pack, NASA veto; real requests preserved; Live line + persona
  EN/HI knowledge assertions; wantsImage guard).
  `package.json`: `check:live-knowledge`.
- All 28 check scripts PASS (medical 90, connectors 101, language
  95, nasa 56, phase51100 112, mobile-audit 30, UI-English PASS…).
- `tsc --noEmit` clean, `npm run build` PASS.
- Smoke **60/60** (6 routes × 10, local production server, all 200).
- Secret scan clean on changed files; no key anywhere — NASA key
  stays server-env only. Persona warmth/voice/face/pricing untouched.

## Files

Changed: `lib/gemini-live-core.ts`, `lib/persona.ts`,
`lib/fal-intent.ts`, `lib/image-gen.ts`, `package.json`.
New: `scripts/check-live-knowledge.mjs`, this note.

## Phone test after push

1. Live call: "tumhare paas satellite connection hai, abhi view
   dikhao" → warm explanation (NASA data, not live camera) +
   "Back to typing karke 'aaj ki NASA photo dikhao' likho".
2. Live call: "YouTube par GitaTalk search karo" / speak a YouTube
   link → guides to paste/type in chat, never "system allow nahi
   karta".
3. Live call: "Chrome browser control kar sakti ho?" → honest
   limit + Browser page / extension route.
4. Chat: paste the satellite explanation again → normal reply, no
   "Sorry, that couldn't be made".
5. Chat: own photo + "video banao" → fal video as before.

Pushed: commit 1be55db5 (parent 131e3c71), 2026-12-13. Stamp rides next push.
