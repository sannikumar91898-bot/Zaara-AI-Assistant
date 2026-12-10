# Zaara Chrome Extension — build note

**Date:** 2026-12-10 ~12:15 IST
**Status:** Built locally in `~/workspace/zaara/extension/`. NOT pushed to GitHub — SANNI approves the push separately. No Web Store publishing.

## Why an extension

SANNI wants Zaara to control the browser like Muse's browser does. A plain
website cannot do that — browser security forbids any site from seeing other
tabs, reading history, or taking over the browser. The extension is the real
path: once installed in Chrome (on a computer), with the user's permission,
it can see the current tab and open tabs on the user's tap.

## What was built (Manifest V3, no build step, plain JS, 40 KB)

- `manifest.json` — MV3, name "Zaara — AI Assistant", v1.0.0.
  Permissions: `tabs`, `activeTab`, `storage`, `scripting`, `contextMenus`,
  `clipboardWrite`. Host permissions: Zaara site, `*.youtube.com`, plus
  `https://*/*` / `http://*/*` for reading the page the user asks about.
  Action popup + background service worker.
- `popup.html` / `popup.js` — popup with status, "Open Zaara chat",
  "Ask Zaara about this tab", "Open link in new tab" input, and one
  setting (open chat after asking). Nothing happens until the user taps.
- `background.js` — service worker: right-click "Ask Zaara about this
  page" menu, tab work on popup request. Reads the tab only on tap,
  copies the question via an in-page script (service workers have no
  clipboard), opens Zaara chat if enabled. If the copy fails, the
  question is saved to storage so the popup can show it for a manual
  copy — never pretends it was copied.
- `content.js` — injected only on tap. Reads title, URL, visible-text
  excerpt (max ~2000 chars). Strips scripts, nav, forms, inputs and
  password fields first. No keystroke logging, no passwords, no cookies,
  no form data. Returns data to the extension only.
- `icons/icon16.png`, `icon48.png`, `icon128.png` — pink rounded-square
  "Z" icons, generated locally (Zaara pink, no third-party logo).
- `extension/README.md` — step-by-step install, permission table, what it
  never does, limits, and how to remove it.

## How "Ask Zaara" works (no invented API)

I checked `app/chat/` and `components/ChatBox.tsx`: Zaara's site has no
prefill/query API for incoming questions. So the extension does NOT invent
one. It copies this text and opens Zaara chat; the user pastes (Ctrl+V):

```
Is page ke baare me batao:
<page title>
<page URL>

<short visible-text excerpt>
```

Zaara then reads the link herself with her built-in page reader.

## Verification (all pass, no real keys used)

- `manifest.json` parses as valid JSON — MV3, name/version/permissions/
  host_permissions/action/background/icons all present.
- Every file referenced in the manifest exists (popup, service worker,
  all 3 icons) — none missing.
- `node --check` — `popup.js`, `background.js`, `content.js` all parse OK.
- Icons are real PNGs at the right sizes: 16×16, 48×48, 128×128, RGBA.
- MV3 sanity: service worker (no `persistent` flag), action popup present.
- Secret scan: clean — the only "password" hit is a comment in
  `content.js` stating what it NEVER reads. No keys, tokens or credentials
  in any file.

## NOT verified (honest)

- **No real Chrome install test.** There is no Chrome/Chromium binary in
  this VM, so the extension was not loaded in `chrome://extensions`.
  Install must be tested on SANNI's computer: Developer mode → Load
  unpacked → select the `extension` folder. If Chrome reports a manifest
  error there, that is the first real test.

## Install (free, for SANNI)

Chrome (computer) → `chrome://extensions` → Developer mode ON → Load
unpacked → select `zaara/extension` → pink Z icon appears. Full steps in
`extension/README.md`. No money, no Web Store, no account.

## Honest limits

- Works only in **Chrome on a computer** where it is installed. Phone
  Chrome (Android/iOS) does not support extensions the same way, so this
  does not add browser control on a phone.
- Reads only normal web pages, only on the user's tap. Chrome system
  pages (`chrome://…`), the Web Store, and extension-blocking pages
  cannot be read — it says so instead of faking it.
- It opens tabs only on tap. It cannot watch browsing, see history, or
  take over the browser like a cloud browser does.
- Login-walled pages can only be described from their visible text;
  Zaara cannot log in as the user.

## Push

When SANNI approves, push the whole `extension/` folder (plus this note)
to `sannikumar91898-bot/zaara-ai-assistant`. Then SANNI installs from
GitHub on his computer — no deploy needed, Vercel is not involved.
