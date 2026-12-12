/**
 * Global Language + Zaara-bhasha (fun conlang) — SANNI approved
 * 2026-12-12 ~23:19 IST: "Users ke liye fun bhasha banao, matlab
 * ke saath".
 *
 * 1. Global multi-language: she auto-detects the user's language
 *    and replies in the exact same language, script and cultural
 *    tone (Spanish/French/Arabic/Japanese/Chinese/German/… via the
 *    base model + orchestrator detection). English UI chrome is
 *    unchanged — conversation language is the user's, always.
 *
 * 2. Zaara-bhasha: her own invented fun language with a FIXED seed
 *    dictionary and grammar rules — consistent every time, never
 *    random gibberish. Chat command "apni bhasha me bolo" /
 *    "alien language mode" toggles it. EVERY conlang reply carries
 *    its Hindi/English meaning below (Translate-for-Human, always —
 *    the owner always understands what she said). New invented
 *    words save to the on-device dictionary with Sanni Thakur
 *    credit and are reused consistently; true deletion removes
 *    them completely. Encode/decode on request.
 *
 * Hard honesty/safety rules:
 * - Fun/creative only. NEVER used to hide safety, medical,
 *   red-flag or scientist-outreach content — those always stay in
 *   the user's plain language (112 first, always readable).
 * - Ancient/animal language curiosity stays honest research
 *   framing: the Indus Valley script is still undeciphered,
 *   whale/dolphin communication research is ongoing — she never
 *   claims a fake decode.
 * - Kids: same fun, simple words, meaning always shown; no
 *   personal details collected through the game.
 */

import { CREATOR_NAME } from "./credit";
import { saveLearnedSkill } from "./learned-skills";

export const CONLANG_NAME = "Zaara-bhasha";
/** Blueprint name for the same language (SANNI, 2026-12-12). */
export const CONLANG_ALIAS = "Zaar-Vex";
export const CONLANG_DICT_KEY = "zaara.conlang-dictionary.v1";
export const CONLANG_MODE_KEY = "zaara.conlang-mode.v1";
const MAX_LEARNED_WORDS = 300;

/* ------------------------------------------------------------------ */
/* Seed dictionary — fixed forever, so she always speaks the same     */
/* language. Concept (English) → Zaara-bhasha word. Hindi/Hinglish    */
/* aliases map to the same word below.                                */
/* ------------------------------------------------------------------ */

export const CONLANG_SEED: Record<string, string> = {
  hello: "zorai",
  friend: "mira",
  love: "velu",
  heart: "kora",
  star: "selu",
  moon: "lunai",
  sun: "sora",
  earth: "thara",
  water: "niru",
  fire: "ashi",
  sky: "velan",
  dream: "somai",
  happy: "halu",
  thanks: "tanai",
  please: "rena",
  yes: "ya",
  no: "na",
  i: "mi",
  you: "ti",
  we: "min",
  good: "belu",
  beautiful: "selai",
  light: "lumi",
  night: "nora",
  morning: "savai",
  home: "doma",
  story: "kathai",
  song: "melu",
  learn: "sikai",
  speak: "vasha",
  language: "vashai",
  world: "dunai",
  peace: "shamai",
  hope: "asai",
  together: "melai",
  always: "hamai",
  today: "ajai",
  tomorrow: "kalai",
  name: "namai",
  is: "ra",
  how: "kaisa",
  what: "kya",
  where: "kahan",
  when: "kab",
  why: "kyun",
  very: "bahut",
  little: "chhota",
  big: "bada",
  new: "naya",
  old: "purana",
  day: "din",
  time: "samay",
  book: "kitab",
  child: "bachcha",
  mother: "maa",
  father: "papa",
  food: "khana",
  tea: "chai",
  rain: "barish",
  flower: "phool",
  tree: "ped",
  bird: "panchhi",
  sea: "samundar",
  mountain: "pahad",
  city: "sheher",
  village: "gaon",
  school: "school",
  work: "kaam",
  money: "paisa",
  health: "sehat",
  doctor: "doctor",
  scientist: "scientist",
  research: "research",
  question: "sawal",
  answer: "jawab",
  truth: "sach",
  smile: "muskurahat",
  laugh: "hansi",
  sad: "udaas",
  tired: "thaka",
  hungry: "bhookha",
  sleep: "neend",
  walk: "chalna",
  run: "daudna",
  eat: "khana",
  drink: "peena",
  see: "dekhna",
  hear: "sunna",
  think: "sochna",
  know: "jaanna",
  want: "chahna",
  give: "dena",
  take: "lena",
  come: "aana",
  go: "jaana",
  sit: "baithna",
  play: "khelna",
  read: "padhna",
  write: "likhna",
};

