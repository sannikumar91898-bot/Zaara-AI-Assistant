# Share — Build Note (2026-12-11)

Share sheet for Zaara chat. This is a SHARE modal, **not** screen
capture — there is no `getDisplayMedia` / screen recording anywhere.

## What was built

New component `components/ShareModal.tsx`, wired to the existing ⋮ menu
"Share Chat" entry in `components/ChatBox.tsx` (which was previously a
direct share-or-copy call with no visible sheet — now it opens the modal).

- **Copy Link** — copies ONLY the clean public app URL
  `https://zaara-your-smart-personal-ai-assist.vercel.app/chat`
  (new `APP_CHAT_URL` constant in `lib/config.ts`). Chats are
  local-first, so no per-chat cloud link exists and none is invented.
- **Copy Chat** — copies the whole conversation as plain text
  (`You: …` / `Zaara: …` lines, same `transcriptText()` as Export).
  On success the button immediately shows a green ✓ **"Copied!"**
  for 2 seconds. On clipboard failure it honestly says
  "Couldn't copy — please try again" — never a fake success.
- **Share via…** — opens the phone's native share sheet via
  `navigator.share` (transcript + app URL). User dismissing the sheet
  (AbortError) is treated as "not a failure" — nothing happens. Where
  the browser has no native sheet (desktop), it falls back to copying
  the chat and says so in the row subtitle — the button is never dead.
- **Empty-chat edge case (SANNI)** — on a zero-message chat, "Copy
  Chat" and "Share via…" are cleanly DISABLED (greyed out,
  `disabled`, not tappable) with the hint "Nothing to copy yet — send
  a message first." The ⋮ menu entry stays openable on an empty chat
  so this state is reachable and visible; the copy handler also
  early-returns as a second guard. "Copy Link" still works (it is
  just the app URL).
- **Modal behaviour** — opens instantly (no loading state), all
  buttons 44px+ (rows 52px, X button 44px), closes at once on
  backdrop tap, X, or Escape. Feedback resets on every open, so a
  stale "Copied!" is never shown. `role="dialog"`, `aria-modal`.
- **Placeholder fix (from the 2026-12-11 live check)** — the live site
  showed "Type your question…" instead of "Ask Zaara anything...".
  Root cause found: that string exists **nowhere** in the repo
  (repo-wide grep, 0 hits). `en.json` already holds
  `"placeholder": "Ask Zaara anything..."` and `t()` is hard-locked to
  English, so the live text was the older `fb824258`-era chunk served
  stale. Verified in this build's output: "Ask Zaara anything" IS in
  the served chat chunk (`.next/static/chunks/102-*.js`) and "Type your
  question" appears only in `.next/cache` webpack packs (never
  served). No code change was needed for the placeholder itself — the
  next deploy serves the correct chunk. If it still shows old text
  after push + hard refresh, that is a cached deploy, not a code bug.

## Files changed

- `components/ShareModal.tsx` — NEW (share sheet + rows + feedback)
- `components/ChatBox.tsx` — Share menu entry opens the modal
  (no longer disabled on empty chat); old direct `shareChat()` removed
  (its logic now lives in the modal); modal rendered in the chat return
- `lib/config.ts` — `APP_CHAT_URL` constant
- `locales/{en,hi,bn,ta,te,mr,gu,pa}.json` — 12 new `share*` keys in
  the `chat` section (96 chat keys in every locale, parity kept)

## Verification

- `npm run check:ui-english` — **PASS** (guard also enforces the
  placeholder string)
- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **PASS**
- Built-chunk checks — "Ask Zaara anything", the share strings and
  the app URL are all in the served chunks; "Type your question"
  is absent from served output; `getDisplayMedia` appears only in a
  code comment, never as a call
- Logic checks (source) — Copy Chat disabled guard + early-return
  guard, Copy Link uses `APP_CHAT_URL`, `navigator.share` guarded by
  feature detection, AbortError silent, Esc close, 44px+ buttons,
  no fake link — all confirmed
- **10x smoke test: 10 rounds × 6 routes
  (`/chat`, `/settings`, `/workers`, `/browser`, `/connectors`,
  `/profile`) — 200 in all 60 checks.** Slowest request 0.154s
  (round 1, cold start); later rounds ≤ 0.006s. Test server stopped
  afterwards.

## Honest limits — needs SANNI's phone test

- The real native share sheet (WhatsApp / Telegram / Messages) and
  the real clipboard copy can only be proven on a phone — the cloud
  browser has no share sheet and denies clipboard permission, so the
  modal's open/close/disabled states are code-verified, not
  live-tapped here.
- The placeholder will read "Ask Zaara anything..." once the new
  deploy is served; a phone still showing the old text after a hard
  refresh is serving a cached chunk.

## Not built / not touched

- No screen capture, no `getDisplayMedia`, no recording.
- No backend, no database, no per-chat cloud link.
- No persona/tone change, no pricing, no avatar, no credentials.
- Nothing pushed — push runs separately after this report.
