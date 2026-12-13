# Phase 11+12+13 — Screen, Daily Companion, Kheti/Padhai/Kaam (2026-12-13)

Local build, NOT pushed. Parent HEAD after Phase 9+10 push: `ae9e6235`.

## Phase 11 — Screen understanding with permission
- New `lib/screen-share.ts`: `getDisplayMedia` only from the user's own tap (+ menu "Share screen", English chrome, 44px) or explicit typed ask ("meri screen dekho"). One frame (≤960px JPEG), every track stopped at once, frame waits as pending attachment and reaches Zaara only on Send — same deep-visual path as a screenshot photo. No recording, no continuous watching, nothing stored (sent image stripped before session save, existing rule).
- Honest limits: unsupported browser/phone → plain message + screenshot-photo alternative; refusal → honest reply, no fake frame. Password/OTP/bank screen warning in guide + persona (never repeat such details). Kids mode: screen share off, grown-up guidance.
- Persona HI+EN, kids, Gemini Live line wired: never claim live watching or phone control.

## Phase 12 — Daily companion
- New `lib/daily-companion.ts`: local reminders (`zaara.reminders.v1`, true-deletion scrub/clear), chat commands "kal yaad dilana…", "remind me tomorrow to…", "mere reminder", "reminder done…". Due reminders ride the Morning Digest lines and the app-open message.
- App-open proactive initiation once a day at most: due reminders first, else one gentle mood check-in; marked greeted so it never spams. Honest limit everywhere: closed website cannot ring the phone — notifications come with the app. Kids: no reminders/mood record.
- Settings → "Screen & daily companion": honest notes, open reminders with red Delete, life-mode how-to. English chrome.

## Phase 13 — Kheti + Padhai + Kaam modes
- New `lib/life-modes.ts` on the Domain Router: "kheti mode" / "padhai mode" / "study plan banao" / "kaam mode" warm intake replies (crop+land+problem+last spray; subject+exam date+daily time; task), then model continues with guidance.
- Kheti: crop photo = signs with honest uncertainty, possible causes, KVK/agriculture-officer confirmation, never a pesticide/fertiliser dose as personal recommendation; mausam only from real search with source, never invented; Vrikshayurveda labelled heritage beside modern guidance.
- Padhai: realistic study plan, step-by-step teaching, one-question quiz, kind mistake explanations; no exam cheating/paper-leak claims. Kaam: email/meeting/task drafts, explicit confirmation before sending, never invented prices/deadlines/commitments. Kids: padhai fun only.

## Verification
- phase111213 checks, tsc, build, UI-English, 10x smoke — see final report.

## Phone test after push
Hard-refresh → + menu "Share screen" (browser permission) → frame attachment → question + Send. Chat "kal yaad dilana, dawai leni hai" → "mere reminder". "kheti mode", "padhai mode", "kaam mode". Settings → Screen & daily companion.

## Push stamp
Pushed 2026-12-13 commit `7900299500dcc895e62c7291808730a7d8ade3d0` parent `ae9e6235`, 13 files, blob SHA 3/3 match, sync 94 entries. Vercel ~2 min + hard-refresh.