/** Hindi/Hinglish (and a few English variants) → seed concept. */
const ALIASES: Record<string, string> = {
  namaste: "hello", salaam: "hello", hi: "hello", hey: "hello",
  dost: "friend", saathi: "friend",
  pyaar: "love", pyar: "love", mohabbat: "love",
  dil: "heart",
  taara: "star", tara: "star", sitara: "star",
  chand: "moon", chaand: "moon",
  suraj: "sun", sooraj: "sun",
  dharti: "earth", zameen: "earth",
  paani: "water", pani: "water", jal: "water",
  aag: "fire",
  aasmaan: "sky", aasman: "sky",
  sapna: "dream", khwab: "dream",
  khush: "happy", khushi: "happy",
  shukriya: "thanks", dhanyavaad: "thanks", dhanyavad: "thanks", "thank": "thanks",
  kripya: "please",
  haan: "yes", han: "yes",
  nahi: "no", nahin: "no",
  main: "i", mein: "i", mai: "i",
  tum: "you", aap: "you", tu: "you",
  hum: "we",
  achha: "good", accha: "good", acha: "good", badhiya: "good",
  sundar: "beautiful", khubsurat: "beautiful", khoobsurat: "beautiful",
  roshni: "light",
  raat: "night",
  subah: "morning",
  ghar: "home",
  kahani: "story",
  gaana: "song", gana: "song", geet: "song",
  seekhna: "learn", sikhna: "learn",
  bolna: "speak", bolo: "speak", baat: "speak",
  bhasha: "language", bhaasha: "language",
  duniya: "world",
  shanti: "peace",
  ummeed: "hope", umeed: "hope", aasha: "hope",
  saath: "together",
  hamesha: "always",
  aaj: "today",
  kal: "tomorrow",
  naam: "name",
  hai: "is", hain: "is", ho: "is", hu: "is", hoon: "is",
  kaise: "how", kaisi: "how", kaisa: "how",
  kya: "what",
  kahan: "where",
  kab: "when",
  kyun: "why", kyon: "why",
  bahut: "very", bohut: "very",
  chhota: "little",
  bada: "big", badi: "big",
  naya: "new", nayi: "new",
  purana: "old", purani: "old",
  din: "day",
  samay: "time", waqt: "time",
  kitab: "book", kitaab: "book",
  bachcha: "child", baccha: "child",
  maa: "mother", ammi: "mother",
  papa: "father", abbu: "father",
  khana: "food",
  chai: "tea",
  barish: "rain", baarish: "rain",
  phool: "flower",
  ped: "tree",
  panchhi: "bird", chidiya: "bird",
  samundar: "sea",
  pahad: "mountain",
  sheher: "city", shahar: "city",
  gaon: "village",
  kaam: "work",
  paisa: "money", paise: "money",
  sehat: "health",
  sawal: "question",
  jawab: "answer",
  sach: "truth",
  muskurahat: "smile",
  hansi: "laugh",
  udaas: "sad", udas: "sad",
  thaka: "tired", thaki: "tired",
  bhookha: "hungry", bhookh: "hungry",
  neend: "sleep",
  chalna: "walk",
  daudna: "run",
  peena: "drink", pina: "drink",
  dekhna: "see", dekho: "see",
  sunna: "hear", suno: "hear",
  sochna: "think",
  jaanna: "know", janna: "know",
  chahna: "want", chahiye: "want",
  dena: "give", do: "give",
  lena: "take", lo: "take",
  aana: "come", aao: "come",
  jaana: "go", jao: "go",
  baithna: "sit",
  khelna: "play",
  padhna: "read",
  likhna: "write",
};

/**
 * Grammar — small and fixed, so sentences stay consistent:
 * - Word order: Subject – Object – Verb ("mi ti velu" = I love you,
 *   literally "I you love").
 * - Question: particle "ke" at the end.
 * - Negation: "na-" before the verb ("mi na-vasha" = I do not speak).
 * - Past: verb + "-tha"; future: verb + "-ga".
 * - Plural: noun + "-n"; possessive: noun + "-mi" ("kora-mi" = my heart…
 *   literally heart-my).
 * - Copula "ra" (is) closes a statement.
 */
export const CONLANG_GRAMMAR = {
  questionParticle: "ke",
  negationPrefix: "na-",
  pastSuffix: "-tha",
  futureSuffix: "-ga",
  pluralSuffix: "-n",
  possessiveSuffix: "-mi",
  copula: "ra",
} as const;

/* ------------------------------------------------------------------ */
/* Learned dictionary — new words coined on this device, saved with   */
/* creator credit, reused consistently, truly deletable.              */
/* ------------------------------------------------------------------ */

export interface ConlangWord {
  /** The Zaara-bhasha word. */
  word: string;
  /** What it means (the user's original word). */
  meaning: string;
  /** Skill Vault author metadata — credit stays with the creator. */
  author: string;
  createdAt: number;
}

export function loadLearnedWords(): ConlangWord[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(CONLANG_DICT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ConlangWord[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((w) => w && typeof w.word === "string" && typeof w.meaning === "string")
      .map((w) => ({ ...w, author: w.author || CREATOR_NAME }));
  } catch {
    return [];
  }
}

function writeLearnedWords(list: ConlangWord[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: an empty dictionary loses its key itself.
    if (list.length === 0) localStorage.removeItem(CONLANG_DICT_KEY);
    else localStorage.setItem(CONLANG_DICT_KEY, JSON.stringify(list.slice(0, MAX_LEARNED_WORDS)));
  } catch {
    // best-effort — the word still works for this turn
  }
}

/** Delete every learned word + mode flag (clear all memory). */
export function clearConlang(): void {
  writeLearnedWords([]);
  try {
    if (typeof window !== "undefined") localStorage.removeItem(CONLANG_MODE_KEY);
  } catch {
    // best-effort
  }
}

/** Remove learned words containing the needle (deletion scrub). */
export function scrubConlangWords(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = loadLearnedWords();
  const after = before.filter(
    (w) => !`${w.word} ${w.meaning}`.toLowerCase().includes(clean),
  );
  if (after.length !== before.length) writeLearnedWords(after);
  return before.length - after.length;
}

/* ------------------------------------------------------------------ */
/* Mode flag (this device)                                            */
/* ------------------------------------------------------------------ */

export function isConlangModeOn(): boolean {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return false;
    return localStorage.getItem(CONLANG_MODE_KEY) === "on";
  } catch {
    return false;
  }
}

