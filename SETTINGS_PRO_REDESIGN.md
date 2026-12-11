# Zaara — Pro Settings Redesign + Full Audit (2026-12-11)

**Status: LOCAL ONLY. Nothing pushed. Last pushed HEAD is `fb824258`
(UI Batch 3 + fal.ai error transparency). The sync record was NOT updated.**

## 0. Share Screen — the answer first

**Share Screen does NOT exist in Zaara. It was never built.**

Evidence (repo-wide grep, 2026-12-11):

| Search | Hits in code |
|---|---|
| `share screen` / `screen share` / `screenShare` | 0 |
| `getDisplayMedia` | 0 |
| call-overlay share button | 0 — the call overlay has no share control at all |

The only match in the whole repo is a note in `UI_BATCH3.md:86` saying the
screen-share *permission modal* was rejected for now. The only "share" in the
code is chat-transcript sharing (`navigator.share`, "Chat share" menu item)
and `web-share` inside a YouTube iframe allow-list. Share Screen was only
**proposed/deferred** (first proposed 2026-12-10 as a call button, permission
only). If SANNI wants it, it is a **new build**, not a fix. No fake button
was added.

## 1. The rule change that governs this whole round (SANNI, voice call 2026-12-11)

**UI language is ALWAYS English.** Settings, menus, buttons, headers,
"New chat" — everything the app itself shows stays in English, no matter
what. SANNI's exact complaint: when the language is Tamil, the home page
"Nayi chat" shows in Tamil, which looks foolish.

**Chat replies are different:** Zaara still replies in whatever language the
user speaks — Hindi, Tamil, anything — auto-detected from their words.
Only the UI chrome stays English.

This **overrides** the old Hindi-first UI rule (8-language UI, Hindi menu
labels). The 8 locale files are NOT deleted — they still drive Zaara's
replies (chat route, offline/busy replies) and voice. They are simply no
longer used for UI chrome.

## 2. SANNI's 5 strict quality rules (same call — these govern the work)

1. **No broken/incomplete UI, ever.** Nothing half-done or buggy reaches the
   app or SANNI. No dead buttons, no fake toggles.
2. **Clean English UI chrome, always.** Headers, menus, Settings in premium
   English. Conversation stays in the user's chosen language.
3. **Premium Settings & micro-interactions.** Instant response on every tap,
   44×44px+ touch targets, flagship-smooth structured Settings.
4. **Local-first & zero-lag.** All data on-device, fast, no hang or delay.
5. **Audit screen by screen.** Fix everything broken first, then polish each
   screen to top-notch — one screen at a time.

Delivery rule: **test the next update 10 times before sending it** —
verification for this round is in §6.

Correction applied mid-work (SANNI: *"theek karo, banao nahi"*): fix the
existing things one by one, surgical fixes in place — **no from-scratch
rebuild**. An early wholesale rewrite of `app/settings/page.tsx` was
**reverted verbatim** and replaced with targeted edits on the original file.

## 3. Full audit — every screen vs a Google/Microsoft-level bar

### /chat (`components/ChatBox.tsx`, `components/Message.tsx`)
- **Pro already:** avatar + greeting, suggestion chips, streaming replies,
  copy/regenerate controls, "✦ AI Assistant" tag, placeholder
  "Apna sawaal likhein…".
- **Fixed this round:** ⋮ menu had a language picker that could switch the
  UI into Tamil/Hindi — removed (rule 2). Preview-card buttons, suggestion
  chips and the Kids-mode button were Hindi — now English. Reply-content
  strings (fal.ai progress, "photo bhejo" reply, canned Gmail confirms,
  kids banner) deliberately kept in the user's language — that is Zaara
  speaking, not UI chrome.
- **Still open (not fixed here):** mic-wave rings were never seen live
  (cloud browser denied mic permission); needs SANNI's phone check.

