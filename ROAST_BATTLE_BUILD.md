# Roast Battle + Soft/Tez — build note (2026-12-14, local only, NOT pushed)

SANNI found debate too soft and asked for a full fight/gaali mode. The
promised answer, built exactly on that boundary: **"Roast Battle mode —
kadak taana, point-by-point jawab, har baari par score, aakhir me judge
vote. Aag hogi, gaali nahi hogi"** plus a **Soft/Tez personality switch**.
No gaali/profanity mode, no hate/protected-class attacks, no real-person
personal attacks — the roast is only between Zaara and Noor (AI
characters) about each other's arguments and stage persona on the topic.

## What was built

- **Third mode "Roast Battle"** beside Conversation/Debate on
  `/ai-conversation` (English UI chrome, 44px targets). Zaara argues FOR,
  Noor AGAINST, same fixed honest sides as debate.
- **Soft / Tez personality switch** for debate + roast. Defaults: roast
  opens **Tez**, debate opens **Soft**; switching mode resets to that
  mode's default, and the switch is labelled "Soft — warm and gentle" /
  "Tez — sharp, kadak taana". Intensity is **server-normalized** in
  `normalizeAiConversationRequest` (only `soft`/`tez` survive, anything
  else falls back to the mode default) and echoed back by the route.
- **Kids mode forces Soft** on the server whatever the client sends
  (Tez button also disabled in the UI): a kids roast is kind friendly
  teasing only, never kadak. The prompt re-forces soft as defence in depth.
- **Roast prompt**: point-by-point rebuttal of the opponent's last point,
  then a sharp witty taana (Tez) or gentle teasing (Soft) about the
  argument/persona, then one fresh point; 2–4 short sentences; script/
  language rules preserved; honest AI identity; explicit no-gaali /
  no-abuse / no-hate / no-protected-class / no-personal-data rules;
  user is the judge. Tez debate is firmer/sharper than Soft debate while
  staying clean.
- **Per-turn 🔥 score**: a real user-awarded "Give fire point" toggle
  button (44px) on every debate/roast turn, a live Scoreboard
  (Zaara 🔥 x · Noor 🔥 y, mode + Soft/Tez shown), fire counts also on
  the speaker stage, and the **judge vote at Finish/Stop now opens for
  roast too**.
- **Transcript** includes mode title (Roast Battle/Debate/Conversation),
  sides, Personality Soft/Tez, Score line, per-turn 🔥 markers, judge
  vote, and the Sanni credit line.
- Preserved: continue batches, Keep going until Stop, Stop cancels
  speech/fetch, alternating voices/pitch, engine plan + honest labels,
  quota honesty + rate limit, script-purity retry.

## Files changed

- `lib/ai-conversation.ts` — roast mode, intensity type/defaults/
  normalization, fire score helper, prompt branches, transcript.
- `app/ai-conversation/page.tsx` — mode + personality UI, scoreboard,
  fire-point toggle, judge vote for roast, labels/notices.
- `app/api/ai-conversation/route.ts` — echoes server-normalized
  `mode` + `intensity` in the response (no other route change needed).
- `scripts/check-ai-conversation.mjs` — +30 checks (roast normalize,
  tez-vs-soft prompt difference, kids softening, transcript score, UI).
- `ROAST_BATTLE_BUILD.md` — this note.

## Tests (local)

- `node scripts/check-ai-conversation.mjs` — **113/113 PASS**
  (was 83/83 before this build).
- `npx tsc --noEmit` — clean.
- `npx next build` — **passed** (exit 0, `/ai-conversation` built).

## How SANNI uses it (after push + deploy, his approval)

1. Open Zaara → AI-to-AI Conversation.
2. Tap **Roast Battle** (Tez is already selected), write a topic
   (e.g. "chai vs coffee"), pick languages, tap **Start Roast Battle**.
3. Listen/watch; tap **🔥 Give fire point** on any turn that lands —
   scoreboard updates live; tap again to take the point back.
4. **Continue** for more batches or **Keep going until I press Stop**;
   **Stop/Finish** opens the judge vote — Zaara wins / Noor wins / Draw.
5. Copy/Download transcript carries mode, Soft/Tez, score and vote.
   For a gentler roast (or sharper debate) flip **Soft/Tez** before Start.

Not pushed, not deployed — local build only, awaiting SANNI's go-ahead.