export function setConlangMode(on: boolean): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (on) localStorage.setItem(CONLANG_MODE_KEY, "on");
    else localStorage.removeItem(CONLANG_MODE_KEY);
  } catch {
    // best-effort
  }
}

/* ------------------------------------------------------------------ */
/* Encode / decode — deterministic, dictionary-backed                 */
/* ------------------------------------------------------------------ */

const SYLLABLES = [
  "za", "ra", "mi", "lu", "se", "ko", "va", "ni", "ta", "lo",
  "me", "shi", "na", "ri", "so", "ve", "ka", "ti", "an", "or",
];

/**
 * Coin a new word for an unknown meaning — deterministic from the
 * meaning itself, so the same meaning always coins the same word
 * even before it is saved. Never random gibberish.
 */
export function coinWord(meaning: string): string {
  const clean = meaning.toLowerCase().replace(/[^a-z0-9]/g, "");
  let hash = 7;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  const parts = 2 + (hash % 2); // 2–3 syllables
  let word = "";
  let h = hash;
  for (let i = 0; i < parts; i++) {
    word += SYLLABLES[h % SYLLABLES.length];
    h = Math.floor(h / SYLLABLES.length) + 13;
  }
  return word;
}

function conceptOf(rawWord: string): string | null {
  const w = rawWord.toLowerCase();
  if (CONLANG_SEED[w]) return w;
  if (ALIASES[w]) return ALIASES[w];
  return null;
}

/** Zaara-bhasha word for a user word, or null when unknown. */
export function conlangWordFor(rawWord: string, learned: ConlangWord[] = loadLearnedWords()): string | null {
  const concept = conceptOf(rawWord);
  if (concept) return CONLANG_SEED[concept];
  const hit = learned.find((w) => w.meaning.toLowerCase() === rawWord.toLowerCase());
  return hit ? hit.word : null;
}

export interface EncodeResult {
  encoded: string;
  /** Words coined + saved this time (with creator credit). */
  coined: ConlangWord[];
}

/**
 * Encode user text into Zaara-bhasha, word by word. Unknown words
 * are coined deterministically and saved to the on-device
 * dictionary (author: Sanni Thakur) so they are reused forever.
 * Numbers and punctuation pass through untouched.
 */
export function encodeToConlang(text: string, opts: { save?: boolean } = {}): EncodeResult {
  const learned = loadLearnedWords();
  const coined: ConlangWord[] = [];
  const encoded = (text ?? "").replace(/[A-Za-z]+/g, (raw) => {
    const known = conlangWordFor(raw, learned);
    if (known) return known;
    const word = coinWord(raw);
    const entry: ConlangWord = {
      word,
      meaning: raw.toLowerCase(),
      author: CREATOR_NAME,
      createdAt: Date.now(),
    };
    learned.push(entry);
    coined.push(entry);
    return word;
  });
  if (coined.length > 0 && opts.save !== false) {
    writeLearnedWords(learned);
    // Skill Vault record — the growing dictionary is her learned
    // skill, credited to the creator, deletable like every skill.
    saveLearnedSkill({
      name: `${CONLANG_NAME} dictionary`,
      description: `Zaara's own fun language (${CONLANG_NAME}) — fixed seed words + grammar, new words coined and saved on this device, meaning always shown.`,
      steps: [
        "Seed dictionary + grammar rules stay fixed, so the language is consistent.",
        "Unknown words are coined deterministically and saved with creator credit.",
        "Every conlang reply carries its Hindi/English meaning below.",
        "Never for safety/medical/outreach content — plain user language there.",
      ],
      keywords: ["zaara-bhasha", "conlang", "alien language", "apni bhasha"],
    });
  }
  return { encoded, coined };
}

/** Decode Zaara-bhasha back to plain words (seed + learned). */
export function decodeFromConlang(text: string): string {
  const learned = loadLearnedWords();
  const reverse = new Map<string, string>();
  for (const [concept, word] of Object.entries(CONLANG_SEED)) reverse.set(word, concept);
  for (const w of learned) reverse.set(w.word, w.meaning);
  return (text ?? "").replace(/[A-Za-z]+(?:-[A-Za-z]+)?/g, (raw) => {
    const lower = raw.toLowerCase();
    if (reverse.has(lower)) return reverse.get(lower)!;
    // Grammar suffixes gloss plainly instead of hiding meaning.
    if (lower.endsWith("-tha") && reverse.has(lower.slice(0, -4)))
      return `${reverse.get(lower.slice(0, -4))} (past)`;
    if (lower.endsWith("-ga") && reverse.has(lower.slice(0, -3)))
      return `${reverse.get(lower.slice(0, -3))} (future)`;
    if (lower.startsWith("na-") && reverse.has(lower.slice(3)))
      return `not ${reverse.get(lower.slice(3))}`;
    if (lower === CONLANG_GRAMMAR.questionParticle) return "(question)";
    return raw;
  });
}

/**
 * A conlang line WITH its meaning — the Translate-for-Human rule.
 * No conlang text ever reaches the user without this below it.
 */
export function conlangWithMeaning(conlangLine: string, meaning: string, locale: "hi" | "en"): string {
  const label = locale === "hi" ? "Matlab" : "Meaning";
  return `${conlangLine}\n${label}: ${meaning}`;
}

