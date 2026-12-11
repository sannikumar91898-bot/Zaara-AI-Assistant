# Browser — Muse-style upgrade (2026-12-11)

SANNI approved on voice call 2026-12-11 ~07:12 IST: "kar do bilkul tumhare apne jaise karna hai" — make Zaara's browser feel like Muse's browser.

## What was wrong (live check 2026-12-11 07:09 IST)

- `/browser` loaded the site straight into a big pane — no small preview card, no full-screen button.
- Back/Forward looked dead after one navigation (correct with a single history entry, but the logic was racy: an `[index]` effect re-loaded on every index change, and navigating to the same URL twice duplicated history entries).
- Chat YouTube player's full-screen button did not enter full-screen in the test browser (may be a test-browser restriction — not proven broken on a real phone).

## What changed

### `app/browser/page.tsx` (main work)

- **Compact preview card first.** Every newly loaded page now shows a small card: thumbnail (og:image / video thumbnail, else a host-letter badge), favicon + host, bold title, 2-line summary from the existing `/api/browse` reader data, and three buttons: **"Preview kholo"** (expands to the full live/reader view), **"⛶ Full screen me kholo"** (opens the full-screen overlay), **"Browser me kholo ↗"** (real browser tab). Video pages show "▶ Video dekho" instead.
- **Full-screen overlay.** `fixed inset-0 z-50` overlay with the page title, "Browser me kholo ↗" and a **"✕ Band karo"** close button. **ESC closes it** and the page behind stops scrolling while it is open. A **⛶ Full screen** toggle also sits in the Live/Reader mode row and in the expanded view's header, so the live view itself can go full-screen.
- **Back/Forward fixed.** Removed the racy `[index]` reload effect. `navigate()` pushes onto Zaara's own history stack (same URL = reload, not a duplicate entry); `goBack`/`goForward` walk the stack via `goToIndex()` and load that URL directly. Never touches the iframe's own history (a website cannot read it).
- Everything else kept: reader view, live iframe with the same sandbox attrs, copy link, open-in-real-browser, the Hindi privacy note ("Ye tumhara browser nahi hai: tumhare tabs aur history ko Zaara kabhi nahi dekhti."), quick links.

### `components/ChatBox.tsx` (preview card)

- Site-link cards now start as a **small preview** (favicon + host, title, one-line summary, "▼ Bada karke dekho") — tap to expand to the full rich card, with an **"▲ Chhota karo"** collapse button in the expanded view.
- YouTube cards unchanged: the thumbnail-first player already IS the small preview, and tapping play expands to the player. The iframe keeps `allow="... fullscreen"` + `allowFullScreen` — nothing in our CSS blocks it.

## Honest limit (unchanged)

A website cannot control the user's own browser tabs/history — that is a browser security boundary. The closest a website gets is this: in-app live view + reader + extension. The page still says so in Hindi.

## Verification (local, 2026-12-11)

- `npx tsc --noEmit` → 0 errors
- `npm run build` → pass (`/browser` 4.77 kB, `/chat` 34.2 kB)
- Prod smoke (port 3101): `/browser` 200, `/chat` 200, `/api/browse?url=https://example.com` → real title "Example Domain"
- New strings confirmed in built chunks: "Preview kholo" + "Full screen me kholo" in the browser chunk, "Bada karke dekho" in the chat chunk
- Secret scan on the diff: clean (no keys/tokens added; only pre-existing Gmail-token passthrough code elsewhere in ChatBox.tsx)

## Still unverified — SANNI to test on his phone

- Full-screen button on a real phone (the earlier failure was in the test browser only).
- Tap "Preview kholo" → expanded view → "⛶ Full screen" → ESC/✕ close, on his device after the deploy lands.
