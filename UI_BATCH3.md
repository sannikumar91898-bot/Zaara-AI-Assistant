# UI Batch 3 — Chat input + mic, menu polish, settings/profile polish

Built locally 2026-12-11. **Not pushed** — SANNI approves the push separately.
Last pushed HEAD at build time: `4c086d2b`. Sync record untouched.

SANNI agreed the order: Chat Input + Mic first, then Menu, then Settings.
Two audit pastes (design review + architecture blueprint) were evaluated first;
only the parts that fit SANNI's own decisions were built — see "Deliberately
NOT built" below.

## Part 1 — Chat input + mic + AI tag

- **Composer breathing room** (`components/ChatBox.tsx`, `app/globals.css`):
  sticky bottom bar `px-4 pb-3` → `px-5 pb-4`; form `px-2 py-2` → `px-3 py-2.5`;
  safe-area rule in globals.css now `max(1rem, env(safe-area-inset-bottom))`
  (was 0.75rem). Input no longer hugs the screen edges.
- **Mic glow / wave** (`components/MicButton.tsx`, `tailwind.config.ts`,
  `app/globals.css`): while listening, two pink rings expand out from the
  mic button and fade (`animate-mic-wave`, 1.6s, 0.8s stagger) on top of the
  existing pulse-ring. CSS only — the listening logic (Web Speech, mic
  checks, error handling, ElevenLabs fallback) is **untouched**.
- **Placeholder** (`locales/*.json`, key `chat.placeholder`): now
  "Apna sawaal likhein…" in Hindi, with the natural equivalent in each
  locale — en "Type your question…", bn "আপনার প্রশ্ন লিখুন…",
  ta "உங்கள் கேள்வியை எழுதுங்கள்…", te "మీ ప్రశ్న రాయండి…",
  mr "तुमचा प्रश्न लिहा…", gu "તમારો પ્રશ્ન લખો…", pa "ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ…".
- **"AI Assistant" tag** (`components/ChatBox.tsx`, new key `chat.aiTag`):
  small `✦ AI Assistant` pill in the top bar, between New Chat and the ⋮
  menu. Honest transparency only — it changes nothing about how Zaara
  talks; her warm, loving tone stays exactly as SANNI chose it.

## Part 2 — Menu polish

- **⋮ menu** (`components/ChatBox.tsx`): rows `py-2` → `py-2.5` with
  `min-h-[44px]` and `gap-3.5`, container `p-1.5` → `p-2`, border
  `white/10` → `white/15`, shadow `shadow-lift` → deep
  `0 20px 60px rgba(0,0,0,0.7)` so the open menu lifts off the screen
  below. Groups now separated by dividers: Voice/Customize |
  Workers/Browser/Language/Mode | Search/Clear/Share/Export |
  Settings/Help.
- **Back-arrow hit targets**: hamburger and ⋮ in the chat top bar
  `h-9 w-9` → `h-11 w-11` (44px touch target). Same for the Settings and
  Profile back arrows.
- **"+" attach menu**: rows `py-2 text-sm gap-2` → `py-2.5 text-[15px]
  gap-3 min-h-[44px]`, icons bumped to `text-lg`, container `p-2` with the
  same deep shadow. (Preview chip with Remove ✕ already existed.)

## Part 3 — Settings + persona/profile polish

- **Connector badges** — verified already present and real, no change:
  every connector row in Settings (`app/settings/page.tsx`) and on the
  Connectors page shows a real Connected / Disconnected badge from device
  state or the live server status route. Nothing faked.
- **Theme** (`app/settings/page.tsx`): selected Light/Dark/System keeps its
  blue ring and now also shows a " ✓" on its label.
- **Language pills**: selected pill now shows " ✓" in Settings, in the chat
  ⋮ menu (already had it), and in `LanguageSwitcher` (Profile page).
- **Persona cards**: tone cards and audience-mode cards now get a corner
  checkmark badge (blue circle, top-right) when selected, on top of the
  existing blue border + fill. Titles bumped to `text-[15px] font-semibold`
  so title vs subtext is clearly different.