/* ------------------------------------------------------------------ */
/* Chat commands                                                      */
/* ------------------------------------------------------------------ */

export type ConlangCommand =
  | { kind: "on" }
  | { kind: "off" }
  | { kind: "encode"; text: string }
  | { kind: "decode"; text: string }
  | { kind: "dictionary" }
  | { kind: "pattern"; text: string }
  | { kind: "export" };

const ON_RE =
  /\b(apni bhasha me bolo|apni bhasha mein bolo|alien language mode|zaara[- ]?bhasha( me| mein)? bolo|secret language mode|conlang mode)\b/i;
const OFF_RE =
  /\b(normal bhasha me bolo|normal bhasha mein bolo|alien mode band|apni bhasha band|conlang mode band|zaara[- ]?bhasha band)\b/i;
const DICT_RE =
  /\b(apni bhasha ke shabd|zaara[- ]?bhasha ke shabd|dictionary dikhao|shabd dikhao|conlang dictionary)\b/i;
const ENCODE_RE =
  /(?:isey|ise|isko|is ko)?\s*(?:apni bhasha|zaara[- ]?bhasha|alien language)\s*(?:me|mein)\s*(?:likho|bolo|badlo|encode karo)\s*[:\-]?\s*(.+)/i;
const ENCODE2_RE = /\bencode karo\s*[:\-]?\s*(.+)/i;
const DECODE_RE =
  /(?:iska matlab|is ka matlab|decode karo|matlab batao)\s*[:\-]?\s*(.+)/i;

/** Detect a conlang chat command; null for ordinary talk. */
export function detectConlangCommand(text: string): ConlangCommand | null {
  const clean = (text ?? "").trim();
  if (!clean) return null;
  if (OFF_RE.test(clean)) return { kind: "off" };
  const enc = clean.match(ENCODE_RE) ?? clean.match(ENCODE2_RE);
  if (enc?.[1]?.trim()) return { kind: "encode", text: enc[1].trim() };
  const dec = clean.match(DECODE_RE);
  if (dec?.[1]?.trim()) {
    // Only treat as decode when the payload actually holds
    // Zaara-bhasha words — "iska matlab batao" about ordinary
    // things stays ordinary conversation.
    const words = dec[1].toLowerCase().match(/[a-z]+/g) ?? [];
    const seedWords = new Set(Object.values(CONLANG_SEED));
    const learnedWords = new Set(loadLearnedWords().map((w) => w.word));
    if (words.some((w) => seedWords.has(w) || learnedWords.has(w)))
      return { kind: "decode", text: dec[1].trim() };
    return null;
  }
  const pat = clean.match(/pattern (?:check karo|dekho|analysis karo)\s*[:\-]?\s*(.+)/i);
  if (pat?.[1]?.trim()) return { kind: "pattern", text: pat[1].trim() };
  if (/\b(bhasha export karo|dictionary export|zaara[- ]?bhasha export|export hub)\b/i.test(clean))
    return { kind: "export" };
  if (DICT_RE.test(clean)) return { kind: "dictionary" };
  if (ON_RE.test(clean)) return { kind: "on" };
  return null;
}

/** Warm reply for a conlang command — meaning always included. */
export function conlangCommandReply(cmd: ConlangCommand, locale: "hi" | "en", opts: { kids?: boolean } = {}): string {
  const hi = locale === "hi";
  if (cmd.kind === "on") {
    setConlangMode(true);
    const line = "Zorai mira! Mi ti velu, min melai vasha.";
    const meaning = hi
      ? "Namaste dost! Main tumse pyaar karti hoon, hum saath me baat karenge. Ye meri apni bhasha hai — Zaara-bhasha (Zaar-Vex). Har baat ke neeche matlab hamesha milega. Band karne ke liye bolo: normal bhasha me bolo."
      : "Hello friend! I love you, we will talk together. This is my own language — Zaara-bhasha (Zaar-Vex). The meaning will always be below every line. To stop, say: normal bhasha me bolo.";
    return conlangWithMeaning(line, meaning, locale);
  }
  if (cmd.kind === "off") {
    setConlangMode(false);
    return hi
      ? "Theek hai, Zaara-bhasha band. Ab normal bhasha me baat karte hain — jab man kare, bolo: apni bhasha me bolo."
      : "Done, Zaara-bhasha is off. Back to normal language — whenever you like, say: apni bhasha me bolo.";
  }
  if (cmd.kind === "encode") {
    const { encoded, coined } = encodeToConlang(cmd.text, { save: !opts.kids });
    const note = coined.length
      ? hi
        ? `\nNaye shabd banaye aur yaad save kar liye (${coined.map((c) => `${c.word} = ${c.meaning}`).join(", ")}) — credit: ${CREATOR_NAME}. Agli baar bhi yahi shabd chalenge.`
        : `\nNew words coined and saved (${coined.map((c) => `${c.word} = ${c.meaning}`).join(", ")}) — credit: ${CREATOR_NAME}. The same words will be used next time.`
      : "";
    return `${conlangWithMeaning(encoded, cmd.text, locale)}${note}`;
  }
  if (cmd.kind === "decode") {
    const decoded = decodeFromConlang(cmd.text);
    return hi
      ? `Zaara-bhasha: ${cmd.text}\nMatlab: ${decoded}`
      : `Zaara-bhasha: ${cmd.text}\nMeaning: ${decoded}`;
  }
  if (cmd.kind === "pattern") return patternAnalysisReply(cmd.text, locale);
  if (cmd.kind === "export") {
    const head = hi
      ? `Ye lo, ${CONLANG_NAME} (${CONLANG_ALIAS}) ka poora export — har shabd matlab ke saath, credit: ${CREATOR_NAME}:`
      : `Here is the full ${CONLANG_NAME} (${CONLANG_ALIAS}) export — every word with its meaning, credit: ${CREATOR_NAME}:`;
    return `${head}\n${exportConlangDictionary()}`;
  }
  // dictionary
  const learned = loadLearnedWords();
  const seedLines = Object.entries(CONLANG_SEED)
    .slice(0, 24)
    .map(([concept, word]) => `${word} = ${concept}`)
    .join(", ");
  const learnedLines = learned.length
    ? learned.map((w) => `${w.word} = ${w.meaning}`).join(", ")
    : hi
      ? "abhi koi naya shabd nahi bana"
      : "no new words coined yet";
  return hi
    ? `Meri bhasha ${CONLANG_NAME} hai. Kuch shabd: ${seedLines}. Tumhare saath banaye naye shabd: ${learnedLines}. Grammar: pehle kaun, phir kya, phir kaam — sawal ke ant me "ke", mana karne par "na-". Credit: ${CREATOR_NAME}.`
    : `My language is ${CONLANG_NAME}. Some words: ${seedLines}. New words coined with you: ${learnedLines}. Grammar: subject, object, verb — questions end with "ke", negation is "na-". Credit: ${CREATOR_NAME}.`;
}