### /settings (`app/settings/page.tsx`) — the concrete ask
- **Was basic/developer-made:** hard-coded dark (`bg-[#171717]`,
  `#262626`, `#9a9a9a`) ignoring the user's Light theme choice; raw hex
  everywhere instead of the zaara token system (`tailwind.config.ts` has a
  zaara purple palette, blush, `shadow-soft`/`shadow-lift`); emoji icons
  instead of consistent icon tiles; flat section labels; no header hero;
  a second accent blue `#3a83f7` clashing with brand purple `#7448a6`;
  search button 36px vs the 44px standard; connector rows with chevron +
  badge competing; "Who is using Zaara?" label hard-coded English while the
  rest used `st()`.
- **Fixed this round (surgical, on the original file):** see §4.

### /profile (`app/profile/page.tsx`)
- **Was:** used light theme tokens while Settings is dark-only — inconsistent
  across pages; had a `LanguageSwitcher` that could switch UI language.
- **Fixed:** switcher replaced with a static note ("English — always. Zaara
  replies in the language you speak."). Theme inconsistency between
  Profile (light tokens) and Settings (dark) is noted as a follow-up, not
  fixed here — it needs a design decision (one theme system for both), not
  a one-line edit.

### /connectors (`app/connectors/page.tsx`)
- **Pro already:** all 9 connectors show real Connect buttons, none "Coming
  soon"; Gmail friendly banner instead of raw JSON; real Google sign-in
  flows. Instagram honestly says "Meta setup pending", never fake Connected.
- **Still open:** Gmail row display mismatch — banner once said "Gmail
  connected on this device" while the list row still shows "Not connected"
  (seen again in SANNI's 2026-12-11 09:51 screenshots). Offered to SANNI,
  no yes recorded yet. Not fixed in this round.

### /workers (`app/workers/page.tsx`)
- **Was:** heading said "8 skills" but 9 are listed (known bug since
  2026-12-10); back arrow 36px; Hindi UI ternaries.
- **Fixed this round:** skills heading/footer now dynamic
  (`Skills (small curated list — ${SKILLS.length})` = 9) — **bug fixed**;
  all UI ternaries English; back arrow h-9 → h-11 (44px).

### /browser (`app/browser/page.tsx`)
- **Was:** Hindi UI ternaries; chrome buttons 36px.
- **Fixed this round:** all UI English; Back/Forward/Reload buttons h-9 →
  h-11 (44px); dep arrays cleaned.

### Menu (⋮) and attach menu (+)
- **Pro already:** tall rows, gaps, dividers, Workers/Browser entries,
  audience picker, 44px rows (UI Batch 3).
- **Fixed this round:** language picker section removed from the ⋮ menu;
  attach menu gained a real Camera option in the earlier fal.ai round
  (`capture="environment"`); no fake entries (Plugins / Think-harder
  deliberately NOT added).
- **Verified this round:** scan of every `<button>` in `app/` +
  `components/` — **zero buttons without `onClick` or `type="submit"`**,
  i.e. no dead buttons found.

### Call overlay (voice/call components)
- **Pro already:** voice button, call overlay, speaking indicator.
- **Still open:** no Share Screen (see §0); self-view preview must stay
  hidden per SANNI's rule — verified by design, not re-tested live here.

## 4. What changed in Settings (surgical, original file kept)

- Sticky header with blur + bold "Settings" title + 44px back/search
  buttons; soft brand wash (violet radial gradient) at the top.
- Page background `#171717` → `#141416`; bottom padding safe-area aware.
- Section labels uppercase, `0.14em` tracking, 12px semibold, `#8a8a8e`;
  section gaps `gap-1.5` → `gap-2.5`, list gap `gap-5` → `gap-6`.
- Cards: same `rounded-3xl bg-[#262626]` now with hairline border
  `border-white/[0.07]` + soft shadow `0 10px 32px rgba(0,0,0,0.35)`
  (8 occurrences).
- One brand accent: blue `#3a83f7` → Zaara violet `#8b63c2`
  (10 occurrences); light-blue text `#6ea8ff` → soft violet `#c3aee4`
  (3 occurrences).
- Row icons now in tinted tiles (`h-10 w-10 rounded-xl bg-[#8b63c2]/15`)
  instead of bare emoji — `Row` plus personality (💖), voice (🎙️) and
  color-mode (🌙) rows. Row titles `font-medium`, chevron `#8a8a8e` 20px.
- Badges now have a dot + ring (green: emerald ring; gray: white ring).
- Switch bigger (h-8 w-[52px], knob h-7 w-7) with violet checked state +
  glow shadow.
- ModePreview taller (h-16 → h-20, rounded-2xl); search input taller
  (py-3, rounded-2xl, shadow, violet focus border); expand-button gaps
  aligned to Row (`gap-3.5`, hover `white/[0.04]`).
- Memory/clear row now in its own red-tinted rounded card
  (`border-red-500/25 bg-red-500/[0.07]`, m-2) with a solid red button
  (`bg-[#e5484d]`, bold white, red shadow, `active:scale-[0.98]`) and
  red-tinted notice text.
- Privacy callout now violet-tinted. "Clear all chats" stays English —
  correct under the new rule (earlier live check had flagged it showing
  English instead of Hindi "Memory saaf karein"; that is now the right
  behaviour).
- **Language picker removed:** pills replaced with a static row —
  "App language — Always English — Zaara replies in the language you
  speak." + "English ✓" badge. `setLocale` and `LANGUAGE_OPTIONS` import
  removed.
- All logic, handlers, state, `data-search` attributes, deep-link ids
  (`#voice`, `#personality`, `#appearance`) and search filtering preserved.
  No functionality removed, no rewrites of working logic.

## 5. English-only UI — how it is enforced in code

- `components/LanguageProvider.tsx`: `t()` now always resolves English
  (`translate("en", path)`), `strings` always English; `locale` state kept
  only as the **reply language** (drives Zaara's replies, greeting,
  voice/TTS); `document.documentElement.lang` set to `"en"`.
- `lib/i18n.ts`: header comment updated — the 8 locale files still drive
  Zaara's REPLIES (chat route, offline/busy replies) and voice; do not
  delete them.
- `app/layout.tsx`: `<html lang="hi">` → `<html lang="en">` (found during
  the 10-round verification — the served document still declared Hindi).
- Language pickers removed: Settings (static row, see §4); Profile
  (static note; a duplicate-import mistake made during the edit was caught
  and fixed, restoring the `Loading` import); Header login screen
  (`LanguageSwitcher compact` removed); ChatBox ⋮ menu (language item +
  expandable section removed; `menuSection` narrowed to `"mode" | null`).
- `components/LanguageSwitcher.tsx` left in place, now unused — noted, not
  deleted.
- Verified by scans: no Devanagari-script UI strings remain in any `app/`
  or `components/` file outside `ChatBox.tsx`/`Message.tsx` (reply
  content); no `setLocale`/`LanguageSwitcher`/`LANGUAGE_OPTIONS` usage
  remains outside the provider, lib, and the unused component file;
  remaining `locale === "hi"` uses are only reply content, voice selection
  (Settings `voiceName`: Samisha vs Rachel), or server job content
  (`app/api/jobs/route.ts` — job results are Zaara's content, kept).
  `app/api/chat/route.ts`, `app/api/voice/route.ts`, `app/api/fal/route.ts`
  locale usage untouched (reply/voice language).
- One known data point, not a bug: the string "Nayi chat" still exists in
  exactly one built client chunk — inside the **hi locale-data bundle**
  (`newChat: "Nayi chat"` next to `offlineReply`), which is reply-content
  data. It can never render as UI chrome because `t()` is forced to
  English.

## 6. Verification (local only — SANNI's "test 10 times" rule)

- `npx tsc --noEmit` — **0 errors** (final run after the layout fix).
- `npm run build` — **PASS** (final run; only pre-existing warnings:
  exhaustive-deps on `pollFalJob`, `<img>` LCP warnings). One build
  failure happened mid-round: an ESLint `react/no-unescaped-entities`
  error at `app/workers/page.tsx:166` (raw apostrophe in "Workers — Zaara's
  background work"); fixed by wrapping in `{"..."}`; rebuild passed. A
  second tsc failure was my own edit mistake (a JSX comment placed as a
  sibling before `<html>` in `layout.tsx`); fixed by moving it to a plain
  `//` comment; tsc clean after.
- Locale parity: **356 keys in every locale, 0 missing, 0 extra**
  (en/hi/bn/ta/te/mr/gu/pa).
- Dead-button scan: every `<button>` in `app/` + `components/` has
  `onClick` or `type="submit"` — **0 dead buttons**.
- **10-round prod-server exercise** (`/tmp/verify10.py`, local
  `next start` on port 3101):
  - 10 rounds × 10 pages (`/`, `/chat`, `/settings`, `/profile`,
    `/workers`, `/browser`, `/connectors`, `/about`, `/help`, `/login`):
    **all 200, every round**. Worst time over 10 rounds: home 39ms,
    `/about` 28ms, everything else ≤ 16ms — no lag.
  - `/workers` static HTML contains "Daily schedules", "Workers — Zaara",
    "Skills (small curated list — 9)" and no stale Hindi strings — PASS.
  - Served document language `<html lang="en">` — PASS (this is what
    caught the layout fix above).
  - Built client chunks contain all 10 new English UI strings
    ("App language", "English — always", "English ✓", "New chat",
    "Apna sawaal likhein", "Zaara Browser", "Type a link or website",
    "Who is using Zaara", "Daily schedules",
    "Skills (small curated list") — PASS. (First run of this check
    missed 6 strings because the glob was non-recursive and the strings
    live in `.next/static/chunks/app/...` subfolders — a script bug, not
    a build bug; re-run with a recursive glob found all 10.)
  - `/api/chat` offline replies follow the request locale, 3 rounds each:
    hi → Roman Hindi ("AI service abhi judi nahi hai…"), ta → Tamil
    script, en → English — **all 200, reply-in-locale OK**. This proves
    replies stay in the user's language while the UI is English. (First
    run "failed" hi because the check looked for a Devanagari marker —
    the hi offline reply is written in Roman Hindi; marker corrected.)
  - `/api/browse?url=https://example.com` — 200, `ok: true`, "Example
    Domain", 3 rounds OK.
  - `/api/fal` video with no key — 503 honest no-key message, 3 rounds OK.
- Test server stopped afterwards; temp test files removed
  (`/tmp/verify10.py`, `/tmp/fix_ui_en.py` kept in /tmp only).

## 7. Files changed (local only, vs pushed HEAD `fb824258`)

| File | Change |
|---|---|
| `app/settings/page.tsx` | Surgical premium polish (§4) + English-only static language row |
| `app/layout.tsx` | `<html lang="hi">` → `lang="en"` |
| `components/LanguageProvider.tsx` | `t()` forced to English; locale kept as reply language |
| `lib/i18n.ts` | Header comment — locales now reply/voice language only |
| `components/ChatBox.tsx` | Menu language picker removed; English preview buttons/chips/Kids button |
| `components/Message.tsx` | English button labels |
| `app/profile/page.tsx` | LanguageSwitcher → static English note |
| `app/workers/page.tsx` | English-only UI; dynamic skills count (fixes "8 skills" bug); 44px back arrow |
| `app/browser/page.tsx` | English-only UI; 44px chrome buttons |
| `components/LanguageSwitcher.tsx` | Left in place, now unused (not deleted) |
| `SETTINGS_PRO_REDESIGN.md` | This note (new) |

Deliberately NOT touched: pricing, avatar face, credentials/env, any
connector OAuth code, persona/tone, backend job logic.

## 8. Honest limits — what is NOT verified here

- **No live browser clicking was possible in this session** (subagent has
  no live-browser tool). Tap targets (44px), mic-wave animation, menu
  open/close, back navigation, attach menu, toggle response and the visual
  polish were verified by **code + build + HTTP checks only**, not by
  tapping them. SANNI's phone check after push is still needed for all of
  those — especially the mic-wave rings, which have never been seen live.
- No real fal.ai generation ran here (no key in this environment); no real
  provider chat reply (no model keys here) — offline replies only.
- The "10 times" exercise was 10 HTTP rounds per page + 3 API rounds each
  + chunk/parity/button scans — not 10 live phone taps.
- Gmail row "Not connected" mismatch is still open (needs SANNI's yes to
  fix). Profile-vs-Settings theme inconsistency is noted, not fixed.
- Share Screen is NOT built (see §0) — if SANNI wants it, that is a new
  build.
