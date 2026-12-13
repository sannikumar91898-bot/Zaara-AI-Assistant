# Zaara AI-to-AI Conversation

Status: built locally on HEAD `c10aa128`, NOT pushed. SANNI approval pending: "Haan, AI-to-AI conversation push karo".

## What SANNI asked

Two AI characters converse on one phone without the user speaking every line — for example Zaara in Chinese and the partner in Hindi. SANNI added: "Me bhi dekh sakuu sun sakun" — the user watches the transcript live and hears both voices alternating, with clear speaker labels and avatar glow.

The partner is Zaara's own character **Noor**. No other company's product name is used.

## Built

- New page `/ai-conversation`, linked from the chat top menu ("AI-to-AI Conversation").
- User picks topic, Zaara's language, Noor's language (15 languages; defaults Chinese ⇄ Hindi), and turn count (4/6/8/12, default 6).
- Live stage: two avatar orbs (Z pink, N blue) with name + language labels. The speaking avatar scales up, pulses and glows; the thinking avatar glows softly; the other shows "Listening". Live line shows turn progress: "Live · Turn X of Y · Watch and listen".
- Transcript appears turn by turn with clear speaker label, language, avatar initial, "Speaking now" tag and a glowing ring on the current bubble; the latest turn auto-scrolls into view.
- Voices alternate using free browser speechSynthesis in each speaker's language, with different pitch per character (Zaara 1.15, Noor 0.92). If a device lacks a voice for a language, text still flows. Voices can be turned off.
- Stop button ends everything at once: fetch aborted, speech cancelled.
- Optional transcript save on this device only (off by default), plus Copy, Download, and Delete saved transcript (true deletion of the local key). Saved transcript carries "Created & Architected by Sanni Thakur".
- Kids mode follows the profile audience mode: unsafe topics refused with friendly alternatives, simple kind talk, no romance/scary/adult content. Both characters are honestly AI, never real people.

## Cost / loop guards

- Fixed turn count, hard cap 12; no continue-forever path.
- Server generates exactly one turn per request (`POST /api/ai-conversation`), refuses turn index at/beyond the agreed maximum, and requires history length to match the turn index exactly.
- Short replies (prompt: 1–3 sentences; hard cap 600 chars), per-IP rate limit 24 turns / 10 minutes.
- Existing free model chain only (Gemini main, Groq/OpenRouter free backup via `buildResearchCallModel`); keys stay in server env. No engine connected = honest failure, nothing invented.

## Files

- New: `lib/ai-conversation.ts`, `app/api/ai-conversation/route.ts`, `app/ai-conversation/page.tsx`, `scripts/check-ai-conversation.mjs`, this note.
- Changed: `components/ChatBox.tsx` (menu link), `package.json` (`check:ai-conversation`).
- Persona warmth, voice, face and pricing untouched. English UI chrome, 44px+ targets.

## Verification

- `check-ai-conversation` 40/40; all 33 check scripts PASS (UI-English included).
- `tsc --noEmit` clean; production build PASS (`/ai-conversation` + `/api/ai-conversation` in route list).
- Local smoke: `/chat /browser /settings /connectors /workers /offline /ai-conversation` ×10 each, all 200 (70/70).
- Loop-guard probe: turnIndex 12 with maxTurns 12 refused with honest error.
- Secret scan clean on changed files; no `.env`, no keys in code.

## Phone test after push

Hard-refresh, chat menu → AI-to-AI Conversation, topic "baarish", Zaara Chinese, Noor Hindi, 6 turns, Start. Watch both avatars glow in turn, hear alternating voices, read the live transcript; tap Stop mid-way to confirm instant silence.

Pushed: commit f3918e75 (parent c10aa128 human-like fix), 2026-12-14. Stamp rides next push.
