# Dual-Brain + Multi-Agent Swarm + Self-Evolving OS (2026-12-12)

SANNI's spec, in his words: "Ek 'Fast Conversational Layer' hogi jo turant
naram awaaz aur mood ke saath baat karegi, aur uske peeche ek 'Async
Super-Brain Agent' (Planner + Code Execution + Deep Search + Shared
Memory) hoga jo mushkil kaam aane par background mein poora dimaag laga
kar result nikaalega aur Zaara ki awaaz mein hi samjhayega." Then:
"Multi-Agent Swarm + Self-Evolving OS" — 4 specialist agents,
Self-Writing Skills, 24/7 Background Loop. Then the Autonomous
Decision Engine, true deletion, and the tier refinement: "User allow
kare to kabhi nhi wala bhi kaam kar sakega lekin user haa bole tabhi."

Local build only — NOT pushed. SANNI approves the push separately.

## Architecture

**Fast Conversational Layer (the heart)** — chat + Live call exactly as
warm and fast as before. On a hard task she acknowledges instantly
("Suno... ye thoda gehra kaam hai, main peeche soch kar laati hoon, tum
baat karte raho") and hands the task to the Super-Brain as a background
worker job. The conversation never blocks; user keeps chatting/calling.

**Async Super-Brain = Multi-Agent Swarm (the mind)** — a worker job of
type `superbrain` through the existing queue (max 5 concurrent, FIFO,
cancellable between phases). Four specialists behind Zaara (Soul &
Voice — she stays exactly as she is, result always in her voice):

- **Strategist** — planner: steps, pros/cons, roadmap shape. Runs first;
  reuses a matching learned skill as the starting plan.
- **Researcher** — deep search (`runDeepResearch`), real citations only,
  ONLY when the `needsWebSearch`/explicit-research gate allows. The
  Strategist cannot open search the gate closed. Weak sources are said
  to be weak; citations are never invented.
- **Coder** — writes + safely runs small code via the existing sandbox
  (`runSafeSnippet`, no eval/shell/files/network). Unsafe refused.
- **Critic** — checks the draft before delivery: deterministic check
  (empty, sources-only, citation URL not in the real source list — a
  planted fake citation is caught here) + model check (errors, weak
  claims, unanswered parts). One honest repair pass; if it still fails,
  she fails honestly instead of shipping a bad draft.
- **Shared Memory** — reads her long-term memory (from the device)
  before working; writes the outcome back as a fact. Both brains, one
  memory, local-first.
- Progress card in chat: specialist name + real phase (Planning the
  steps / Checking what I remember / Searching real sources / Running a
  safe code check / Thinking it through / Writing your answer), plan
  steps list, Cancel (44px, red). English chrome, no fake progress.
- Result delivery: her own warm message, short spoken-style summary
  first, full detail below. On a Live call she mentions it at the next
  natural pause via hidden context (`notifySuperBrainDone`,
  turnComplete:false — never interrupts mid-sentence, audio wins).
  If the chat was closed, the pending task survives on the device,
  resumes once if the server registry lost it, and greets as a morning
  summary on next open.

**Detection honesty** (`detectSuperBrainTask`): explicit deep-work asks
("gehri research karo", "plan banao", "roadmap banao", "code likho aur
chalao", report/analysis) and clearly multi-step long tasks spawn the
swarm. Simple/emotional/general talk NEVER does — the Wikipedia bug
stays dead. Medium-hard (comparison, long how-to) → fast layer answers
and offers "Chaho to ispar gehri soch kar laaun?" Kids mode: study/
project tasks get the swarm simply, no personal tone, no memory read.

## Self-Writing Skills (`lib/learned-skills.ts`)

When the swarm solves a new kind of task, the Strategist may propose a
reusable skill (name, description, steps, keywords, safe snippet only
if one really ran). The device saves it in localStorage; she announces
it honestly in the result message. Listed in Workers → "Learned
skills", viewable, deletable (two-step red confirm, true deletion).
Reuse: matching skill travels with the next task and becomes the
starting plan; reuse count shown. A skill is data + safe snippets
only — never arbitrary code execution, no network/file access beyond
existing tools, consequential actions still need explicit yes.

## Background loop — the honest version

Free Vercel cannot run true 24/7 (Hobby cron once daily, serverless
jobs ephemeral). Strongest honest version built: existing daily
schedules + server cron mirror + Super-Brain tasks queued while the
app is closed run/resume on next open with a morning summary in her
voice. The UI labels this plainly (`BACKGROUND_LOOP_NOTE` on the
status card and Workers page): background work runs while Zaara is
open, on the daily schedule, or on next open — she cannot work or
notify while the app is closed on the free plan. **True 24/7 would
need** an always-on server (small VPS/container, roughly ₹300–800/month
class) running the queue + a push-notification channel; that is a
future step when money/traffic justify it. Nothing here fakes 24/7.

## Autonomous Decision Engine (`lib/decision-engine.ts`)

- **Tier 1 — 100% autonomous, no asking** (only when Autonomous mode
  is ON; mood handling always-on as today): daily content, digest,
  schedules, mood handling, background research/planning, skill
  saving, memory tidying. She decides, acts, then tells the user.
  Autonomous OFF → she offers/asks instead.
- **Tier 2 — she picks the best option, asks final confirmation:**
  anything on the user's own accounts/data/money — spending via his
  approved payment method, sending/posting, deleting his data, big
  changes, publishing, account actions including account deletion.
  "User allow kare to kabhi nhi wala bhi kaam kar sakega lekin user
  haa bole tabhi" — the user's explicit yes is the key, per action
  (one yes ≠ blanket yes), revocable, logged. Never auto-executed.
  (Existing Gmail "Bhej dun?" draft confirmation and the two-step
  red delete confirms are this tier in action.)
- **Tier 3 — still never, even with yes (design-gated, explained in
  persona):** she never asks for or holds passwords/OTPs/bank details
  (user enters those himself on secure screens — she guides him
  there); no voice cloning of other people; no hacking/unauthorised
  access to others' accounts; no fake citations/prices/reviews; no
  trading execution.
- **Decision log** on device: what she decided and why, tier, outcome.
  Viewable + deletable in Workers; true deletion applies.

## True deletion (`lib/deletion.ts`)

SANNI rule: "Delete karne ke baad yaad na rahe system se." Deleting a
memory, a chat, or clearing all memory removes it from local storage,
shared memory store, worker job copies/results containing it (full
value + distinctive 3-word phrases, so partial copies die too),
pending Super-Brain tasks, learned skills, schedules, decision log
and cached log — everywhere, permanently. Empty stores lose their
storage key itself. No soft-delete, no hidden copy. Persona rule:
after deletion she honestly says she does not remember / it was
deleted, never reconstructs from traces. UI: red destructive actions,
two-step confirmation, clear English labels ("Delete memory",
"Clear all memory", "Delete this chat", "Delete skill"), honest
post-deletion confirmation. Profile page now lists each memory with
its own Delete memory button; Settings clear-all and chat delete go
through the same everywhere-deletion.

## Files changed

New: `lib/super-brain.ts` (detection, ack, phases, pending store,
morning summary), `lib/super-brain-run.ts` (swarm pipeline + Critic),
`lib/learned-skills.ts`, `lib/decision-engine.ts`, `lib/deletion.ts`,
`DUAL_BRAIN_BUILD.md`.
Changed: `lib/workers.ts` (superbrain type, phase/steps/summary/facts/
learnedSkill fields, cooperative cancel, stored-job scrub helpers),
`app/api/chat/route.ts` (fast-layer handoff branch), `lib/chat.ts` +
`lib/types.ts` (mode/superBrain/learnedSkills pass-through),
`app/api/workers/route.ts` (superbrain spawn/resume + cancel),
`components/ChatBox.tsx` (status cards, polling, delivery, Live
mention, decision logging, true chat deletion), `lib/persona.ts`
(deleted-means-gone + offer + password design-gate rules, HI+EN),
`lib/memory.ts` (empty memory key removal), `lib/gemini-live-core.ts`
+ `lib/gemini-live.ts` (Super-Brain done context note),
`app/settings/page.tsx` + `app/profile/page.tsx` (deletion UI),
`app/workers/page.tsx` (learned skills, decision log, background
note). Avatar face untouched. No pricing touched.

## Verification

- Unit checks 46/46: hard planning/explicit research/code+run → task
  (gate respected, no search step when closed); simple/emotional →
  no job; medium compare → offer; kids project → task; swarm roles
  run (Strategist+Critic called, Coder snippet ran), result summary-
  first in her voice, memory write-back fact, skill proposed; Critic
  catches planted fake citation + sources-only, passes real citation;
  cancel running Super-Brain; skill saved → listed → matched for
  reuse → duplicate refused → deleted truly gone (key removed);
  memory write → both brains read → delete → neither reads it,
  worker copy + pending + partial phrases gone, storage keys gone,
  verifyGone true; chat deletion everywhere; clear-all removes
  memory/skills/log/job keys; Tier 1 acts when autonomous ON, asks
  when OFF, mood always-on; Tier 2 blocks until explicit yes
  (incl. delete-account); Tier 3 refused (password/OTP, cloning,
  trading, hacking); decision log recorded + deletable; queued
  night job → morning summary text.
- tsc 0 errors, build PASS, UI-English PASS, 10x smoke 60/60
  (6 routes × 10, slowest 0.166s).
- Real model/Live session untestable here (SANNI's keys + phone).

## SANNI's test steps (after push + ~2 min + hard refresh)

1. Ask a hard planning question: "GitaTalk growth ka poora plan banao,
   roadmap banao" — she acknowledges instantly, a Deep think card
   shows Strategist → Critic → Zaara, keep chatting meanwhile, result
   arrives in her voice, summary first.
2. Ask "Python code likho aur chalao, 1 se 10 ka sum" — Coder phase,
   real output in the answer.
3. Ask a simple question ("Namaste, kaisi ho?") and an emotional one
   ("main udaas hoon") — NO background card, she just talks.
4. Workers page: learned skill listed after a new kind of task;
   delete it (tap twice) — gone. Decision log shows what she decided.
5. Profile: Delete memory on one fact (tap twice) — then ask her
   about it; she honestly says she does not remember.
6. Start a deep task, close the app, reopen — it resumes and greets
   with the morning summary. It does not fake working while closed.

## Pushed

- Commit: `e7258490710243a146c08d720c6ca25402e111bb` (parent `a8f60434`), 2026-12-12 ~14:20 IST, SANNI approved "Haan, Dual-Brain push karo".
- 20 files pushed (19 build files + CHAT_ROUTING_FIX.md stamp riding along), remote blob SHA 3/3 MATCH local (lib/super-brain.ts, lib/decision-engine.ts, components/ChatBox.tsx). This stamp section is local-only and rides on the next push.
