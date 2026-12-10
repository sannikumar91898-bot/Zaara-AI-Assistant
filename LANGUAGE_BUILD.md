# Zaara Language Build — 6 new UI languages

**Date:** 2026-12-10 (night, IST)
**Status:** Built locally. NOT pushed, NOT deployed.

## What was added

6 new locale files under `locales/`, following the existing `en.json` / `hi.json` pattern — no hard-coded UI text anywhere:

| Code | Language | File | Keys |
|---|---|---|---|
| bn | Bengali (বাংলা) | `locales/bn.json` | 338 |
| ta | Tamil (தமிழ்) | `locales/ta.json` | 338 |
| te | Telugu (తెలుగు) | `locales/te.json` | 338 |
| mr | Marathi (मराठी) | `locales/mr.json` | 338 |
| gu | Gujarati (ગુજરાતી) | `locales/gu.json` | 338 |
| pa | Punjabi (ਪੰਜਾਬੀ, Gurmukhi) | `locales/pa.json` | 338 |

- **Key parity verified programmatically:** every file has exactly the same 338 keys as `en.json` (336 original + `nav.browser` + `nav.workers` added to all 8 files) — zero missing, zero extra, same section/key order.
- Translations are natural and human-like (matching `hi.json`'s tone), not literal/robot-like. Brand names stay in English (Zaara, GitaTalk, YouTube, Instagram, Gmail, Google, WhatsApp, Telegram, GitHub, Chrome, Vercel, ElevenLabs). Where no good natural translation exists, the English word is kept rather than inventing awkward text (e.g. "Chat ID", "Webhook URL", "Full screen" in Marathi as in Hindi).
- Language names in the `language` section are translated (e.g. te: english "ఇంగ్లీష్", hindi "హిందీ").

## How it works

- **File-based pattern:** add a language by adding one JSON file + one line in `lib/i18n.ts` + one entry in `LANGUAGE_OPTIONS` (`lib/language.ts`). No code changes per language.
- **Picker:** Settings → Language now shows all 8 languages as buttons. It switches the whole UI to the chosen locale and remembers the choice on the device (profile + `zaara.language.v1`). **Settings itself stays in English** — it reads `translate("en", …)` directly, per SANNI's standing rule.
- **Chat auto-detect:** the chat route now detects the user's message language/script and replies in that same language/script — Hindi, Hinglish, English, Bengali, Tamil, Telugu, Marathi, Gujarati, Punjabi. It never forces Hindi on an English message or vice versa. Detection is script-first (Devanagari, Bengali, Tamil, Telugu, Gujarati, Gurmukhi…) then Roman-script word lists (orchestrator `detectChatLanguage`, already built for this). Offline/busy replies now come from all 8 locale files instead of hi/en only.
- **Persona base:** the system prompt uses the Hindi persona for hi/mr and the English persona for the rest; the per-turn language instruction (orchestrator + simple path) makes the actual reply follow the user's language.

## What is still pending / NOT built

- **22 or 250 languages — NOT built.** 6 new now, by design. More languages come one by one through the same file pattern when SANNI asks.
- **GitaTalk is untouched** — its language chooser stays PAUSED, per SANNI's rule. This work is Zaara-only.
- **Voice/TTS per new language:** browser voice follows the reply language; ElevenLabs voices are still Rachel (English) / Meher (Hindi) — no new ElevenLabs voices were added.
- **Live verification across all 8 languages** still needs a live check after deploy (one message per language, expect a reply in the same language/script).
