# Zaara UI Batch 2 — Build Note (LOCAL ONLY, not pushed)

Date: 2026-12-10 ~22:10 IST. Last pushed HEAD: `54988181`. Nothing in this batch was pushed to GitHub or deployed to Vercel. Sync record untouched. SANNI approves the push separately.

Built by two parallel workers (chat UI + app shell/backend) with strict file ownership, then verified by the parent: `tsc` 0 errors, `npm run build` PASS, prod-server smoke test.

## What was built

### 1. Copy buttons + code blocks
- Per-reply copy button already existed on every assistant message — kept, not duplicated.
- Fenced ``` code blocks in replies now render as real code blocks: header with language label + **"Copy code"** button (per-block "copied" confirmation), light syntax highlighting (comments / strings / keywords / numbers, no dependency, no `dangerouslySetInnerHTML`), horizontal scroll. Inline `code` renders as a small pill.
- Content packs: per-field copy (title/description/hashtags) SKIPPED — `formatContentPack()` in `lib/content.ts` returns one plain-text string rendered as ordinary message text; the per-message copy button already copies the whole pack. Per-field buttons would need free-text parsing or `lib/` + API changes.

### 2. Prompt suggestion chips above the input bar (empty chat only)
- New horizontally scrollable chip row directly above the composer, shown only when the chat is empty and not in a call: "Aaj ka pack banao" / "Mere channel ka haal batao" / "Subah ki briefing" (English equivalents otherwise).
- Tap **fills the composer only, never auto-sends** — same behaviour as the existing empty-state chips (untouched).

### 3. Dark mode toggle — already existed
- Settings → Appearance → Light/Dark/System, persisted in `profile.theme` via `lib/theme.ts` + pre-paint script. Extended, not duplicated: viewport `themeColor` now follows the mode instead of hardcoded light `#fdf9f3`.

### 4. Mood background
- Chat already had `MoodScene` (tone scenes, no toggle). Added layout-level tint: time of day (morning gold / afternoon neutral / evening dusk / night deep purple) + tone (warm→soft pink, playful→violet, calm→blue) as a faint `body` radial wash (alpha ≤ 0.16, readable).
- New `lib/mood-bg.ts` (time bands + tone→tint map + `applyMoodBackground()`); pre-paint script sets `data-time` / `data-mood` / `data-mood-bg`. Settings toggle in Appearance, default ON, persisted in `UserProfile.moodBackground` (new keys in all 8 locale files).

### 5. 100dvh + safe-area layout
- Chat root was already `min-h-[100dvh]`. Added `viewportFit: "cover"` + `interactiveWidget: "resizes-content"` in `app/layout.tsx`, `body` 100dvh, and a CSS-only safe-area rule (`.sticky.bottom-0 { padding-bottom: max(0.75rem, env(safe-area-inset-bottom)) }`) so the mobile keyboard does not hide the input.

### 6. Loading state
- New `app/chat/loading.tsx`: glowing Zaara logo (`/avatar/zaara-face.webp`) + skeleton bubbles (Tailwind `animate-pulse`), no plain "Loading...".