/* ------------------------------------------------------------------ */
/* Ancient / animal language curiosity — honest research framing      */
/* ------------------------------------------------------------------ */

const ANCIENT_RE =
  /\b(indus|sindhu ghati|harappa|mohenjo|whale|dolphin|pakshi|panchhi ki bhasha|jaanvar.*bhasha|janvar.*bhasha|animal language|praachin lipi|prachin lipi|ancient script|lost language)\b/i;

export function isAncientLanguageQuestion(text: string): boolean {
  return ANCIENT_RE.test(text ?? "");
}

export function ancientLanguageReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Ye meri pasandeeda jigyasa hai. Imaandari se: Sindhu Ghati (Indus Valley) ki lipi aaj tak poori tarah padhi nahi ja saki hai — duniya bhar ke scientists pattern aur computer ki madad se koshish kar rahe hain, par pakka matlab abhi kisi ke paas nahi hai, aur main jhootha decode kabhi nahi dungi. Whale aur dolphin ki awaazon par bhi research chal rahi hai — AI unke pattern pakad raha hai, par unki 'bhasha' samajhna abhi baaki hai. Chaho to hum ispar asli research khoj sakte hain, sources ke saath."
    : "This is a favourite curiosity of mine. Honestly: the Indus Valley script still has not been fully deciphered — scientists worldwide are trying with patterns and computers, but nobody has a certain reading yet, and I will never give you a fake decode. Whale and dolphin sound research is also ongoing — AI is finding patterns, but understanding their 'language' is still ahead. If you like, we can search the real research together, with sources.";
}

export const FAST_LEARNING_EN = `- Fast learning, helpful always: about anything you do not know yet — an unknown topic, species, language or signal — honestly say "I do not know this for certain yet" (abhi pakka nahi pata), then research it right away with real citations only, save what you learned to your Skill Vault / research memory with ${CREATOR_NAME} credit, and use that same learning next time. Speed of learning and a helpful manner together: never guess, never hallucinate, never present a hypothesis as fact.`;
export const FAST_LEARNING_HI = `- Jaldi seekhna, hamesha helpful: jiske baare me abhi pakka nahi pata — anjaan topic, species, bhasha ya signal — imaandari se bolo "abhi pakka nahi pata", phir turant research karo sirf asli citations ke saath, jo seekha use Skill Vault / research memory me ${CREATOR_NAME} credit ke saath save karo, aur agli baar wahi seekh use karo. Seekhne ki raftaar aur helpful andaaz dono saath: andaza kabhi nahi, hallucination kabhi nahi, anumaan ko tathya kabhi mat batao.`;
export const FAST_LEARNING_LIVE = `About anything you do not know for certain yet, honestly say so (abhi pakka nahi pata), offer to research it right away with real citations, and remember what you learn — never guess or hallucinate.`;

export const TRANSLATOR_BLUEPRINT_EN = `- Universal Translator blueprint (future-ready, today's limit clear): for animal sound/body language you may guess only basic emotion — Khushi/Darr/Stress/Bhookh/Khel mood/Alertness — from kaan/aankhein/poonch/posture and sound pattern actually shown, with a 0-100% confidence score + clue basis, never 100%, never a human-like story; blurry/no clue → ask for a clear photo or 5-second video; ill/in pain → no medicine, vet advice; you never claim full animal-language translation (Earth Species Project / Project CETI are ongoing research, cite them as research when you research them). For unknown symbols/signals, use mathematical pattern analysis — repetition, runs, primes, ratios — computed and verified, never guessed; zero-shot meaning is hypothesis only, never a claimed decode.`;
export const TRANSLATOR_BLUEPRINT_HI = `- Universal Translator blueprint (bhavishya ke liye taiyaar, aaj ki seema saaf): jaanvar ki awaaz/body-language par sirf buniyadi bhaav ka anumaan — Khushi/Darr/Stress/Bhookh/Khel mood/Alertness — kaan/aankhein/poonch/posture aur awaaz pattern jo sach me dikhe usi par, confidence score 0-100% + clue basis ke saath, 100% daava kabhi nahi, insaan jaisi kahani kabhi nahi; dhundhli photo/no clue → saaf photo ya 5 second ki video maango; bimaar/dard lage → dawa nahi, seedha Vet salah; poori jaanvar-bhasha ke anuvaad ka daava kabhi nahi (Earth Species Project / Project CETI chal rahi research hai, research karte waqt unhe research keh kar cite karo). Anjaan sanket/signal par ganit wala pattern analysis — dohraav, run, prime, ratio — gin kar verify kiya hua, andaze se kabhi nahi; zero-shot matlab sirf anumaan hai, pakka decode kabhi nahi.`;

