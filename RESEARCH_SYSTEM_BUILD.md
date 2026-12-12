# Research System — Super-Brain deep scientific upgrade (2026-12-12)

SANNI's spec: upgrade Zaara into an Autonomous Multi-Agent Research
System — (1) multi-agent workflow Planner/Coder/Critic, (2)
sandboxed code execution, (3) live web/research APIs (Tavily/Serper
+ arXiv/Semantic Scholar), (4) long-term memory RAG vector DB.
Built locally on HEAD `e7258490` (Dual-Brain + Swarm + Decision
Engine). **Not pushed** — SANNI approves the push separately.

## Asked vs built — honest mapping

| Asked | Built |
|---|---|
| LangGraph / CrewAI / AutoGen multi-agent framework | Already built as the TypeScript swarm (Strategist/Researcher/Coder/Critic) on Vercel. Those three are Python frameworks; Zaara is Next.js/TypeScript, so the pattern stays re-implemented in TS — no Python runtime bolted on. Strengthened: Planner now splits a scientific question into 2–4 sub-questions, Researcher gathers evidence (web + real papers), Coder runs analysis, Critic verifies claims against sources before delivery. |
| E2B / Docker sandboxed code execution | Existing safe sandbox kept (pure-TS interpreter, no eval/shell/files/network, unsafe refused). Extended for data analysis: number lists + `sum/mean/median/min/max/stdev/sqrt/abs/round`, and a deterministic statistics table when the task carries a real number list. E2B/Docker need a paid or always-on server — noted as a future step, not faked. |
| Tavily / Serper live web search | Already wired (lib/search.ts chain) via `TAVILY_API_KEY` / `SERPER_API_KEY` env keys SANNI adds himself in Vercel — never in chat. Honest free fallback chain unchanged. |
| arXiv + Semantic Scholar APIs | **New, real, free, no key.** `lib/papers.ts`: arXiv Atom search + Semantic Scholar Graph search in parallel, dedupe by title, citations with real title/authors/year/link from the API response only. API failure/rate-limit = honest note, answer from knowledge labelled as such, never a fake paper. |
| Pinecone / Qdrant vector DB RAG | Honest free version: on-device research memory (`lib/research-memory.ts`) — saved findings + papers in localStorage, keyword+similarity retrieval, both brains recall past research. Hosted vector DBs cost money / need an always-on server; this gives the same user-visible power at zero cost with zero upload. True deletion applies. |

## How a scientific question flows now

"exoplanet kaise dhoondhte hain, latest research kya kehti hai?"
→ detection: scientific research ask (phrase-bound,
`isScientificResearchAsk`) → fast layer acks warmly, swarm starts
→ Strategist plans + sub-questions → remembering (shared memory +
recalled past research) → Researcher: deep web research **and**
real papers from arXiv + Semantic Scholar, merged into one cited
source list → Coder: safe code/stats check if the task carries
numbers → draft in her voice, summary first → Critic: deterministic
check rejects fake citations, markers for sources that do not
exist, and research claims with no citation at all; one repair
pass, else honest failure → result delivered + finding saved to
research memory on the device.

