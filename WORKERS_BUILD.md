# Zaara Workers + Power Build (multi-worker system, skills, schedules, backend jobs, audience modes, languages, in-app Browser, chat redesign)

**Date:** 2026-12-10 (night, IST)
**Status:** Built locally. **NOT pushed to GitHub, NOT deployed** (local files only, per SANNI's instruction — the main chat owns pushes).
**Verification:** see §9 — `tsc`, `next build`, and local-server smoke tests.

SANNI's asks behind this build (voice calls, 2026-12-10 evening):
- "Worker wala system banao" + "duniya ka best AI banana hai" → multi-worker system.
- "Jo tumhare power hai wo power usme daalo… backend me jo karta hai wo sab bhi karo" → backend jobs, connectors depth, memory, daily work.
- "Usko koi limit nahi, unlimited power do" → no total limit on workers/jobs (concurrency guard only — §1).
- "Language pe bhi work karo" → 6 new UI languages (see LANGUAGE_BUILD.md).
- "Har tarah ke logon ke liye design dekho — chhota bachcha se leke boodha tak" → audience modes (§6).
- "Browser tum khol ke dekh lete ho, waise Zaara ko bhi power do… preview bilkul basic hai" → full in-app Browser + pro redesign (§7–8).

## 1. Multi-worker system — `lib/workers.ts` + `app/api/workers/route.ts`

**Unlimited workers — plain words:** there is NO total limit on how many workers or jobs Zaara may create over time. The ONLY guard is a concurrency guard: at most **5 workers run at the same instant** on the free Vercel tier; the rest wait in a FIFO queue and start as slots free up. Like a shop with 5 counters but unlimited customers in line — nobody is turned away, they just wait their turn. The guard exists purely so the free server doesn't crash and the free Groq quota doesn't burn in one burst. It is NOT a product limit SANNI set, and it never rejects a job. (`MAX_RUNNING_WORKERS = 5` in `lib/workers.ts`.)

- **Worker types:** `research` (deep research with real citations), `content` (YouTube/Instagram pack), `monitor` (watch a topic, report what changed vs the previous summary — says "koi naya badlav nahi" when nothing changed), `posting` (draft only — see safety), `digest` (morning briefing), `analytics` (channel summary, never invents numbers).
- **Jobs:** `{ id, type, title, status: queued/running/done/failed/cancelled, progress, input, result, sources, error, createdAt, startedAt, finishedAt }`. Server registry is in-memory per session; the device keeps its copy in localStorage (`zaara.worker-jobs.v1`, max 50) so past jobs survive reloads.
- **Zaara spawns workers herself from chat** — two triggers in the chat route:
  - **Fan-out:** one message with 2+ distinct intents ("research karo aur content pack banao") splits into parallel worker jobs and the reply combines all results (`mode: "workers"`, `jobs` in the response).
  - **Split command:** "ye kaam 3 hisso me baant kar karo" / "alag alag workers se karwao" / "parallel me karo" fans out even a single-intent job as a worker.
- **API:** `GET /api/workers` (list / `?id=`), `POST /api/workers` `{type, input, locale, autonomous, autonomousPostingEnabled}` → 202 with the job (runs in background, poll for results), `DELETE /api/workers?id=` (cancel a queued job).
- **Workers page:** `/workers` — jobs list (device copy merged with live server state, polls while running), schedules, skills list, "Run now" per job.

## 2. Curated skills — `lib/skills.ts` (8 skills, no bulk import)

`research`, `content`, `code`, `calendar-summary`, `email-summary`, `drive-list`, `channel-analytics`, `digest`, `memory-recall`. The orchestrator can call any of them by name via the new `run_skill` tool (`lib/orchestrator.ts` — tool definition + `executeTool` case; the route passes the user's Gmail token/scopes through). Skills reuse the existing libs — they add no new powers, they only name them. A skill that needs a connected account answers `NOT_CONNECTED` + steps, never fake data.

## 3. Schedules / monitor operative — `lib/workers.ts` (schedules) + ChatBox check

- Chat command: "roz subah 8 baje mujhe X ki khabar do" / "har roz shaam 7 baje…" → the server detects it and returns a `schedule` in the response; **the device saves it** (localStorage `zaara.schedules.v1`). Reply is honest: it runs when the app/site is open.
- On app open, ChatBox checks due schedules (time passed today, not run today), marks each as run BEFORE triggering (no double-run on reload), runs the worker via `/api/workers`, posts the result as a chat message, and saves it as a memory fact.
- `/workers` page: add/delete daily schedules (topic + time + action: monitor/research/digest/content).

## 4. Backend jobs — `lib/server-jobs.ts` + `app/api/jobs/route.ts` + `app/api/cron/route.ts` + `vercel.json`

- `GET/POST/DELETE /api/jobs` — server-side job list; `POST {action:"run", id}` runs one now.
- `GET /api/cron` — trigger stub for due jobs. `vercel.json` already lists it as a daily cron (02:00 UTC). **SANNI must enable it in the Vercel dashboard** (Settings → Cron Jobs) after deploy; Hobby allows one cron/day. Optional `CRON_SECRET` env for `?key=`.
- **Honest limit (read this):** there is NO Vercel KV/database on the free plan, so the server store is a JSON file on the server's local disk — **ephemeral and per-instance on Vercel serverless**. A job saved by one request may not be visible to the next, and everything is wiped on redeploy. The device copy (localStorage) is the source of truth the user sees. True 24×7 background work needs a real cron trigger + a real store — until then, backend jobs run when the app is open, when /api/cron fires, or when "Run now" is tapped. Never silently in the background on their own.

## 5. Connectors depth — workers reach all 9 connectors

Workers/skills reuse the existing connector token storage — **never inventing tokens**:
- Gmail (read/summarise inbox via `listInboxMessages`), Calendar (`listCalendarEvents`, needs the calendar scope), Drive (`listDriveFiles`) — all via the user's own device token (travels with the chat request as `gmailToken` + `gmailScopes`); without it → `NOT_CONNECTED` + connect steps.
- YouTube/Instagram — posting worker: draft + gate via `canAutonomousAction` (connected + autonomous posting enabled + daily cap); otherwise draft + reason + connect steps. Never fakes "posted".
- GitHub — Settings row now shows the real state (`loadGithubConnection`); Telegram/WhatsApp — live status from `/api/connectors/status`; Webhooks — real count from `loadWebhooks()`. No more hardcoded "Coming soon" in Settings.
- **NOT built:** live Gmail/Calendar/Drive calls from the *server-side* backend-jobs runner (no device token there) — those skills run in chat/workers where the token travels with the request. A backend job that needs a token fails honestly.

## 6. Audience modes — `lib/audience.ts` + persona + Settings + ChatBox

Modes: **Kids (Bachcha) / Student / Young-Personal / Professional / Senior (Buzurg)**. Picked in Settings ("Who is using Zaara?"), remembered in the profile on the device, travels with chat requests as `audienceMode`. One face stays the same; only tone, words, speed and tools change. Home-screen suggestion chips change per mode.

- **Kids mode — SAFETY FIRST, hard rules:** simple short fun words; homework/stories/general knowledge only. The kids persona **replaces** the base loving/romantic persona entirely (the model never sees the romantic lines for a child). Never asks a child for personal details (name, school, address, photos), never collects/stores data about a child, no scary/fear content, no ads/purchase talk. Health: no diagnosis/medicine — tell them to tell mummy-papa/doctor. Server-side: kids mode drops memories + camera vision from the prompt. ChatBox suggests Kids mode once (banner, never auto-switch) when a message looks like it comes from a child.
- **Student:** padhai, notes, exam prep, step-by-step simple explanations.
- **Young/Personal:** the current warm style (default — nothing changes for existing users).
- **Professional:** formal, to-the-point, email/meeting/code/business.
- **Senior:** very simple words, patience, slower voice (voiceRate 0.8), bigger text (`largeText` — CSS in `globals.css`, toggle in Settings), health-info rule kept (no diagnosis, no medicine; serious issues → see a doctor).

## 7. In-app Browser — `app/browser/page.tsx` + `lib/browse.ts` (frameable/og:image/headings)

The strongest browser power a website can have. **Honest limit:** a website can never control the user's own browser tabs like Muse's cloud browser does — that is a browser security boundary. This is the closest possible:
- Dedicated Browser view: address bar, back/forward, reload, copy link, open-in-new-tab. History inside the view.
- **Live view** (iframe) for sites that allow embedding; **Reader view** for sites that block framing — the server reads framing headers (`X-Frame-Options` / CSP `frame-ancestors` → `frameable` flag in `lib/browse.ts`) and picks automatically, with a manual toggle. Reader view shows the real title, description, hero image (og:image), headings outline, main text, and links as a clean readable page.
- YouTube links play in the nocookie player. Chat preview cards open this Browser view on tap.
- The view never claims to be the user's browser and never touches their tabs/history.

## 8. Professional redesign — preview cards + chat UI

Studied ChatGPT/Gemini/Muse-style chat patterns for spacing/typography/cards — **learned from them, did not copy branding or text**. Zaara keeps her own identity (pink accent, her avatar):
- **Rich preview cards** (`components/ChatBox.tsx` `PagePreviewCard`): large 16:9 thumbnail, favicon + domain row, bold title, 2-line description, clean borders + `shadow-lift`, tap to open the full Browser view, primary "Zaara Browser me kholo" + secondary "Browser me kholo ↗". Page links open in the Browser view too.
- **Chat polish:** user bubbles are now a soft pink-tinted plum (`#4a2b3d`, rounded-br corner) instead of flat gray; Zaara's avatar ring is pink; thinking indicator shows her avatar + pink typing dots; composer has a soft shadow + pink focus ring. Suggestion chips are per-audience-mode now.

## 9. Languages — see LANGUAGE_BUILD.md (6 new locales: bn, ta, te, mr, gu, pa)

UI locale system extended from hi/en to 8 languages (file-based: one JSON per language). Chat auto-detect already covered the new scripts (orchestrator `detectChatLanguage`); the chat route now maps detected language → locale and serves offline/busy replies from all 8 locale files. Settings picker switches the whole UI (Settings itself stays in English, per SANNI's standing rule) and remembers the choice on the device.

## 10. Safety boundaries — ALWAYS ON

No money spend, no account delete, no password/OTP/bank handling, no trading, no voice cloning, no real phone calls, no fake citations/prices/views, **no sending/emailing/posting without the user's explicit yes for that action** (Gmail send still needs the "Bhej dun?" confirmation; posting worker is draft-only unless connected + autonomous posting enabled + cap). Kids-mode rules (§6) are hard rules. Posting never fakes "posted".

## 11. Files changed

| File | What |
|---|---|
| `lib/workers.ts` | NEW — job queue/registry (guard 5 concurrent, unlimited total), handlers, fan-out detection, schedules, device persistence |
| `lib/skills.ts` | NEW — 8 curated skills + `runSkill` |
| `lib/server-jobs.ts` | NEW — file-backed backend-jobs store (ephemeral on Vercel — see §4) |
| `lib/audience.ts` | NEW — 5 audience modes, kids safety rules, per-mode examples |
| `app/api/workers/route.ts` | NEW — spawn/list/cancel workers |
| `app/api/jobs/route.ts` | NEW — backend jobs API + inline runner |
| `app/api/cron/route.ts` | NEW — daily cron trigger stub |
| `app/browser/page.tsx` | NEW — in-app Browser view |
| `app/workers/page.tsx` | NEW — Workers page (jobs, schedules, skills) |
| `lib/orchestrator.ts` | `run_skill` tool + Gmail token passthrough |
| `lib/browse.ts` | `frameable`, `og:image`, `headings` on PagePreview |
| `lib/persona.ts` | `audienceMode` in system prompt; kids persona replaces base; `personaLocale` |
| `lib/types.ts` | `Locale` = 8 languages; `audienceMode`/`largeText` on profile; `mode: "workers"\|"schedule"`; `schedule`/`jobs` on responses |
| `lib/config.ts` | `SUPPORTED_LOCALES` 8 |
| `lib/language.ts` | 8 language options; `isLocale` via supported list |
| `lib/i18n.ts` | 8 dictionaries |
| `locales/bn.json`, `ta.json`, `te.json`, `mr.json`, `gu.json`, `pa.json` | NEW — 338 keys each, parity verified (see LANGUAGE_BUILD.md) |
| `locales/en.json`, `hi.json` (+6 new) | `nav.browser` + `nav.workers` keys added (all 8 files, parity kept) |
| `app/api/chat/route.ts` | Fan-out + schedule branches, `buildResearchCallModel` reuse, audience mode, 8-locale replies, Gmail token/scopes to orchestrator |
| `lib/chat.ts` | `audienceMode`/`gmailScopes` in, `schedule`/`jobs` out |
| `components/ChatBox.tsx` | Schedule save + due-schedule runner, per-mode examples, kids suggestion banner, large-text class, rich preview card, thinking/composer polish |
| `components/Message.tsx` | Pink-tinted user bubble, pink avatar ring |
| `components/Menu.tsx` | Browser + Workers links |
| `components/LanguageProvider.tsx` | `t()` now resolves the active locale (Settings still reads English directly) |
| `app/settings/page.tsx` | Connector rows mirror real state; audience picker; 8-language picker; bigger-text toggle |
| `app/globals.css` | `.zaara-large-text` rules |
| `vercel.json` | Daily cron entry for `/api/cron` |
| `WORKERS_BUILD.md` | This file |
| `LANGUAGE_BUILD.md` | Language note |

## 12. Verification (2026-12-10 night, local)

- `npx tsc --noEmit` — **PASS, 0 errors** (36 errors fixed first: locale params widened from `"hi"|"en"` to the 8-language `Locale` type across lib + routes, `scheduleReply` now gets the completed schedule, real `GmailConnection` fields, `LanguageSwitcher` uses the native `label`, `EXPORT_LABELS`/`VOICE_LANG`/`VOICE_MESSAGES` filled for all 6 new locales, `/browser` wrapped in a Suspense boundary for `useSearchParams`).
- `npm run build` — **PASS** (compiled successfully; only pre-existing lint warnings: `<img>` vs `<Image>` in a few places, one exhaustive-deps warning in ChatBox).
- Local server smoke tests (`next start`, port 3100) — **all PASS**:
  - Pages: `/chat` 200, `/browser?url=https://example.com` 200, `/workers` 200.
  - `GET /api/workers` → `{"jobs":[]}`; `POST /api/workers` content job → `status: "done"`, progress 100.
  - `GET /api/jobs` → `{"jobs":[]}` + the honest per-instance note.
  - `GET /api/cron` → `{"ok":true,"ran":0,"results":[],"note":"No due jobs."}`.
  - `GET /api/browse?url=https://example.com` → real title "Example Domain", `frameable: true`.
  - `POST /api/chat` with "aaj ka YouTube pack banao aur subah ki briefing bhi do" → `mode: "workers"`, 2 jobs (content + digest) both `done`, combined reply starting "✅ 2 workers ne kaam poora kiya:".
  - Research worker with no Groq key → `status: "failed"`, error: "The research worker found no model key (no Groq/OpenRouter key on the server), so the research could not run — no answer was invented." (honest failure, no invented answer).
- **Not live-verified (needs deploy + SANNI's device):** the 8-language UI switch on a real phone, Kids-mode suggestion banner in a real chat, Browser view iframe/reader on real sites (Instagram/Google), full-screen YouTube in-chat on a real phone, due-schedule run on app open, Gmail/Calendar/Drive skills end-to-end with his connected account.

## 13. Still needs SANNI (his login, never Muse)

1. **YouTube connect** — tap YouTube Connect, sign in with the test-user account, Allow. (Posting/auto-posting needs this + autonomous posting enabled.)
2. **Instagram connect** — Meta login/OAuth himself; token in Vercel env.
3. **Tavily/Serper key (optional, free)** — research citations still fail live without a strong search source; key goes in Vercel env `TAVILY_API_KEY`.
4. **Vercel cron** — enable the daily `/api/cron` job in the Vercel dashboard after deploy (Hobby: once/day).
5. **Profit split %** — still not decided; decide in writing before any money arrives.
6. **GitHub push** — this build is local only; say "push karo" when ready (main chat owns pushes).

## 14. What was NOT built (no promise)

- Real cloud browser controlling the user's tabs (impossible for a website — see §7).
- "Better than Muse" — not claimed; Zaara now has worker fan-out, skills, schedules, and an in-app browser, but Muse's live browser, account access, and tooling are a different system.
- 22/250 languages — 6 new now, file-based pattern for more later.
- Full background 24×7 execution on free Vercel (needs cron + durable store — §4).
- Video shoot/edit, Play Store app, payments, real phone calls, stock trading, voice cloning.
