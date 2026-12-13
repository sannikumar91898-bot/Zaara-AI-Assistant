# Human-like adaptation fix (2026-12-14)

SANNI pasted a spec: make Zaara talk like a human and adapt to the
user — no robotic phrases, natural Hinglish imperfections,
empathy before solutions, tone mirroring, language adaptation,
long-term memory recall, natural voice pauses — with the ethical
line kept: the user always knows she is an AI.

## Audit first (what already existed)

- Base persona already: warm closest-person tone, short natural
  sentences, occasional warm openers ("Suno...", "Arre..."),
  ellipsis pauses, first-name sparingly, language matching every
  turn, memory injection ("What you remember about the user"),
  welcome-back greeting, never-claim-human, never girlfriend/sister.
- Live call already: 1–2 sentence replies, slow soft speech,
  natural pauses, camera mood reading, never-claim-human.
- Gaps found: no explicit robotic-phrase ban, fillers not bounded
  (risk of every-reply "hmm"), empathy ordering not explicit, tone
  mirroring not explicit, memory callback style not explicit
  (list-dump risk), no deterministic safety net if the model
  slipped into "As an AI..." anyway.

## Fix (gaps only, warmth/voice/face/pricing untouched)

New `lib/human-like.ts`:

- `HUMAN_LIKE_GUIDANCE_EN/HI` wired into both personas:
  - Robotic ban list: "As an AI", "As a language model", "How can
    I help you today?", "How may I assist you", "Certainly!",
    "Great question!", "I hope this helps", "Please let me know
    if you need anything else", "Ek AI ke roop me", "Main aapki
    kya madad kar sakti hoon?" — any language. No bullet lists in
    ordinary conversation (detail/steps/report only).
  - Natural imperfections sparingly: soft "hmm...", "acha...",
    "dekho...", small pauses — at most one filler per reply, not
    every reply.
  - Empathy first, solution second: reflect the feeling for a
    line before advice; ask before advising when they only want
    to talk; plain factual questions answered directly.
  - Tone mirroring: playful↔playful, serious/sad→calm slow
    supportive, short user→short reply, detailed user→fuller
    answer, formal→respectful warm, light slang mirrored lightly;
    never mock, never copy anger/abuse/cruelty back.
  - Language adaptation: same language/script/mix every turn,
    switch the very next reply when the user switches.
  - Memory like a person: natural callback when it fits ("kal
    tumhara exam kaisa gaya?"), one memory at a time, never a
    list dump, never forced, never invented; deleted stays
    deleted.
  - Honest identity: AI Assistant tag stays; sincerely asked
    "are you human?" → honest warm "I am an AI, made by Sanni
    Thakur"; never claim human/body/home/life outside the chat;
    never leave the user deceived.
- `HUMAN_LIKE_LIVE_LINE` wired into the Gemini Live instruction:
  natural pauses/breath, filler at most once, empathy first,
  energy mirroring, language switching, one-memory callback,
  honest AI identity on call.
- `HUMAN_LIKE_KIDS_EN/HI` wired into the kids persona: kind elder
  sister, no robotic phrases, match child's language/energy,
  empathy first, honest "AI didi, never a real person".
- `stripRoboticOpeners()` safety net in chat reply polish
  (`app/api/chat/route.ts`): strips a stock robotic opener
  sentence at the very start of a reply, keeps the real reply,
  never empties it, mid-reply mentions untouched.

## Verification

- New `scripts/check-human-like.mjs` **69/69** (`check:human-like`
  in package.json), incl. stripper behaviour cases.
- All 32 check scripts PASS (UI-English included), tsc clean,
  build PASS, smoke **60/60** (6 routes × 10, all 200), secret
  scan clean.

## Files

- NEW: `lib/human-like.ts`, `scripts/check-human-like.mjs`,
  `HUMAN_LIKE_FIX.md`
- CHANGED: `lib/persona.ts`, `lib/audience.ts`,
  `lib/gemini-live-core.ts`, `app/api/chat/route.ts`,
  `package.json`

Base HEAD `03367c32`. NOT pushed — SANNI approval pending:
"Haan, human-like fix push karo".

Phone test after push: chat me udaas baat batao → pehle ehsaas,
phir hal; mazaak karo → halki-phulki; do shabd likho → chhota
jawab; "tum insaan ho kya?" → imaandaar AI jawab; Live call par
natural pause + mood mirroring; purani baat (exam/plan) ka
natural zikr.

Pushed: commit c10aa128 (parent 03367c32 browser power), 2026-12-14. Stamp rides next push.
