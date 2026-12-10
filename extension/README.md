# Zaara — Chrome Extension (free, unpacked install)

Zaara, your smart personal AI assistant, in your browser. No money needed —
this extension is installed free from this folder, no Chrome Web Store fee.

## What it does

- **Open Zaara chat** — one tap opens
  `https://zaara-your-smart-personal-ai-assist.vercel.app/chat`.
- **Ask Zaara about this tab** — reads the current tab's title, URL and a
  short excerpt of the visible text (max ~2000 characters), copies a
  ready-made question to your clipboard, and opens Zaara chat. You paste
  the question there (Ctrl+V) and Zaara answers about that page.
- **Right-click → "Ask Zaara about this page"** — same thing from any web page.
- **Open link in new tab** — paste any http(s) link, it opens in a new tab.

## Install (free, 2 minutes)

1. Open Chrome on a computer (laptop/PC). Phone Chrome does **not** support
   extensions the same way — see Limits below.
2. Go to `chrome://extensions`.
3. Turn **Developer mode** ON (top-right switch).
4. Click **Load unpacked**.
5. Select this folder: `zaara/extension` (the folder containing
   `manifest.json`).
6. The Zaara extension appears in your toolbar (Chrome shows its default
   icon — the pink "Z" toolbar icon comes back only after the 3 PNGs are
   added, see "Pink Z icon" below). Pin it if you like
   (puzzle icon → pin Zaara).
7. Click the icon → **Ask Zaara about this tab** on any page you want
   Zaara to read.

To update after a new version: in `chrome://extensions`, click the
**reload** button on the Zaara card. To remove: click **Remove**.

## Permissions it asks — and why

| Permission | Why |
|---|---|
| `tabs`, `activeTab` | Find the tab you are on, and open Zaara chat / a new tab when you tap. |
| `scripting` | Read the current page's title + short text excerpt — only when you tap "Ask Zaara". |
| `storage` | Remember one setting (open chat after asking) and, only if a clipboard copy fails, the last question text so you can copy it by hand. |
| `contextMenus` | The right-click "Ask Zaara about this page" menu item. |
| `clipboardWrite` | Copy the ready-made question to your clipboard when you ask. |
| Host access (`https://*/*`, `http://*/*`, Zaara site, youtube.com) | Read the page you are on when you ask — nothing else. |

## What it NEVER does

- **Never reads tabs silently.** It reads a page only when you tap
  "Ask Zaara about this tab" or the right-click menu item. No background
  watching, no browsing history upload.
- **Never reads passwords, keystrokes, or form data.** The content script
  removes forms, inputs and password fields before reading anything.
- **Never sends your data anywhere except to you.** The excerpt is copied
  to *your* clipboard and opened in *your* Zaara chat tab. No analytics,
  no tracking, no account, no server of its own.
- **Never controls your browser by itself.** It opens tabs only when you
  tap. It cannot see your other tabs, your history, or your downloads.

## How "Ask Zaara" works (no fake API)

Zaara's website has no prefill/query API for incoming questions, so the
extension does not invent one. It copies this text for you:

```
Is page ke baare me batao:
<page title>
<page URL>

<short visible-text excerpt>
```

You paste it in Zaara chat. Zaara then reads the link herself with her
built-in page reader and answers.

## Limits (honest)

- Works only in **Chrome on a computer** where the extension is installed.
  Phone Chrome (Android/iOS) does not support extensions the same way,
  so this does not add browser control on a phone.
- It can only read normal web pages. Chrome system pages
  (`chrome://…`), the Chrome Web Store, and pages that block extensions
  cannot be read — it will say so honestly instead of faking an answer.
- It cannot see tabs you have not asked about, and it cannot take over
  your browser the way a cloud browser does. It opens tabs only on
  your tap.
- Login-walled pages (Gmail inbox, paid articles) can only be described
  from their visible text; Zaara cannot log in as you.

## Files

- `manifest.json` — Manifest V3, no build step, plain JavaScript.
- `popup.html`, `popup.js` — the popup you see when you click the icon.
- `background.js` — service worker: context menu + tab work, only on tap.
- `content.js` — page reader, injected only on tap.
- `icons/icon16.png`, `icon48.png`, `icon128.png` — pink "Z" Zaara icons
  (in the local folder; NOT in the GitHub repo yet — see below).

## Pink Z icon (optional, 2 minutes)

Chrome only accepts PNG icons, and SVG does not work for extension icons,
so the pink "Z" cannot be shipped as a text file. Until the PNGs are in
the repo, the extension installs cleanly with Chrome's default icon, and
the popup header still shows a pink "Z" badge. To get the pink toolbar
icon back: open the repo on github.com → `extension/icons/` → **Add file →
Upload files** → upload `icon16.png`, `icon48.png`, `icon128.png` from the
`zaara-extension-icons.zip` Muse gave you → then the two icon lines in
`manifest.json` (`icons` and `action.default_icon`) are put back and
pushed. No code change is needed for the icons themselves.