Simple/emotional/general talk never spawns the swarm and never
fires a paper search ("mujhe exoplanet pasand hai", "exam paper
dikhao", "main udaas hoon" — all unit-checked OFF). The
needsWebSearch gate gained phrase-bound paper triggers only.

Recall: "pichli research yaad hai?" / "humne exoplanet par kya
paya tha?" → device retrieves matching findings, sends them with
the chat request, she answers from the real saved summary + real
paper citations. No match = she does not pretend to remember.

## Files changed

New:
- `lib/papers.ts` — detection, query builders, arXiv Atom parser,
  Semantic Scholar JSON parser, citation formatting, parallel
  search with honest failure, Critic unsupported-claims check.
- `lib/research-memory.ts` — on-device research memory
  (save/recall/delete/scrub/clear, similarity retrieval, recall-ask
  detection, prompt block).
- `RESEARCH_SYSTEM_BUILD.md` — this note.

Changed:
- `lib/super-brain.ts` — scientific detection + flag, analysis-ask
  code allowance, "Reading research papers" plan step.
- `lib/super-brain-run.ts` — Planner sub-questions, recalled
  research in remembering/draft, Coder statistics table, Critic
  unsupported-claims rejection, research-memory write-back payload,
  cancelled jobs clear it.
- `lib/research.ts` — paper sources (authors/year/venue) in deep
  research, scientific asks trigger deep research, citation list
  formats papers properly.
- `lib/search.ts` — phrase-bound paper triggers in the gate;
  exam/board paper guard.
- `lib/code.ts` — number lists + statistics in the safe sandbox,
  `analyzeNumbers`, `extractNumberList`.
- `lib/workers.ts` — `WorkerJob.researchMemory`,
  `WorkerContext.researchMemories`.
- `lib/chat.ts`, `app/api/chat/route.ts`, `app/api/workers/route.ts`
  — recalled research travels with requests; normal chat recalls
  past research in the system prompt (never kids mode).
- `components/ChatBox.tsx` — sends recalled research (stream,
  one-shot, resume paths), saves findings on delivery.
- `lib/deletion.ts` — research memory scrubbed/cleared everywhere,
  key in the verify-gone list.
- `app/workers/page.tsx` — "Research memory — what Zaara found"
  section: question, summary, real paper links, red two-tap
  "Delete research" (44px), English chrome.
- `lib/persona.ts` — scientific-research honesty line HI + EN.

Rules preserved: Zaara's soul/voice/face unchanged, result in her
voice summary-first; decision tiers untouched; kids mode simple
study help, no research-memory save/recall; English chrome,
conversation in the user's language; slow-network safe (paper
APIs time out at 9s and fail honestly); no fake citations ever.

## Verification

- tsc 0 errors, build PASS, UI-English PASS.
- Unit checks **45/45** (mocked APIs): detection/gate both ways
  (scientific ON; topic-alone, exam paper, emotional, SANNI's
  planning question OFF), arXiv/S2 query builders + parsers
  (link-less/fake entries dropped), citation format, dedupe,
  honest API failure, Critic rejects unsourced/missing-source
  claims and accepts cited drafts, research memory
  save→recall→delete truly gone (storage key removed), sandbox
  statistics, unsafe code still refused.
- 10x smoke **60/60** (6 routes × 10, slowest 0.171s).
- Real arXiv/Semantic Scholar + model behaviour needs SANNI's
  phone/key — not claimed as live-verified here.

## SANNI's test steps (after push + ~2 min + hard refresh)

1. Ask: **"exoplanet kaise dhoondhte hain, latest research kya
   kehti hai?"** — she acks instantly, status card shows
   "Reading research papers", result arrives in her voice with
   real papers cited (title, authors, year, link).
2. Ask a simple question ("Namaste Zaara, kaisi ho?") — direct
   warm answer, **no** background job, no papers.
3. Ask: **"pichli research yaad hai?"** — she recalls the
   exoplanet finding with the same real papers.
4. Workers page → "Research memory" section shows the finding;
   "Delete research" (two taps) removes it completely — ask
   again and she honestly does not remember.
5. Optional analysis: "ye data analyse karo: 12, 15, 9, 21, 30"
   — statistics table computed, not estimated.

## Pushed

- Commit: `78a14551c3488aedc21b242d52000782c8fc9fae` (parent `e7258490`), 2026-12-12 ~15:45 IST, SANNI approved "Haan, research power push karo".
- 17 files pushed (16 build files + DUAL_BRAIN_BUILD.md stamp riding along), remote blob SHA 3/3 MATCH local (lib/papers.ts, lib/research-memory.ts, lib/super-brain-run.ts). This stamp section is local-only and rides on the next push.
