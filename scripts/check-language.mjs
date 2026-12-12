#!/usr/bin/env node
/**
 * check-language.mjs — Global Language + Zaara-bhasha (Zaar-Vex)
 * fun conlang + Universal Translator blueprint (SANNI approved
 * 2026-12-12). Transpiles lib/conlang.ts (+ credit, learned-skills
 * chain), lib/orchestrator.ts (language detection, stubbed tools)
 * and lib/visual-knowledge.ts, and verifies: seed dictionary +
 * grammar fixed, encode/decode round-trip, deterministic coining,
 * learned words saved with creator credit + reused + true
 * deletion, commands (on/off/encode/decode/dictionary/pattern/
 * export), meaning always below conlang, ancient/bioacoustics
 * honesty (no fake decode, no full animal translation), pattern
 * engine maths (repetition/primes/ratios/palindrome, hypothesis
 * label), animal-emotion vision classification + confidence/
 * uncertainty instruction, global detection (Spanish/French/
 * German/Arabic/Japanese/Bhojpuri/Hinglish), and persona/kids/
 * Live/chat/route/deletion wiring. No network, no key.
 * Run: node scripts/check-language.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-language-check-"));
for (const name of [
  "credit",
  "ancient-wisdom",
  "medical",
  "domain-router",
  "exoplanet",
  "learned-skills",
  "conlang",
  "visual-knowledge",
  "orchestrator",
]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(
    join(dir, `${name}.cjs`),
    outputText
      .replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")')
      .replace(/require\("@\/lib\/([a-z-]+)"\)/g, 'require("./$1.cjs")'),
  );
}
/* Stubs for orchestrator's tool imports — detection only is tested. */
for (const stub of ["tools", "search", "browse", "skills", "gmail"]) {
  writeFileSync(
    join(dir, `${stub}.cjs`),
    "module.exports = new Proxy({}, { get: () => () => ({}) });\n",
  );
}

