# Zaara Step 2 + 3 + Ultron Powers — Deep Research, Persistent Memory/Persona, YouTube, Meetings, Calls, Stocks

**Date:** 2026-12-10 · **Status:** Implemented locally, build passes. **NOT pushed to GitHub, NOT deployed to Vercel.**
**FIX 2026-12-10 (live failures: citation + stock disclaimer + Morning Digest label) — detail: `FIX_CITATION_DISCLAIMER.md`.** Wikipedia fallback + server-side citation enforcement, dedicated stock branch + disclaimer on every path, digest heading added. `tsc` 0 errors, build pass, smoke test 22/22, local server digest + stock verified. Still NOT pushed/deployed — SANNI ki approval chahiye.
**Rules kept:** Phone, laptop, PC — sabhi me browser se chalega, no local install. No shell execution, no payments, no voice cloning, no stock trading, no Google login asked. Step 1 Orchestrator still works, API contract backward compatible (only optional fields added).

## Files changed

| File | Change |
|---|---|
| `lib/research.ts` | NEW — Step 2 Deep Research: multi-hop (max 8 hops, temp 0.3), judge step, final cited answer, `parseSources` (only real URLs), `needsDeepResearch` routing |
| `lib/persona-files.ts` | NEW — Step 3 persona files: `ZAARA_SOUL`, `buildPersonaBlock` ([SOUL]/[USER]/[MEMORY]), `detectRememberCommand` + `rememberReply` ("yaad rakhna / remember this / mujhe X pasand hai / my favourite X is Y") |
| `lib/ultron.ts` | NEW — Ultron powers: `detectUltronIntent` (youtube/stocks/meeting/digest/call), `parseYoutubeQuery`, `parseMeeting`, `buildMorningDigest` (pure, offline), `STOCK_DISCLAIMER_HI/EN` ("ye salah nahi hai") |
| `lib/tools.ts` | Added `youtubeSearch` + `stockInfo` (both wrap the free web search; stock result always carries the disclaimer) |
| `lib/orchestrator.ts` | Added `youtube_search` + `stock_info` tool definitions and execution (loop is now 6 tools) |
| `lib/facts.ts` | Meeting extraction: a dated plan with a meeting word also saves a `meeting:YYYY-MM-DD-H` fact for the digest |
| `lib/chat.ts` | Added `handleRememberCommand` (saves on this device, warm confirmation, no LLM call); `sendChat` passes through `mode: deep-research/digest`, `sources`, `hops` |
| `lib/types.ts` | `ChatApiResponse.mode` now `"simple" \| "orchestrator" \| "deep-research" \| "digest"`; added optional `sources[]` + `hops` |
| `app/api/chat/route.ts` | Digest branch (text-only, no key, works offline) before the key check; persona block injected into every system prompt; deep-research branch (temp 0.3) before the orchestrator; `callProviderWithTools` takes a `temperature` (research 0.3, chat 0.7); orchestrator now uses the persona system prompt |
| `components/ChatBox.tsx` | Wired `handleRememberCommand` like the name command (typed chat only); call greeting now uses the user's name + "welcome back" when they have chatted before (was generic, name was `undefined`) |
| `ULTRON_STEP2_3.md` | This file (local summary only) |

**Not touched:** avatar, pricing, safety/Gmail/image branches (they still run first), `lib/language.ts` (UI stays hi/en), Step 1 files' behaviour.

## Step 2 — Deep Research, how it works

1. Route: `needsDeepResearch()` is true for research words ("research", "khoj", "vistaar se", "compare", "tell me about X", "ke baare me batao", long why/how questions). Greetings, maths and memory questions stay out.
2. Loop (max **8 hops**, temp **0.3**): search the question → collect real sources → ask the model (judge, JSON only) "enough, or one more search?" → follow-up query → repeat. Same-query repeats are blocked by the queries list; 3+ sources + "enough" stops early.
3. Final answer: the model gets the notes + numbered real sources and must cite inline `[1]`, `[2]` and end with a "Sources:" list of ONLY those URLs. If the notes do not answer it, it must say so honestly.
4. If **no source is found at all**, research returns `ok: false` and the route falls through to the orchestrator/simple path — never a fake citation, never an invented URL.
5. Response adds only optional fields: `mode: "deep-research"`, `sources: [{title, url}]`, `hops` (1–8), `turns` (= hops), `toolsUsed: ["web_search"]`, `language`.

## Step 3 — Persistent Memory + Persona, how it works

