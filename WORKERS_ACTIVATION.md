# Workers Activation — Build Note (local only, NOT pushed)

SANNI tested UI Batch 2 on his phone (UI + streaming work) and asked for three things: (1) Workers + Browser buttons in the chat ⋮ menu, (2) Workers + Browser automation actually switched on, (3) the 30–60s first reply made faster. All three are built and verified locally. Nothing pushed — SANNI approves the push separately.

## 1. Menu fix — root cause first

**What the live check reported:** after commit `dc534ddc`, the chat ⋮ menu did NOT list Workers or Browser, and had no language/audience picker.

**What the code actually showed:** the menu entries ARE in `components/ChatBox.tsx` (lines ~1891–1965) — `TopMenuLink` Workers → `/workers`, Browser → `/browser`, a Language row expanding an in-menu picker of all 8 locales (real `setLocale`), and a "Who is using Zaara?" row expanding the real audience-mode picker (real `saveProfile`). Unconditional — no flag, no condition, no second menu. The locale keys exist in all 8 files (`nav.workers`, `nav.browser`), and there is only ONE ⋮ menu on `/chat` (the other ⋮ in `components/Message.tsx` is the per-message Like/Share menu).

**Root cause — a stale-deployment race, not a code bug:** the live check opened the page at 10:19 PM IST (16:49 UTC), the very minute the push completed (16:49:24 UTC). Vercel cannot have finished redeploying yet, and the checker's 2-minute wait included no reload — so the chat page it tested ran the OLD deployment's JS (`54988181`), whose menu genuinely lacks those entries. Its own later observations support this: the mood toggle and "Code copy karo" button it saw are `dc534ddc`-only, so later full loads (Settings/code tests) picked up the new deployment while the first chat load was still old.

**Fix applied anyway (real robustness gap):** the dropdown had no max-height and no scroll — ~14 rows, ~700px tall — so on a short phone screen the middle entries can sit below the fold with no way to reach them. The dropdown now has `max-h-[calc(100dvh-6rem)] overflow-y-auto`, so every entry is reachable on any screen. Verified in the built bundle: the chat chunk contains "Who is using Zaara?", the max-height class, and the `nav.workers`/`nav.browser` keys; the locale chunk contains the labels in all 8 languages.

**Still needed:** a fresh live re-check after push + hard refresh, to close the loop on the original report.

## 2. Workers + Browser automation — switched on end-to-end

**The gap that was actually broken:** a schedule saved on the /workers page (or detected in chat) lived ONLY on the device (localStorage). The daily Vercel cron can never see a device — so even after SANNI enables the cron in the dashboard, his schedules would never run from the server. The cron also ran each backend job exactly once and never re-created it, so a daily schedule would have died after day one.

