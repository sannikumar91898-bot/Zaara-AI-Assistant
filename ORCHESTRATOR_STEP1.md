# Zaara Step 1 — Orchestrator Tool Loop (OpenJarvis pattern, TypeScript)

**Date:** 2026-12-10 · **Status:** Implemented locally, build passes. **NOT pushed to GitHub, NOT deployed to Vercel.**
**Rule kept:** Phone, laptop, PC — sabhi me browser se chalega, no local install. OpenJarvis Python is NOT bundled; its OrchestratorAgent pattern is re-implemented in TypeScript on Groq.

## Files changed

| File | Change |
|---|---|
| `lib/tools.ts` | NEW — safe tools: `calculate`, `think`, `searchMemory`, `webSearch` |
| `lib/orchestrator.ts` | NEW — language detection, simple/orchestrator routing, tool definitions, `runOrchestrator` loop (max 10 turns) |
| `app/api/chat/route.ts` | Wired the loop in: orchestrator attempt (step 0) before the existing Groq → OpenRouter → Gemini waterfall; added `callProviderWithTools` (OpenAI-compatible tool calls); added optional `orchestrator` request flag and optional `mode` / `turns` / `toolsUsed` / `language` / `truncated` response fields |
| `lib/chat.ts` | Client pass-through: optional `orchestrator` flag in, optional `mode` / `turns` / `toolsUsed` / `language` out |
| `lib/types.ts` | `ChatApiResponse` extended with the same optional fields |
| `ORCHESTRATOR_STEP1.md` | This file (local summary only) |

**Not touched:** avatar, pricing, `lib/language.ts` (UI locale stays hi/en), safety/Gmail/image branches (they still run first), persona text.

## Tools added (all safe, server-side only)

1. **calculator** — safe recursive-descent parser, no `eval()` / `Function()`. Only digits and `+ - * / % ^ ( )`. Division by zero, overflow and letters are honest errors, never crashes. Example: `45 + 67 * 2 = 179`.
2. **think** — reasoning scratchpad. The model writes one reasoning step; it is kept only in the per-request scratchpad, never on disk or network.
3. **memory_search** — keyword-overlap search over the memories sent in the request + recent chat turns. Top 3 matches, or an honest "no matching memory found". Never invents a memory.
4. **web_search** — DuckDuckGo Instant Answer API (free, no key). Returns the real summary + up to 3 real links, or an honest failure ("could not look this up"). Never invents answers, links or citations. Note: this is a summary API, not full web search — deep research (Step 2) will replace it with multi-hop research.

**Deliberately NOT included:** no shell execution, no file writes/deletes, no payments, no voice cloning, no camera/screen access.

## How the loop works

1. Route decides per turn: `needsOrchestrator()` is true for maths, memory recall ("yaad hai..."), web/current-info questions, research/detail requests, or long questions. Greetings and short chat stay on the cheap **1-turn simple path** (existing Groq → OpenRouter → Gemini waterfall, untouched).
2. Loop (`runOrchestrator`, max **10 turns**, OpenJarvis OrchestratorAgent style): send messages + 4 tool definitions to the model (Groq first, then OpenRouter) → if no tool calls, that text is the reply → if tool calls, validate + execute them, append results, repeat. Same tool call 3× in a row is blocked to stop loops.
3. Turn cap hit: one final **no-tool** call summarises the work so far; if even that fails, a short honest reply in the user's language is returned with `truncated: true`. The user never sees an orchestrator error.
4. If the loop itself fails (provider down), it **falls through** to the normal simple waterfall — the user still gets an answer.
5. Response adds only optional fields — `mode: "orchestrator"`, `turns` (1–10), `toolsUsed` (e.g. `["calculator"]`), `language`, `truncated?`. Old clients ignore them; the existing request/response shape is unchanged.

## How language detection works (language-agnostic, not hi/en-only)

`detectChatLanguage()` in `lib/orchestrator.ts`:
- **Script first:** Devanagari → Hindi (Marathi/Nepali marker words disambiguate), Bengali, Tamil, Telugu, Gujarati, Gurmukhi, Malayalam, Kannada, Odia, Arabic, Hebrew, Cyrillic, Greek, Chinese, Japanese, Korean, Thai, and more.
- **Then Roman-script word lists:** Hinglish, Spanish, French, German, Portuguese, Italian, Dutch, Turkish, Indonesian, Vietnamese, Malay, Tagalog, Swahili, Roman Urdu/Bengali/Tamil/Telugu.
- **Fallback:** English, low confidence — and the model is still told to mirror the user's own words.
- The detected language is appended to the system prompt (`languageInstruction()`), so Zaara replies in the **same language and script** the user used — Roman Hinglish stays Roman, Devanagari stays Devanagari. UI locale stays hi/en only; detection is for chat replies only.
- It does **not** claim 250 languages: anything unrecognised falls back honestly instead of guessing a language.

## Verification (local only, 2026-12-10)

- `npx tsc --noEmit` — **0 errors**.
- `npm run build` — **pass** (13 static pages, `/api/chat` dynamic as before).
- Smoke test (compiled `lib/tools.ts` + `lib/orchestrator.ts` to `/tmp`, fake model, no Groq quota used) — **25/25 passed**: calculator (incl. div-by-zero + code-injection rejection), language detection (hi, hi-roman, bn, ta, es, fr, mr, en fallback), routing (math/research/memory → loop, greeting → simple), loop with calculator tool (2 turns, `toolsUsed: ["calculator"]`), turn-cap graceful truncation, and a **live DuckDuckGo call** that returned a real Einstein summary.
- Local server smoke test (`next start`, port 3101): `/api/health` ok (`chatServiceConnected: false` — no API key in this local env, expected); maths question + greeting both returned the **honest offline reply** (`offline: true`), no crash, no fake answer. The orchestrator path was correctly skipped with no provider key.
- **Not yet live-tested:** the loop with a real Groq key (needs the key Vercel already has, or a local `.env.local`). First live test should be one maths question + one memory question on the deployed site after push.

## What is still NOT done

- Step 2 Deep Research with citations (multi-hop, indexed docs) — `web_search` here is only a summary lookup.
- Step 3 Persistent memory + persona files (`SOUL.md` / `MEMORY.md` / `USER.md`) — memory search only uses what the client sends each turn.
- Step 4 Morning Digest, Step 5 curated Skills, Step 6 scheduled/monitor operative, Step 7 owner-local Ollama brain, Step 8 sandboxed code assistant.
- No UI change yet: the chat screen does not show `mode` / `toolsUsed` (the data is in the API response for later).

## Needs SANNI's approval before GitHub push / Vercel deploy

1. Review this summary + the plan page (Zaara Power Plan) and say "push karo".
2. After push, Vercel redeploys automatically — then **one live test** on `/chat`: a maths question (expect a calculated answer + tool loop) and a greeting (expect the simple path, fast reply). If the loop misbehaves live, it can be turned off per-turn with `orchestrator: false` — no redeploy of the whole feature needed for that.
3. Nothing to pay, no new API key, no env var needed: it reuses the existing Groq/OpenRouter keys.
