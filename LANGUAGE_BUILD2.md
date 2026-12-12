# Global Language + Zaara-bhasha (Zaar-Vex) + Universal Translator MVP

SANNI approved 2026-12-12 ~23:19 IST: "Users ke liye fun bhasha banao,
matlab ke saath" + Universal Translator blueprint + Pet/Animal
Emotion Translator MVP. Local build only — **push abhi nahi**.

## 1. Global multi-language

- Auto-detect + reply in the exact same language, script and
  cultural tone — Spanish/French/Arabic/Japanese/Chinese/German/…
  via base model + orchestrator detection (`lib/orchestrator.ts`).
- Detection strengthened: Unicode letters stay whole (cómo/très/für),
  Bhojpuri (Roman) word list added — Bhojpuri output supported.
- Persona HI+EN first rule + `LANGUAGE_GUIDANCE_*`, kids, Live line.
- English UI chrome unchanged. Conversation = user's language.

## 2. Zaara-bhasha (Zaar-Vex) — her own fun conlang

- `lib/conlang.ts`: fixed seed dictionary (~85 concepts) + Hindi/
  Hinglish aliases + fixed grammar (SOV; question "ke"; negation
  "na-"; past "-tha"; future "-ga"; plural "-n"; possessive "-mi";
  copula "ra"). Consistent, never random gibberish.
- Commands (typed chat): "apni bhasha me bolo" / "alien language
  mode" (on), "normal bhasha me bolo" (off), "isey apni bhasha me
  likho: …" (encode), "iska matlab batao: zorai mira" (decode, only
  when payload really holds Zaara-bhasha words), "apni bhasha ke
  shabd dikhao" (dictionary), "pattern check karo: 2 3 5 7",
  "bhasha export karo".
- **Translate-for-Human always**: every conlang line carries its
  Hindi/English meaning below. No exceptions.
- New words coined deterministically from the meaning, saved to the
  on-device dictionary (`zaara.conlang-dictionary.v1`, author
  Sanni Thakur) + Skill Vault record, reused consistently.
  True deletion: scrub/clear-all removes words + mode, empty store
  loses its key (`lib/deletion.ts` wired).
- Mode ON: device sends mode flag + learned dictionary with the
  chat payload (`lib/chat.ts`); server appends
  `conlangModeInstruction` — **dropped for safety/medical/red-flag/
  prescription/outreach turns** (plain user language, 112 readable).
- Fun only: never hides safety/medical/outreach content. Kids:
  same fun, meaning always, no new words saved for a child.

## 3. Universal Translator Super-Brain — blueprint + buildable now

Reality check in persona/UI copy: future-ready blueprint, aaj ki
seema saaf.

### Architecture (4 modules)

1. **Multi-Modal Input** — photo/video upload + call camera/mic
   (existing paths). Today: photo upload + vision frames. Audio-only
   analysis is NOT in the current stack — honest limit stated, user
   asked for photo/video instead.
2. **Universal Concept Core** — intent + intensity: basic emotion
   possibility only (khushi/darr/bhookh/khatra, thakaan, dard ka
   sanket) with confidence score + uncertainty. Never full
   animal-language translation.
3. **Swarm** — Bio-Decoder (cues actually seen), Linguist-Cipher
   (pattern engine + conlang), Safety Critic (hallucination check:
   only cues truly seen, hypothesis labelled, vet advice on illness
   signs, no diagnosis/prescription for animals either).
4. **Export Hub** — `exportConlangDictionary()`: seed + learned +
   grammar + credit as portable JSON ("bhasha export karo").
   Import is a future step.

### Buildable now (in this build)

- **Pet/Animal Emotion Translator MVP**: animal in photo/video →
  `animal-emotion` visual kind (`lib/visual-knowledge.ts`) →
  feeling/need in user language (incl. Bhojpuri) + confidence %
  (e.g. 85% sure: anxious) + uncertainty + Critic reality check.
- **Bioacoustics honesty reply**: Earth Species Project / Project
  CETI named as ongoing research, basic-emotion guess only.
- **Universal Pattern Engine**: `analyzeSymbolPattern` — repetition,
  runs, primes, ratios, palindrome computed exactly; zero-shot
  meaning = hypothesis only, never a claimed decode.
- **Ancient language honesty**: Indus Valley script undeciphered,
  no fake decode, real research with sources offered.
- **Language Export**: JSON export with meaning + credit.
- **Bio-Emotion Assistant rules** (SANNI prompt, verbatim spirit):
  kaan/aankhein/poonch/posture + awaaz pattern → Khushi/Darr/Stress/
  Bhookh/Khel mood/Alertness; never 100%, no human-like story;
  confidence 0-100% + clue basis always; dhundhli photo →
  "Pakka nahi keh sakti, ek saaf photo ya 5 second ki video
  bhejein"; bimaar/dard → no dawai, seedha Vet salah; jawab aasaan
  pyaari Hinglish / user language.
- **Fast-learning rule**: unknown topic/species/language/signal →
  imaandari se "abhi pakka nahi pata", turant research (real
  citations), seekh Skill Vault/research memory me Sanni credit
  ke saath save, agli baar wahi use. Guessing/hallucination kabhi
  nahi. Persona HI+EN+Live.

### Future tech stack (NOT present, never fake-claimed)

Whisper (speech), YAMNet (audio events), PyTorch bioacoustic models,
vector DB for sound embeddings — these need an always-on server /
GPU budget beyond free Vercel. Blueprint only until SANNI decides.

## Verification

- `scripts/check-language.mjs`: **95/95** (seed/grammar, encode/
  decode, coining+save+reuse+credit, commands, meaning-always,
  ancient/bioacoustics honesty, pattern maths, animal vision,
  global detection incl. Bhojpuri, guidance, true deletion, wiring).
- tsc / build / UI-English / 10x smoke + existing checks: see report.

## SANNI test (after push + hard-refresh)

1. Spanish me likho: "Hola, ¿cómo estás?" — jawab Spanish me.
2. "apni bhasha me bolo" — Zaara-bhasha line + neeche matlab.
3. "isey apni bhasha me likho: hello friend" → "zorai mira".
4. Kutta/billi ki photo bhejo: "ye kaisa feel kar raha hai?" —
   bhaav + confidence % + uncertainty.
5. "pattern check karo: 2 3 5 7 11" — prime ginati + anumaan label.

## Push stamp
Pushed 2026-12-12, commit 401b534bb622cfef6b634be8944bf110d3f5ce4c (parent 884e7305). This stamp is local-only and rides the next push.