**What changed:**
- `lib/workers.ts` — new `nextOccurrenceISO()` (next run at HH:MM: today if still ahead, else tomorrow), `mirrorScheduleToServer()` (POST /api/jobs, best-effort, never throws), `cancelServerScheduleJobs()` (cancel a deleted schedule's queued server jobs).
- `app/api/jobs/route.ts` — a job created with a `scheduleId` is now marked `kind: "schedule"`.
- `app/api/cron/route.ts` — after running a schedule job (done OR failed), it re-creates tomorrow's job with the same type/input/scheduleId and returns its id (`nextJobId`). A failed day retries tomorrow, it is never dropped.
- `app/workers/page.tsx` — "Save karo" now mirrors the schedule to the server queue and says so honestly in the notice (including when the mirror fails); deleting a schedule cancels its server jobs too; the Jobs list now merges the backend `/api/jobs` list (so scheduled jobs are visible); "Run now" on a backend job (`bjob_…`) runs it through `/api/jobs` instead of creating a duplicate registry job.
- `components/ChatBox.tsx` — a schedule detected in chat is mirrored to the server as well as saved on the device.
- `lib/haptics.ts` + `components/ChatBox.tsx` — haptics wired as the earlier note specified: `hapticSend()` after the user message is accepted, `hapticSuccess()` when a reply lands, `hapticError()` on a failed send. Guarded, no-op on web.

**Hard boundaries kept:** workers spend no money, send no messages/emails/posts — only drafts and summaries. Posting workers still return DRAFT + NOT_CONNECTED guidance unless the account is connected AND autonomous posting was enabled.

**Verified locally (prod server, isolated jobs file):**
- `/chat`, `/workers`, `/browser` → 200.
- `/api/browse?url=https://example.com` → `ok:true`, title "Example Domain", `frameable:true` (1.4s). The /browser page loads a site in live view or reader view through this API.
- Content backend job: created (201) → run → `done` with a real content pack.
- Research backend job with NO provider key: `failed` with the honest "model key nahi mili" message — no invented answer.
- Cron round-trip: schedule job (`kind:"schedule"`, runAt 1h ago) → `GET /api/cron` → `done` + `nextJobId` re-created for tomorrow at the same time, same `scheduleId`, status `queued`.
- `tsc --noEmit` 0 errors; `npm run build` pass.

## 3. First-reply speed — root cause + fix + measurements

**Root cause:** for a simple greeting ("Namaste Zaara") the route skips the orchestrator and the deterministic branches are all fast regexes — measured: with no provider keys the greeting returns the honest offline reply in **0.057s**, so the pre-model path is NOT the delay. The delay was the streaming waterfall in `streamSimpleReply`: it tried providers SEQUENTIALLY — Groq, then OpenRouter, then Gemini — each with a **25s timeout**. When Groq was slow/overloaded, the first token waited the full 25s before OpenRouter was even tried: 30–60s of "Zaara soch rahi hai…" before any text. (The JSON waterfall has the same shape — up to 3 attempts × 25s per provider — and its worst case exceeds Vercel's 60s function limit; see limits below.)

**Fix (`lib/stream-race.ts` new, `app/api/chat/route.ts`):**
- All providers now start AT ONCE and race for the first byte (`firstSuccess`); the first one to answer headers wins, losers are aborted immediately. First token arrives as fast as the fastest provider.
- Per-provider first-byte timeout **10s**: a provider that has not answered headers in 10s is abandoned.
- Total stream cap **45s** from first byte (Vercel allows 60s; ~10s worst-case race + 45s stream stays under it). A reply cut by the cap ends with `streamError` + `canContinue`, exactly like a mid-stream provider break — the client keeps what arrived and offers "Aage likho". No fake typing delay, no dropped tools, no provider change.

**Measured (local prod server, mock Groq SSE server — no real keys here):**
- Race unit test (`lib/stream-race.ts`, mock starters): **7/7 PASS** — fast wins over slow (102ms, not 3000ms), slow loser cancelled, fast failure skipped, all-fail → null, empty → null, rejection treated as failure.
- Healthy provider end-to-end: time-to-first-token **0.17s**, full reply streamed, `done` event correct.
- Slow provider (headers after 12s, only Groq configured): stream abandoned at the 10s first-byte timeout, JSON fallback delivered the real reply at **22.1s** total — no hang, no crash. Tradeoff, stated plainly: a provider that is slow-but-alive at ~12s is now abandoned and answered via the slower JSON path (22s vs ~12s the old code would have taken). The race only pays off when a second provider is healthy — which is the normal case on Vercel (Groq + OpenRouter + Gemini keys). If only one provider is ever configured, the 10s abandon is still the right backstop against a hung provider.
- Real-provider TTFT on Vercel could NOT be measured here (no GROQ/OPENROUTER/GEMINI key in this environment) — needs a live check after push.

## Files changed

- `components/ChatBox.tsx` — menu max-height/scroll; haptics wiring; schedule mirror.
- `components/Message.tsx` — (unchanged this batch; code-copy already live).
- `app/api/chat/route.ts` — streaming race (`startStreamAttempt` / `wrapProviderStream` / `firstSuccess`), 10s first-byte + 45s total caps.
- `lib/stream-race.ts` — NEW, first-success race helper.
- `lib/workers.ts` — `nextOccurrenceISO`, `mirrorScheduleToServer`, `cancelServerScheduleJobs`, `scheduleActionToWorkerType`.
- `lib/haptics.ts` — header updated (wiring now done).
- `app/api/jobs/route.ts` — `kind:"schedule"` when a `scheduleId` is present.
- `app/api/cron/route.ts` — re-create tomorrow's job for schedule jobs (done or failed).
- `app/workers/page.tsx` — server mirror on save, cancel on delete, backend jobs merged into list, backend "Run now" via /api/jobs.

## Honest limits — not live-verified, still needs SANNI

- Nothing here has been tested on the deployed site yet — needs push + live check (menu entries after hard refresh, a real streamed greeting's first-token time, a schedule saved on the phone appearing in the server queue).
- Real-provider streaming TTFT not measured (no provider key in this environment).
- The JSON (non-streaming) waterfall still has sequential 25s timeouts with retries — worst case exceeds Vercel's 60s limit, so a fully-down provider set can still end in a killed function instead of a clean busy reply. Follow-up, not changed in this batch (changing fallback semantics needs care).
- Racing costs up to 3 free-tier requests per streamed turn instead of 1 (losers aborted early but still count). Irrelevant at current volume; if volume grows, switch to hedged requests (start the 2nd provider only if the 1st hasn't answered in ~2s).
- Backend jobs are still file-backed and per-instance on free Vercel (see `lib/server-jobs.ts`) — the device copy in localStorage remains the source of truth the user sees. True 24×7 background work still needs a durable store.
- Vercel cron still needs SANNI to confirm it is enabled in the dashboard (free Hobby: once daily, 02:00 UTC in `vercel.json`); research citations still need a free `TAVILY_API_KEY`; YouTube/Instagram still need his sign-ins. None of those are code.