- **Persona files (OpenJarvis SOUL.md / USER.md / MEMORY.md pattern):** every system prompt now carries a short block — `[SOUL]` who Zaara is, `[USER]` name + what the user calls her + language + tone, `[MEMORY]` up to 10 saved facts. The block is built per request from the memories the client already sends; the server stores nothing.
- **"Remember this":** an explicit command — "yaad rakhna ki mujhe chai pasand hai", "remember that I like cricket", "mujhe cricket pasand hai", "my favourite food is biryani" — is caught in `ChatBox` (typed chat only), saved on this device via the existing `saveFact` store (max 50 facts, same key overwrites), and confirmed warmly with no LLM call. Ordinary chat facts still go through `handleFactsForMessage` (pattern plans/routines + background LLM extraction) as before.
- **Survives across chats:** facts live in `localStorage` (`zaara.memory.v1`) and travel with every chat request via `recallFactsForPrompt()` — a new chat still knows them. **Isolation:** this device only, per local profile; a fresh browser starts with zero facts; nothing is shared between users/visitors and nothing is stored on the server.
- **Language-agnostic:** the persona block and remember replies follow the user's language/script (Devanagari / Roman Hinglish / English), like Step 1.

## Ultron powers — REAL vs STUB (honest table)

| Power | REAL (works now) | STUB / LIMITED (do not promise) |
|---|---|---|
| **YouTube** | Web search for a video/channel — real title, description, link via the `youtube_search` tool; pasted `youtu.be` / `youtube.com` URLs are recognised | Zaara **cannot watch a video or read its transcript** — no YouTube API key. She says so instead of inventing a summary |
| **Meetings / Calendar** | A stated meeting with date + time ("kal 11 baje Sharma ji se meeting hai") is saved as a dated `meeting:` fact on the device and listed in the Morning Digest | **No Google Calendar OAuth, no invite, no sync** — owner-only later. No Google login is asked now |
| **Calls** | The in-app voice/call UI that already exists (camera + mic + spoken greeting). Improved: the call greeting now uses the user's name and "welcome back" when they have chatted before | **No real phone calls**, no calling a phone number, no voice cloning |
| **Stocks** | Public web summary of a share/index/market via the `stock_info` tool | **No buy/sell recommendation, no trading, no personal advice.** Every stock answer carries "Ye salah nahi hai — main koi financial advisor nahi hoon…" in Hindi + English |
| **Morning Digest (hook)** | Text-only digest from on-device facts — today's plans + meetings, routines, a few memories; works even offline, no key needed; trigger: "good morning" / "subah ki briefing" / "aaj ka plan" | No Gmail triage, no Google Calendar, no weather/news yet — owner-only later |

## Verification (local only, 2026-12-10)

- `npx tsc --noEmit` — **0 errors**.
- `npm run build` — **pass** (13 static pages, `/api/chat` dynamic as before).
- Smoke test (compiled libs to `/tmp`, fake model, no Groq quota used) — **37/37 passed**: research routing, source parsing (dedupe, real URLs only), full research loop with injected fake search (judge → cited final answer with `[1]`), persona block (SOUL/USER/MEMORY), remember commands (hi-roman, Devanagari, English + negatives), all 5 Ultron intents, YouTube URL parsing, meeting parsing (`kal 11 baje` → `meeting:2026-12-11-11`, vague "meeting hai" → not saved), Morning Digest (with plans/meeting/routine + honest empty day), stock disclaimer (HI + EN, present even on failure), orchestrator still has all 6 tools.
- Live DuckDuckGo was **unreachable from this sandbox**, so the cited-answer path was tested with an injected fake search (same code path, `searchFn` option — production never passes it). The no-source honest-failure path was tested against the real failed search.
- Local server smoke test (`next start`, port 3101): `/api/health` ok; `POST /api/chat` with "good morning, aaj ka plan batao" returned a **real digest** (`mode: "digest"`, listed the 7 baje plan, no key needed). Server stopped afterwards, port free.

## What is still NOT done

- Morning Digest with Gmail/Calendar (needs owner Google OAuth — later, owner-only).
- YouTube API / transcripts, real phone calls, stock trading or personalised advice (deliberately not built).
- No UI change yet: the chat screen does not show `mode` / `sources` / `hops` (the data is in the API response for later).
- Steps 5–8: curated Skills, scheduled/monitor operative, owner-local Ollama brain, sandboxed code assistant.
- **Not yet live-tested** with a real Groq key (local env has none). First live tests after push: one research question (expect cited sources), "yaad rakhna ki mujhe chai pasand hai" (expect a saved confirmation), "good morning" (expect the digest), one stock question (expect the disclaimer).

## Needs SANNI's approval before GitHub push / Vercel deploy

1. Review this summary and say "push karo".
2. After push, Vercel redeploys automatically — then the four live tests above on `/chat`. If deep research misbehaves live, it can be turned off per-turn with `orchestrator: false` — no redeploy of the whole feature needed for that.
3. Nothing to pay, no new API key, no env var, no Google login needed: everything here reuses the existing Groq/OpenRouter keys + free web search.
