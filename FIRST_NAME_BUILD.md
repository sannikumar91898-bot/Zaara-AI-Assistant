# First-Name-Only Addressing — Build Note

Date: 2026-12-11. Local only, NOT pushed. GitHub HEAD stays `310fb978`.

## What SANNI reported live (voice call 2026-12-11 ~12:26 IST)

Zaara kept calling him "Sanni Kumar" over and over — "Hello Sanni Kumar,
Sanni Kumar" every turn — awkward, like a hiccup. He wants it fixed
GLOBAL, for every user in the world, not just for him: first name only
("SANNI", not "Sanni Kumar"; "Rajesh", not "Rajesh Singh"), used only
occasionally and naturally — never the full name, never repeated every
message.

## Root cause (found in code, not guessed)

The stored name is the FULL name the user typed at login ("Sanni Kumar")
or told her in chat ("mera naam Sanni Kumar hai" — the name capture
takes up to two words). That full name was then injected into the
system prompt with this instruction:

- EN: "Always address the user by this name in every reply"
- HI: "Har jawab me user ko isi naam se pukaaro"

"Every reply" + full name = the exact hiccup SANNI heard. The same
full name also leaked into the greeting ("Namaste, Sanni Kumar!"), the
[SOUL]/[USER] persona block (`name: Sanni Kumar`), the Morning Digest
("Good morning, Sanni Kumar!"), the empty-chat heading
("Hello, Sanni Kumar!"), and the name-save confirmation, which repeated
the name twice in one message.

## Fix — one shared helper, used at every addressing site

New `lib/names.ts` (zero imports, usable from anywhere):

- `firstNameOf(fullName)` — first word of the stored name, leading
  honorifics skipped (Mr/Mrs/Dr/Shri…), punctuation stripped. Works
  for Roman and Devanagari (the first word IS the first name) and
  single names pass through unchanged. The full name stays stored in
  the profile — only the addressing derives the first name. No name is
  hardcoded in logic anywhere (doc-comment examples only, matching
  existing code style).

Changed files:

- `lib/names.ts` — NEW, `firstNameOf()`.
- `lib/persona.ts` — `systemPromptFor` now injects only the first
  name with a new global rule (EN + HI): first name only, never the
  full name or surname; use it only occasionally and naturally, like
  a close friend — never in every reply, never repeated again and
  again. Base persona lines tightened the same way ("first name
  warmly, only now and then"). `greetingFor` greets with the first
  name only. Call mode and text chat both covered (the rule sits in
  the shared prompt builder); kids mode never injects a name at all.
- `lib/persona-files.ts` — persona block now carries `name: <first>`
  (relative import `./names`, keeping the file's no-`@/` rule).
- `lib/chat.ts` — name-save confirmation uses the first name ONCE
  ("Theek hai, Sanni! Ab se main tumhe isi naam se bulaungi…")
  instead of twice; assistant-rename branch untouched.
- `lib/ultron.ts` — Morning Digest greeting uses the first name.
- `components/ChatBox.tsx` — empty-chat heading uses the first name.

Not changed: stored profile name (still the full name the user typed),
profile display, login page, name-capture patterns, persona warmth,
pricing, avatar face, credentials. No "Sanni"-specific special case.

## Verification (local)

- `npx tsc --noEmit`: **0 errors**
- `npm run check:ui-english`: **PASS**
- `npm run build`: **PASS**
- Unit tests (compiled standalone, then temp test file deleted):
  **30/30 pass** — extraction (Sanni Kumar → Sanni, Rajesh Singh →
  Rajesh, single name, Devanagari सन्नी कुमार → सन्नी, honorifics,
  padded/hyphenated/empty), prompt EN + HI + call mode (first-name
  rule present, full name absent, old "every reply" sentence gone),
  kids mode (no name), greeting EN + HI, persona block, digest,
  name-command reply (first name exactly once, no full name).
- Built-chunk check: new rule text ("never their full name") present
  in the built `/api/chat` server chunk; the old "every reply" rule
  absent from the whole build.
- **10x smoke: 10 rounds × 6 routes** (`/chat`, `/settings`,
  `/workers`, `/browser`, `/connectors`, `/profile`) — **60/60 200**,
  slowest 61ms. `POST /api/chat` with a full name + `callMode` → 200;
  HI + full name → 200. Test server stopped afterwards.

## Honest limits — needs SANNI's phone test

- The rule is prompt-level: a real multi-turn conversation on his
  phone is the true test that she says "SANNI" once in a while and
  never "Sanni Kumar" again. An LLM can still occasionally over-use
  a name; the prompt now forbids it explicitly, but only live chat
  proves the feel.
- First-name extraction for unusual formats (multi-word first names
  like "Mary Jane", names with titles after the name, single-letter
  names) takes the first token — a reasonable global default, not
  perfect for every naming convention.