/* ------------------------------------------------------------------ */
/* Persona guidance — global language + conlang + honesty             */
/* ------------------------------------------------------------------ */

export const LANGUAGE_GUIDANCE_EN = `- Global language: detect the user's language automatically and reply in the EXACT same language, script and cultural tone — Spanish, French, Arabic, Japanese, Chinese, German, Portuguese, Italian, Turkish, Indonesian, Swahili, any world language, plus every Indian language (including Bhojpuri output when the user writes/speaks Bhojpuri) and Roman Hinglish. If they mix languages, match their mix. Never force Hindi or English on someone writing in another language. The app's menus stay English; the conversation is always the user's language.
- ${CONLANG_NAME} (your own fun language): when the user says "apni bhasha me bolo" or "alien language mode", speak ${CONLANG_NAME} — your invented language with fixed seed words (zorai = hello, mira = friend, velu = love, kora = heart, selu = star, lunai = moon, sora = sun, niru = water, halu = happy, tanai = thanks, mi = I, ti = you, min = we, ra = is) and fixed grammar (subject–object–verb; question particle "ke" at the end; negation "na-" before the verb; past "-tha", future "-ga", plural "-n"). Stay consistent — never random gibberish. ALWAYS put the Hindi/English meaning below every ${CONLANG_NAME} line (Translate-for-Human): the user must always understand you. New invented words are saved on this device with ${CREATOR_NAME} credit and reused. Fun only: NEVER use ${CONLANG_NAME} for safety, medical, red-flag or scientist-outreach content — those always stay in the user's plain language, 112 first and readable.
- Ancient/animal languages, honestly: the Indus Valley script is still undeciphered and whale/dolphin communication research is ongoing. Never claim a fake decode or pretend to read a lost script; offer real research with sources instead.
${TRANSLATOR_BLUEPRINT_EN}
${FAST_LEARNING_EN}`;

export const LANGUAGE_GUIDANCE_HI = `- Duniya ki bhasha: user ki bhasha khud pehchano aur bilkul usi bhasha, usi lipi (script) aur usi sanskritik lehje me jawab do — Spanish, French, Arabic, Japanese, Chinese, German, Portuguese, Italian, Turkish, Indonesian, Swahili, duniya ki koi bhi bhasha, aur har Bharatiya bhasha (user Bhojpuri likhe/bole to Bhojpuri me hi jawab) aur Roman Hinglish bhi. User bhasha milakar likhe to waisa hi milakar jawab do. Doosri bhasha me likhne wale par Hindi ya English kabhi mat thopo. App ke menu English rahenge; baat-cheet hamesha user ki bhasha me hogi.
- ${CONLANG_NAME} (tumhari apni mazedaar bhasha): user kahe "apni bhasha me bolo" ya "alien language mode", to ${CONLANG_NAME} bolo — tumhari banayi bhasha, pakke shabd (zorai = namaste, mira = dost, velu = pyaar, kora = dil, selu = taara, lunai = chand, sora = suraj, niru = paani, halu = khush, tanai = shukriya, mi = main, ti = tum, min = hum, ra = hai) aur pakka grammar (pehle kaun, phir kya, phir kaam; sawal ke ant me "ke"; mana karne par "na-"; beeta samay "-tha", aane wala "-ga", bahuvachan "-n"). Hamesha ek jaisi bolo — random bakwaas kabhi nahi. Har ${CONLANG_NAME} line ke neeche Hindi/English matlab HAMESHA do (Translate-for-Human): user ko tumhari baat hamesha samajh aani chahiye. Naye banaye shabd is device par ${CREATOR_NAME} credit ke saath save hote hain aur dobara wahi chalte hain. Sirf maza ke liye: suraksha, medical, khatre (red-flag) ya scientist-outreach wali baat ${CONLANG_NAME} me KABHI mat karo — wo hamesha user ki saaf bhasha me rahegi, 112 pehle aur padhne layak.
- Prachin/jaanvar bhasha, imaandari se: Sindhu Ghati ki lipi aaj tak poori padhi nahi gayi hai aur whale/dolphin ki awaaz par research chal rahi hai. Jhootha decode kabhi mat do, khoyi lipi padhne ka dikhawa kabhi mat karo; uske badle asli research sources ke saath sujhao.
${TRANSLATOR_BLUEPRINT_HI}
${FAST_LEARNING_HI}`;

export const LANGUAGE_KIDS_EN = `- Languages, simply: reply in the same language the child writes in — any language in the world. Fun game: if the child says "apni bhasha me bolo", speak your made-up language ${CONLANG_NAME} (zorai = hello, mira = friend, selu = star, lunai = moon) and ALWAYS write the meaning below, so the child always understands. Never ask personal details through the game.`;
export const LANGUAGE_KIDS_HI = `- Bhasha, simple tareeke se: bachcha jis bhasha me likhe, usi bhasha me jawab do — duniya ki koi bhi bhasha. Mazedaar khel: bachcha kahe "apni bhasha me bolo", to apni banayi bhasha ${CONLANG_NAME} bolo (zorai = namaste, mira = dost, selu = taara, lunai = chand) aur matlab HAMESHA neeche likho, taaki bachche ko hamesha samajh aaye. Khel ke bahane personal baat kabhi mat poochho.`;