- **Toggles**: verified already aligned — every Switch sits as the
  right-hand child of the same `Row` flex layout (avatar, bigger text,
  mood background). No change needed.
- **Destructive actions**: "Memory saaf karein" (Settings) and "Clear
  memory" (Profile) are now red boxes — `border-red-500/50 bg-red-500/15
  text-red-300`, bold, with a ⚠️ prefix — instead of a thin outline
  button. The button still does exactly what it did before (delete all
  sessions + clear memory); only the styling changed.
- **Privacy note**: the "Your name and chats are stored on this device
  only" row is now a highlighted callout — blue-tinted rounded box
  (`border-[#3a83f7]/30 bg-[#3a83f7]/10`) — impossible to miss.
- **Profile name input**: verified already correct — solid border +
  visible focus ring (`focus:border-zaara-400 focus:ring-2`). No change.

## Deliberately NOT built (SANNI's own decisions win over the audits)

- **Tone rewrite**: the audits wanted a dry, direct assistant tone.
  Rejected — SANNI chose Zaara's warm, loving, close-person style on
  2026-12-08; that is her identity. No persona/tone text touched.
- **English-only headers**: the blueprint wanted uniform English system
  headers. Rejected — UI stays Hindi-first with all 8 languages.
- **Backend database for connector status**: rejected — Zaara is
  local-first by design; status stays device-local (+ live server status
  route where it already exists). No DB built.
- **Screen-share permission modal**: rejected for now — screen share
  itself is not built yet; a modal for a feature that doesn't exist would
  be a dead button.
- **Instagram OAuth / fake connectors**: nothing faked — no fake
  "Connected", no fake buttons. Instagram connect still needs SANNI's own
  Meta app setup (separate work, not this batch).

## Files changed

- `components/ChatBox.tsx` — AI tag, 44px hit targets, menu grouping/
  shadow/rows, composer padding, attach-menu rows + icons
- `components/MicButton.tsx` — listening wave rings (visual only)
- `components/LanguageSwitcher.tsx` — ✓ on the active language pill
- `app/settings/page.tsx` — back arrow, language ✓, tone/audience corner
  checkmarks, theme ✓, red clear button, privacy callout
- `app/profile/page.tsx` — back arrow, red clear-memory button
- `app/globals.css` — composer safe-area 1rem, `animate-mic-wave` in the
  reduced-motion kill list
- `tailwind.config.ts` — `mic-wave` animation + keyframes
- `locales/{en,hi,bn,ta,te,mr,gu,pa}.json` — new placeholder text per
  locale + new `chat.aiTag` key ("AI Assistant", standard label, same in
  all 8)

## Verification (local, 2026-12-11)

- `npx tsc --noEmit`: **0 errors**
- `npm run build`: **PASS** — /chat, /settings, /profile, /workers,
  /browser, /connectors all built
- Locale parity: **356 keys in every locale, 0 missing, 0 extra**
  (checked with a script across all 8 files)
- Prod smoke test (local server, stopped afterwards): `/chat`,
  `/settings`, `/workers`, `/browser`, `/profile`, `/connectors` → all
  **200**. Built chat chunk contains "Apna sawaal" and the mic-wave CSS
  is in the built stylesheet.

## Honest limits — not live-verified

- Nothing here has run on SANNI's phone yet. The mic wave animation,
  the AI tag, menu spacing and Settings visuals need his phone check
  after push (no live mic test was possible in this environment — the
  voice flow code itself was not changed, only the visuals around it).
- Toggles alignment and connector badges were verified by code review
  only, not by screenshot.
- No pricing, avatar face, persona/tone, or credential files touched.

## Pushed — 2026-12-11 ~08:30 IST
UI Batch 3 pushed to GitHub `sannikumar91898-bot/zaara-ai-assistant` (main) at commit `fb824258166702ef3e33a38f4472b8223b827b4d` (parent `a0098ba8`), SANNI-approved, together with the fal.ai error-transparency + Camera fix. Remote SHA-256 check 21/21 MATCH. Vercel auto-redeploys from main (~2 min). SANNI must hard-refresh/reopen the chat on his phone before testing (mic wave, safe-area, menu/back arrows, settings checkmarks + red Memory button).