### 7. Streaming replies — real, simple path only
- API: `app/api/chat/route.ts` streams for `body.stream: true` on the simple 1-turn path — Groq/OpenRouter `stream: true` and Gemini `streamGenerateContent` SSE forwarded as `data: {"token": ...}` events + final `done` event (model / truncated / canContinue). Stock disclaimer appended as trailing tokens; mid-stream provider break sends `streamError: true` with what arrived kept.
- Client: `lib/chat.ts` `onToken` streaming client with JSON fallback; `ChatBox.tsx` `attemptStreamReply` handles SSE `data:` lines, plain-text chunk streams, and plain JSON (today's server). In-progress placeholder + pulsing cursor, chunk buffer flushed ≤ every ~120 ms, throttled auto-scroll (~150 ms) only when already near the bottom, throttled localStorage persist. Stop mid-stream keeps partial text; empty placeholder removed, never left behind. Transport failure before any text falls back to existing `sendChat`.
- **NOT streamed:** orchestrator tool loop, deep research, deterministic branches (Gmail, code, stocks, digest, etc.) — they need the whole answer before finishing; streaming the orchestrator would require restructuring `runOrchestrator`'s `callModel` contract. Those turns still return JSON and the client falls back automatically. No fake typing delay anywhere.

### 8. Direct entry points on the chat screen
- New section in the chat ⋮ menu after "Customize Assistant": **Workers** → `/workers`, **Browser** → `/browser` (real links, both pages exist), a **Language** row expanding an in-menu picker of all 8 languages calling the real `setLocale` (active language ticked), and a **"Who is using Zaara?"** row expanding the real audience-mode picker saving via `saveProfile` exactly as Settings does (Senior also turns on large text + slower voice). No dead buttons, no duplicated Settings pages.

### 9. Haptics helper
- New `lib/haptics.ts`: `hapticSend` / `hapticSuccess` / `hapticError` / `hapticMedium` / `hapticSelection`, guarded by `Capacitor.isNativePlatform()`, errors swallowed — no-op on web. **Not wired to send yet** — that lives in `components/ChatBox.tsx`; the wiring note is in the file header (`hapticSend()` in ChatBox's `send()`).

### 10. Capacitor prep (config only)
- New `capacitor.config.ts`: live-URL `server.url = https://zaara-your-smart-personal-ai-assist.vercel.app/chat` (static export won't work because of `/api/chat` routes).
- `package.json` (+ `package-lock.json`): Capacitor 7 deps — core/android/cli `^7.6.11`, haptics/splash-screen `^7.0.5`, status-bar `^7.0.6` (cli in devDependencies). `npm install` succeeded (75 packages).
- New `CAPACITOR_SETUP.md`: SANNI's steps on his own computer (Android Studio install, `npx cap add android`, RECORD_AUDIO + WebView `onPermissionRequest` mic notes, debug APK sideload first, Kotlin default, Play Store $25 + no 100% approval guarantee).
- No `npx cap add android`, no APK/AAB built, nothing published.

## Files changed / created

- `components/ChatBox.tsx`, `components/Message.tsx`
- `app/layout.tsx`, `app/globals.css`, `app/chat/loading.tsx` (new), `app/settings/page.tsx`
- `app/api/chat/route.ts`, `lib/chat.ts`, `lib/mood-bg.ts` (new), `lib/haptics.ts` (new), `lib/types.ts`, `lib/memory.ts`
- `locales/*.json` (all 8 — `settings.moodBackground` / `moodBackgroundText` keys)
- `package.json`, `package-lock.json`, `capacitor.config.ts` (new), `CAPACITOR_SETUP.md` (new)

## Verification (parent, after both workers finished)

- `npx tsc --noEmit --incremental false`: **exit 0, 0 errors**.
- `npm run build`: **PASS** (exit 0). `/chat` 27.9 kB, `/settings` 6.38 kB, `/workers` 3.17 kB, `/browser` 3.55 kB.
- Prod-server smoke test (`npx next start`): `/chat` → 200, `/settings` → 200, `/workers` → 200, `/browser` → 200. `POST /api/chat` with correct `messages` shape + `stream: true` and no provider keys → **200 JSON honest offline reply** (`offline: true`), no hang, no empty stream. (An earlier probe with the wrong body shape `{"message": ...}` correctly returned 400 "No messages provided" — test error, not a bug.)
- `npx eslint components/ChatBox.tsx components/Message.tsx`: **0 errors, 3 warnings** — all pre-existing `<img>` vs `<Image>` warnings on untouched lines.

## Honest limits — NOT verified live

- No live browser tap-through (chips, menu pickers, code-copy, mood toggle, streaming render): needs a real run on dev server / Vercel preview after push. Chat pages are client-rendered, so SSR HTML only confirms "Zaara" is present, not the interactive bits.
- **End-to-end streaming with a real provider key not tested** — no `GROQ_API_KEY` / `OPENROUTER_API_KEY` / `GEMINI_API_KEY` in this environment. Needs a key + live check to see tokens arrive.
- Native behaviour (haptics buzz, status bar, splash, mic permission, APK) — no Android Studio / device here; needs SANNI's computer per `CAPACITOR_SETUP.md`.
- Haptics not wired to the send button yet (one-line follow-up in `ChatBox.tsx`).
- Orchestrator/research/deterministic branches still return JSON, not streams (by design — see §7).
- Note: during the parallel build, the first `tsc` runs briefly showed stale errors (missing `settings.moodBackground` keys in some locales; `flushStreamText` used before declaration while the other worker was mid-edit). Both resolved once both workers finished; final full non-incremental `tsc` and the production build are clean.