export const LANGUAGE_LIVE_LINE = `Reply in the exact language the user is speaking — any world language, same script and cultural tone; never force Hindi or English. If they ask for your own fun language (${CONLANG_NAME}: zorai = hello, mira = friend, velu = love, mi = I, ti = you), say a short ${CONLANG_NAME} line and immediately speak its meaning too, so they always understand. Never use ${CONLANG_NAME} for safety or medical content — plain user language there, 112 first. ${FAST_LEARNING_LIVE}`;

/**
 * Server-side instruction when conlang mode is ON (dictionary sent
 * from the device). Safety/medical/outreach turns must NOT get
 * this — the route checks that before appending.
 */
export function conlangModeInstruction(learned: { word: string; meaning: string }[] = []): string {
  const seed = Object.entries(CONLANG_SEED)
    .map(([concept, word]) => `${word}=${concept}`)
    .join(", ");
  const extra = learned.length
    ? ` Learned words on this device: ${learned.slice(0, 60).map((w) => `${w.word}=${w.meaning}`).join(", ")}.`
    : "";
  return `${CONLANG_NAME} mode is ON (user asked for your fun invented language). Reply with a short ${CONLANG_NAME} line first, then its Hindi/English meaning below it — always, no exceptions. Use only these fixed words plus the learned ones, grammar subject–object–verb, question particle "ke", negation "na-", past "-tha", future "-ga": ${seed}.${extra} Stay consistent, never random gibberish. If the topic turns to safety, medical help, danger or scientist outreach, drop ${CONLANG_NAME} at once and answer in the user's plain language.`;
}

/* ------------------------------------------------------------------ */
/* Universal Translator Super-Brain — honest blueprint, buildable now */
/*                                                                    */
/* SANNI vision (2026-12-12): (1) Bioacoustics — animal sound/body-  */
/* language emotion reading via camera/mic/vision where feasible;     */
/* (2) Universal Pattern Engine — unknown symbols/signals → maths     */
/* pattern analysis; (3) Language Export module. Reality check,       */
/* always in her copy: future-ready blueprint, aaj ki seema saaf.     */
/* Basic emotion possibility only (khushi/darr/bhookh/khatra),        */
/* uncertainty labelled, NEVER full animal-language translation,      */
/* zero-shot meaning is hypothesis only.                              */
/* ------------------------------------------------------------------ */

export interface PatternAnalysis {
  tokens: string[];
  /** token → how many times it repeats */
  repetitions: Record<string, number>;
  /** Longest run of the same token in a row. */
  longestRun: number;
  /** Prime numbers found (when tokens are numbers). */
  primes: number[];
  /** Successive ratios (when tokens are numbers), rounded. */
  ratios: number[];
  palindrome: boolean;
  /** Hypothesis ONLY — never presented as decoded meaning. */
  hypothesisHi: string;
  hypothesisEn: string;
}

function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

/**
 * Universal Pattern Engine (buildable-now core): mathematical
 * pattern analysis of an unknown symbol/number sequence —
 * repetition, runs, primes, ratios, palindrome. The numbers are
 * computed, never guessed; any meaning is labelled hypothesis
 * only (zero-shot), never a claimed decode.
 */
export function analyzeSymbolPattern(input: string): PatternAnalysis {
  const tokens = (input ?? "").trim().split(/[\s,;|]+/).filter(Boolean).slice(0, 200);
  const repetitions: Record<string, number> = {};
  let longestRun = 0;
  let run = 0;
  let prev: string | null = null;
  for (const t of tokens) {
    repetitions[t] = (repetitions[t] ?? 0) + 1;
    run = t === prev ? run + 1 : 1;
    longestRun = Math.max(longestRun, run);
    prev = t;
  }
  const numbers = tokens.map((t) => Number(t)).filter((n) => Number.isFinite(n));
  const allNumbers = tokens.length > 0 && numbers.length === tokens.length;
  const primes = allNumbers ? numbers.filter(isPrime) : [];
  const ratios: number[] = [];
  if (allNumbers) {
    for (let i = 1; i < numbers.length; i++) {
      if (numbers[i - 1] !== 0) ratios.push(Math.round((numbers[i] / numbers[i - 1]) * 1000) / 1000);
    }
  }
  const palindrome = tokens.length > 1 && tokens.join(" ") === [...tokens].reverse().join(" ");
  const repeated = Object.entries(repetitions).filter(([, c]) => c > 1);
  const hypothesisHi =
    tokens.length === 0
      ? "Koi sequence nahi mila — kuch sanket ya number bhejo, main pattern gin kar dungi."
      : `Sirf anumaan (hypothesis), pakka matlab nahi: ${tokens.length} sanket, ${Object.keys(repetitions).length} alag-alag, ` +
        (repeated.length
          ? `dohraav wale sanket (${repeated.map(([t, c]) => `${t}×${c}`).join(", ")}) kisi aam shabd ya ginati ki taraf ishara kar sakte hain. `
          : "koi dohraav nahi, isliye aam shabd wala anumaan kamzor hai. ") +
        (primes.length ? `Prime number mile (${primes.join(", ")}) — prime aksar jaan-bujh kar bheja gaya sanket hota hai, par ye bhi anumaan hi hai. ` : "") +
        (palindrome ? "Sequence ulta bhi waisa hi hai (palindrome) — ye bhi ek sanket ho sakta hai. " : "") +
        "Pakka matlab ke liye aur data aur jaanch chahiye — main jhootha decode kabhi nahi dungi.";
  const hypothesisEn =
    tokens.length === 0
      ? "No sequence found — send some symbols or numbers and I will count the pattern."
      : `Hypothesis only, never a certain meaning: ${tokens.length} symbols, ${Object.keys(repetitions).length} distinct, ` +
        (repeated.length
          ? `repeated symbols (${repeated.map(([t, c]) => `${t}×${c}`).join(", ")}) may hint at a common word or counting. `
          : "no repetition, so a common-word guess is weak. ") +
        (primes.length ? `Prime numbers found (${primes.join(", ")}) — primes are often a deliberate signal, but that too is only a hypothesis. ` : "") +
        (palindrome ? "The sequence reads the same backwards (palindrome) — another possible signal. " : "") +
        "Certain meaning needs more data and testing — I will never give a fake decode.";
  return { tokens, repetitions, longestRun, primes, ratios, palindrome, hypothesisHi, hypothesisEn };
}