/* localStorage shim so dictionary storage + true deletion run. */
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const require = createRequire(import.meta.url);
const C = require(join(dir, "conlang.cjs"));
const O = require(join(dir, "orchestrator.cjs"));
const V = require(join(dir, "visual-knowledge.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");

let pass = 0;
let fail = 0;
function check(label, ok) {
  if (ok) pass++;
  else {
    fail++;
    console.log(`FAIL: ${label}`);
  }
}

/* Seed + grammar fixed */
check("seed >= 40 words", Object.keys(C.CONLANG_SEED).length >= 40);
check("zorai=hello", C.CONLANG_SEED.hello === "zorai");
check("mira=friend", C.CONLANG_SEED.friend === "mira");
check("velu=love", C.CONLANG_SEED.love === "velu");
check("grammar question ke", C.CONLANG_GRAMMAR.questionParticle === "ke");
check("grammar negation na-", C.CONLANG_GRAMMAR.negationPrefix === "na-");
check("alias Zaar-Vex", C.CONLANG_ALIAS === "Zaar-Vex");

/* Encode / decode */
const enc1 = C.encodeToConlang("hello friend", { save: false });
check("encode hello friend", enc1.encoded === "zorai mira");
check("encode hindi alias", C.encodeToConlang("namaste dost", { save: false }).encoded === "zorai mira");
check("encode mi ti velu", C.encodeToConlang("main tum pyaar", { save: false }).encoded === "mi ti velu");
check("decode zorai mira", C.decodeFromConlang("zorai mira") === "hello friend");
check("decode grammar past", C.decodeFromConlang("vasha-tha").includes("(past)"));
check("decode negation", C.decodeFromConlang("na-vasha").includes("not speak"));
check("numbers pass through", C.encodeToConlang("hello 112", { save: false }).encoded === "zorai 112");

/* Deterministic coining + save + reuse + credit */
check("coin deterministic", C.coinWord("rocket") === C.coinWord("rocket"));
const enc2 = C.encodeToConlang("rocket");
check("coined one word", enc2.coined.length === 1 && enc2.coined[0].meaning === "rocket");
check("coined author credit", enc2.coined[0].author === "Sanni Thakur");
check("learned saved", C.loadLearnedWords().some((w) => w.meaning === "rocket"));
check("reuse same word", C.encodeToConlang("rocket", { save: false }).encoded === enc2.encoded);
check("decode learned", C.decodeFromConlang(enc2.encoded) === "rocket");
check("skill vault record", (store.get("zaara.learned-skills.v1") ?? "").includes("Zaara-bhasha"));

/* Meaning always below */
const wm = C.conlangWithMeaning("zorai mira", "namaste dost", "hi");
check("meaning below hi", wm.startsWith("zorai mira\nMatlab:"));
check("meaning below en", C.conlangWithMeaning("zorai", "hello", "en").includes("Meaning: hello"));

/* Commands */
check("cmd on", C.detectConlangCommand("apni bhasha me bolo")?.kind === "on");
check("cmd alien on", C.detectConlangCommand("alien language mode")?.kind === "on");
check("cmd off", C.detectConlangCommand("normal bhasha me bolo")?.kind === "off");
check("cmd encode", C.detectConlangCommand("isey apni bhasha me likho: hello friend")?.kind === "encode");
check("cmd decode conlang", C.detectConlangCommand("iska matlab batao: zorai mira")?.kind === "decode");
check("cmd decode ordinary stays chat", C.detectConlangCommand("iska matlab batao: photosynthesis") === null);
check("cmd dictionary", C.detectConlangCommand("apni bhasha ke shabd dikhao")?.kind === "dictionary");
check("cmd pattern", C.detectConlangCommand("pattern check karo: 2 3 5 7")?.kind === "pattern");
check("cmd export", C.detectConlangCommand("bhasha export karo")?.kind === "export");
check("ordinary talk no cmd", C.detectConlangCommand("aaj mausam kaisa hai") === null);
const onReply = C.conlangCommandReply({ kind: "on" }, "hi");
check("on reply meaning + Zaar-Vex", onReply.includes("Matlab:") && onReply.includes("Zaar-Vex"));
check("mode flag on", C.isConlangModeOn() === true);
C.conlangCommandReply({ kind: "off" }, "hi");
check("mode flag off + key gone", C.isConlangModeOn() === false && !store.has(C.CONLANG_MODE_KEY));
const dictReply = C.conlangCommandReply({ kind: "dictionary" }, "hi");
check("dictionary credit", dictReply.includes("Sanni Thakur") && dictReply.includes("zorai"));
const exportReply = C.conlangCommandReply({ kind: "export" }, "en");
check("export json + credit", exportReply.includes('"language": "Zaara-bhasha"') && exportReply.includes("Sanni Thakur"));

/* Ancient / bioacoustics honesty */
check("ancient indus detect", C.isAncientLanguageQuestion("Indus Valley lipi ka matlab kya hai"));
const ancient = C.ancientLanguageReply("hi");
check("ancient honest undeciphered", ancient.includes("padhi nahi ja saki") && ancient.includes("jhootha decode kabhi nahi"));
check("bioacoustics detect", C.isBioacousticsQuestion("kutta ki bhasha samajh sakti ho"));
const bio = C.bioacousticsReply("hi");
check("bio basic emotion only", bio.includes("Khushi / Darr / Stress / Bhookh / Khel mood / Alertness"));
check("bio confidence+clue", bio.includes("confidence score (0-100%)") && bio.includes("clue basis"));
check("bio blurry ask", bio.includes("5 second ki video bhejein"));
check("bio vet no medicine", bio.includes("seedha Vet ki salah"));
check("bio no full translation claim", bio.includes("kisi ke paas nahi hai"));
check("bio research named", bio.includes("Earth Species Project") && bio.includes("Project CETI"));

/* Pattern engine maths */
const pat = C.analyzeSymbolPattern("2 3 5 7 11");
check("pattern primes", pat.primes.join(",") === "2,3,5,7,11");
const pat2 = C.analyzeSymbolPattern("a b a b a");
check("pattern repetition", pat2.repetitions.a === 3 && pat2.repetitions.b === 2);
check("pattern palindrome", C.analyzeSymbolPattern("x y x").palindrome === true);
check("pattern ratios", C.analyzeSymbolPattern("2 4 8").ratios.join(",") === "2,2");
check("pattern hypothesis label", pat.hypothesisHi.includes("anumaan") && pat.hypothesisEn.includes("Hypothesis only"));

/* Animal emotion vision MVP */
const animal = V.classifyVisualContent("a dog sitting with ears back, tail low", "mera kutta kaisa feel kar raha hai");
check("animal kind", animal.kind === "animal-emotion" && animal.expert === true);
const animalInstr = V.visualExpertInstruction(animal);
check("animal confidence score", animalInstr.includes("confidence score") && animalInstr.includes("85%"));
check("animal uncertainty + critic", animalInstr.includes("uncertainty") && animalInstr.includes("Critic reality check"));
check("animal no full translation", animalInstr.includes("never claim full animal-language translation"));
check("animal audio honest limit", animalInstr.includes("Audio-only analysis is not available"));
check("animal body language cues", animalInstr.includes("kaan (ears)") && animalInstr.includes("poonch (tail)"));
check("animal never 100", animalInstr.includes("NEVER a 100% claim"));
check("animal blurry exact ask", animalInstr.includes("Pakka nahi keh sakti, ek saaf photo ya 5 second ki video bhejein"));
check("animal vet salah", animalInstr.includes("seedha Vet"));
check("animal bhojpuri output", animalInstr.includes("Bhojpuri"));
check("selfie still personal", V.classifyVisualContent("person smiling selfie", "meri photo").kind === "personal");

/* Global language detection */
check("detect spanish", O.detectChatLanguage("hola gracias por favor como estas").code === "es");
check("detect french accented", O.detectChatLanguage("bonjour merci comment vous êtes très bien").code === "fr");
check("detect german", O.detectChatLanguage("hallo danke bitte wie geht es dir ich bin gut").code === "de");
check("detect arabic script", O.detectChatLanguage("مرحبا كيف حالك اليوم").code === "ar");
check("detect japanese script", O.detectChatLanguage("こんにちは元気ですか").code === "ja");
check("detect hinglish", O.detectChatLanguage("tum kaise ho mujhe batao").code === "hi-roman");
check("detect bhojpuri", O.detectChatLanguage("raua kaise bani tohar ghar kaha ba").code === "bho-roman");
check("instruction exact language", O.languageInstruction(O.detectChatLanguage("hola gracias por favor")).includes("exact language"));
check("instruction low-confidence mirror", O.languageInstruction({ code: "en", name: "English", script: "latin", confidence: "low" }).includes("mirror"));

/* Guidance content */
check("guidance global en", C.LANGUAGE_GUIDANCE_EN.includes("Spanish, French, Arabic, Japanese, Chinese, German"));
check("guidance bhojpuri en", C.LANGUAGE_GUIDANCE_EN.includes("Bhojpuri"));
check("guidance meaning always", C.LANGUAGE_GUIDANCE_EN.includes("Translate-for-Human"));
check("guidance safety plain", C.LANGUAGE_GUIDANCE_EN.includes("NEVER use") && C.LANGUAGE_GUIDANCE_EN.includes("112 first"));
check("guidance blueprint", C.LANGUAGE_GUIDANCE_EN.includes("Universal Translator blueprint"));
check("kids guidance meaning", C.LANGUAGE_KIDS_EN.includes("ALWAYS write the meaning below"));
check("live line meaning", C.LANGUAGE_LIVE_LINE.includes("immediately speak its meaning"));
check("fast learning en", C.FAST_LEARNING_EN.includes("abhi pakka nahi pata") && C.FAST_LEARNING_EN.includes("Skill Vault") && C.FAST_LEARNING_EN.includes("never hallucinate"));
check("fast learning hi in guidance", C.LANGUAGE_GUIDANCE_HI.includes("Jaldi seekhna") && C.LANGUAGE_GUIDANCE_HI.includes("Sanni Thakur"));
check("fast learning live", C.LANGUAGE_LIVE_LINE.includes("abhi pakka nahi pata"));
check("mode instruction seed+meaning", C.conlangModeInstruction([]).includes("zorai=hello") && C.conlangModeInstruction([]).includes("meaning below"));

/* True deletion */
check("scrub learned", C.scrubConlangWords("rocket") === 1 && C.loadLearnedWords().length === 0);
check("dict key gone when empty", !store.has(C.CONLANG_DICT_KEY));
C.encodeToConlang("satellite");
C.clearConlang();
check("clear all conlang", C.loadLearnedWords().length === 0 && !store.has(C.CONLANG_DICT_KEY));

/* Wiring in source */
const persona = read("lib/persona.ts");
check("persona guidance wired", persona.includes("LANGUAGE_GUIDANCE_EN") && persona.includes("LANGUAGE_GUIDANCE_HI"));
check("persona global rule", persona.includes("any world language (Spanish"));
const audience = read("lib/audience.ts");
check("kids guidance wired", audience.includes("LANGUAGE_KIDS_EN") && audience.includes("LANGUAGE_KIDS_HI"));
const live = read("lib/gemini-live-core.ts");
check("live line wired", live.includes("LANGUAGE_LIVE_LINE"));
const chatbox = read("components/ChatBox.tsx");
check("chatbox command wired", chatbox.includes("detectConlangCommand") && chatbox.includes("bioacousticsReply"));
const route = read("app/api/chat/route.ts");
check("route conlang block", route.includes("conlangModeInstruction") && route.includes("conlangBlocked"));
check("route safety bypass", route.includes("detectEmergency(lastUser.content).emergency") && route.includes("isPrescriptionRequest(lastUser.content)"));
const deletion = read("lib/deletion.ts");
check("deletion wired", deletion.includes("clearConlang") && deletion.includes("CONLANG_DICT_KEY"));
const chat = read("lib/chat.ts");
check("chat payload dictionary", chat.includes("conlangDictionary") && chat.includes("isConlangModeOn"));

console.log(`language checks: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
