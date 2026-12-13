# AI-to-AI Engines + Script Purity (2026-12-14)

SANNI: "Gemini ye sab se — dono ko ek saath laao, fire ho jayega."
Base HEAD `f3918e75`. NOT pushed — approval pending.

## Engines

- **Zaara = Gemini** (`GEMINI_API_KEY`, already on the server).
- **Noor = a different free engine** when its server key exists:
  Groq Free (`GROQ_API_KEY`) first, then OpenRouter free
  (`OPENROUTER_API_KEY`). Keys are added by SANNI himself in Vercel
  env only — never in chat, never in code.
- **Honest same-engine label:** with only the Gemini key connected,
  both characters share Gemini and the page says so plainly ("Right
  now both share the same engine…"). No fake "two brains" claim.
- Engine labels in the UI: intro line, each avatar stage card, and
  every transcript bubble + saved transcript show the actual engine
  that produced that turn. `GET /api/ai-conversation` returns only
  connected booleans + labels — never key values.
- If the planned engine fails, the speaker falls back in her own
  order (Zaara: Gemini → Groq → OpenRouter; Noor: Groq →
  OpenRouter → Gemini) and the turn is labelled with the engine
  that actually answered.

## Script purity (live bug fixed)

Live transcript showed Noor's "Hindi" turn in Urdu script, and a
later Hindi turn with a Chinese word (点心) leaked in.

- Prompt now carries a strict script rule per language: Hindi =
  Devanagari ONLY (never Urdu/Arabic, never Chinese characters),
  Chinese = Simplified Han ONLY, and equivalents for Urdu, Arabic,
  Bengali, Tamil, Telugu, Punjabi, Japanese, Korean, Hinglish,
  English, Spanish, French, Marathi.
- Server validates every reply (`aiConversationScriptPure`):
  required script present, no foreign-script leak.
- Impure reply → one correction retry on the same engine →
  foreign-script characters stripped (a leaked Chinese word in a
  Hindi line disappears cleanly) → still impure (e.g. whole reply
  in Urdu script) → next engine is tried; a wrong-script reply is
  never shown as that language.

## Verification

- `check-ai-conversation` 60/60, including behavioural tests:
  engine plan (Gemini-only = same engine; Groq/OpenRouter key =
  Noor on a different engine; no keys = none) and script purity
  against the exact live Urdu/Chinese leaks.
- All check scripts, tsc, build, UI-English, smoke, secret scan:
  see push report.

## Phone test after push

Hard-refresh → AI-to-AI Conversation: engine line under the intro
(Zaara Gemini · Noor Gemini with the same-engine note until a
Groq/OpenRouter key is added), topic "baarish", Zaara Chinese,
Noor Hindi — Noor's turns now Devanagari only, no Urdu script, no
Chinese words; each bubble shows its engine.

## Debate mode (added same build)

SANNI wants Zaara to debate a ChatGPT/Grok-like AI. Honest route:
the opponent is Noor, Zaara's own character on her own engine —
never branded or claimed as another company's AI.

- Mode toggle on /ai-conversation: Conversation | Debate.
- Debate: Zaara argues FOR (paksh), Noor AGAINST (vipaksh),
  respectful behas — attack the idea, never the person; rebuttal
  each turn; closing argument on the final turn.
- User is the judge: after the last turn, vote Zaara wins / Noor
  wins / Draw; the decision shows on screen and in the transcript.
- Same engine labels, script purity, turn cap and Stop guards.

Pushed: commit d1addef3 (parent f3918e75 AI-to-AI conversation), 2026-12-14. Stamp rides next push.