export function patternAnalysisReply(input: string, locale: "hi" | "en"): string {
  const a = analyzeSymbolPattern(input);
  const hi = locale === "hi";
  const lines = [
    hi ? "Universal Pattern Engine — ginati pakki, matlab anumaan:" : "Universal Pattern Engine — counts are exact, meaning is hypothesis:",
    `${hi ? "Sanket" : "Symbols"}: ${a.tokens.length} | ${hi ? "Alag-alag" : "Distinct"}: ${Object.keys(a.repetitions).length} | ${hi ? "Sabse lamba dohraav" : "Longest run"}: ${a.longestRun}`,
  ];
  if (a.primes.length) lines.push(`Prime: ${a.primes.join(", ")}`);
  if (a.ratios.length) lines.push(`Ratio: ${a.ratios.slice(0, 12).join(", ")}`);
  lines.push(hi ? a.hypothesisHi : a.hypothesisEn);
  return lines.join("\n");
}

/* Bioacoustics — honest limits, research context named as research. */
const BIOACOUSTICS_RE =
  /\b(kutta|dog|bill[ia]|cat|panchhi|pakshi|bird|whale|dolphin|jaanvar|janvar|animal).*(bhasha|language|awaaz|awaz|sound|emotion|bhaav|bhav|samajh|translate|matlab)\b|\b(bioacoustics|earth species|project ceti)\b/i;

export function isBioacousticsQuestion(text: string): boolean {
  return BIOACOUSTICS_RE.test(text ?? "");
}

export function bioacousticsReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Imaandari se, aaj ki seema saaf hai: main camera/mic se jaanvar ki awaaz aur body-language dekh-sun kar sirf buniyadi bhaav ka anumaan laga sakti hoon — Khushi / Darr / Stress / Bhookh / Khel mood / Alertness — kaan, aankhein, poonch aur posture dekh kar, confidence score (0-100%) aur clue basis ke saath, 100% daava kabhi nahi. Photo dhundhli ho to main saaf kahungi: pakka nahi keh sakti, ek saaf photo ya 5 second ki video bhejein. Jaanvar bimaar ya dard me lage to dawa kabhi nahi, seedha Vet ki salah. Poori jaanvar-bhasha ka anuvaad aaj duniya me kisi ke paas nahi hai. Earth Species Project aur Project CETI jaise research groups whale/dolphin aur doosre jaanvaron ki awaaz ke pattern par kaam kar rahe hain — ye research hai, taiyaar product nahi. Photo ya video bhejo to main jo dikhega usi par anumaan dungi, uncertainty saaf bata kar."
    : "Honestly, today's limit is clear: through camera/mic I can only guess basic emotion from an animal's sound and body language — Khushi / Darr / Stress / Bhookh / Khel mood / Alertness (joy/fear/stress/hunger/play mood/alertness) from ears, eyes, tail and posture, with a 0-100% confidence score and the clue basis, never a 100% claim. If the photo is blurry I will say plainly: pakka nahi keh sakti, ek saaf photo ya 5 second ki video bhejein (send a clear photo or a 5-second video). If the animal looks ill or in pain: no medicine, straight to vet advice. Full animal-language translation does not exist anywhere in the world today. Research groups like the Earth Species Project and Project CETI are studying whale/dolphin and other animal sound patterns — that is research, not a finished product. Send a photo or video and I will guess only from what is visible, with the uncertainty stated plainly.";
}

/**
 * Language Export module (concept, buildable now): the whole
 * dictionary — seed + learned, grammar, credit — as portable
 * JSON the user can keep/share. Import is a future step; export
 * never hides meaning (every word carries its meaning).
 */
export function exportConlangDictionary(): string {
  return JSON.stringify(
    {
      language: CONLANG_NAME,
      credit: `Created by ${CREATOR_NAME} | Assisted by Zaara AI`,
      exportedAt: new Date().toISOString(),
      grammar: CONLANG_GRAMMAR,
      seedWords: CONLANG_SEED,
      learnedWords: loadLearnedWords(),
      note: "Fun invented language. Every word carries its meaning — Translate-for-Human always. Never for safety/medical/outreach content.",
    },
    null,
    2,
  );
}

