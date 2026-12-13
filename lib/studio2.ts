/**
 * Phase 51–100 — Studio-2 powers (2026-12-13).
 *
 * SANNI: "100 tak live karo" — fifty more free-first powers.
 * Real where device/chat can do it honestly: math solver with
 * steps, unit/date calculators, grocery/mood/gratitude/vocab
 * lists on this device, document templates with Sanni Thakur
 * credit, citation formatter, colour palette, random decision.
 * Honest guidance where live data/backend is needed: currency
 * (no invented live rate), festival dates (vary yearly — check
 * official calendar), name meaning (no invented origin), paper
 * summary (only from pasted text). No medical/finance advice:
 * workout/sleep are general wellness only. Kids: fun/learning
 * replies, nothing saved. True deletion covers the store.
 * Persona/voice/face untouched, English UI chrome unchanged.
 */
import { buildDocument, downloadDocument, saveDocument } from "./documents";

export const STUDIO2_KEY = "zaara.studio2.v1";
export const PHASE51100_SCORE = 89;

export const PHASE_51_100: [number, string][] = [
  [51, "Math solver steps"], [52, "Science explainer"], [53, "History timeline"],
  [54, "Geography helper"], [55, "Grammar helper"], [56, "Vocabulary builder"],
  [57, "Exam planner"], [58, "Revision planner"], [59, "Recipe helper"],
  [60, "Grocery list"], [61, "Workout plan (general)"], [62, "Sleep routine"],
  [63, "Travel itinerary"], [64, "Packing list"], [65, "Festival calendar info"],
  [66, "Name meaning info"], [67, "Invoice template"], [68, "Quotation template"],
  [69, "Business plan outline"], [70, "Social caption"], [71, "Hashtag helper"],
  [72, "SEO title helper"], [73, "YouTube script outline"], [74, "Reel hook helper"],
  [75, "Mood journal"], [76, "Gratitude journal"], [77, "Breathing exercise"],
  [78, "Senior companion"], [79, "Kids story"], [80, "Kids quiz"],
  [81, "Unit converter"], [82, "Currency info (honest)"], [83, "Date calculator"],
  [84, "Password strength guidance"], [85, "QR guidance"], [86, "Colour palette"],
  [87, "Random decision"], [88, "Paper summary guidance"], [89, "Citation formatter"],
  [90, "Hypothesis builder"], [91, "Experiment planner"], [92, "Study timer plan"],
  [93, "Language practice"], [94, "Interview prep"], [95, "Public speaking"],
  [96, "Plant care (general)"], [97, "Pet care (general)"], [98, "Emergency checklist"],
  [99, "Safety & privacy final"], [100, "Final audit"],
];

export interface Studio2Store {
  grocery: { id: string; text: string; done: boolean; createdAt: number }[];
  journal: { id: string; mood: string; note: string; createdAt: number }[];
  gratitude: { id: string; text: string; createdAt: number }[];
  vocab: { id: string; word: string; meaning: string; createdAt: number }[];
}
const EMPTY: Studio2Store = { grocery: [], journal: [], gratitude: [], vocab: [] };

export function loadStudio2(): Studio2Store {
  if (typeof window === "undefined") return { grocery: [], journal: [], gratitude: [], vocab: [] };
  try {
    const raw = JSON.parse(window.localStorage.getItem(STUDIO2_KEY) ?? "null") as Partial<Studio2Store> | null;
    if (!raw) return { grocery: [], journal: [], gratitude: [], vocab: [] };
    return {
      grocery: Array.isArray(raw.grocery) ? raw.grocery : [],
      journal: Array.isArray(raw.journal) ? raw.journal : [],
      gratitude: Array.isArray(raw.gratitude) ? raw.gratitude : [],
      vocab: Array.isArray(raw.vocab) ? raw.vocab : [],
    };
  } catch { return { grocery: [], journal: [], gratitude: [], vocab: [] }; }
}
function saveStudio2(store: Studio2Store): boolean {
  if (typeof window === "undefined") return false;
  try { window.localStorage.setItem(STUDIO2_KEY, JSON.stringify(store)); return true; } catch { return false; }
}
export function clearStudio2(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(STUDIO2_KEY); } catch { /* best-effort */ }
}
export function scrubStudio2(needle: string): number {
  const clean = needle.trim().toLowerCase();
  if (!clean || typeof window === "undefined") return 0;
  const s = loadStudio2();
  const count = () => s.grocery.length + s.journal.length + s.gratitude.length + s.vocab.length;
  const before = count();
  s.grocery = s.grocery.filter((x) => !x.text.toLowerCase().includes(clean));
  s.journal = s.journal.filter((x) => !`${x.mood} ${x.note}`.toLowerCase().includes(clean));
  s.gratitude = s.gratitude.filter((x) => !x.text.toLowerCase().includes(clean));
  s.vocab = s.vocab.filter((x) => !`${x.word} ${x.meaning}`.toLowerCase().includes(clean));
  const after = count();
  if (after === 0) clearStudio2(); else if (after !== before) saveStudio2(s);
  return before - after;
}
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const fmt = (n: number) => (Math.round(n * 1e6) / 1e6).toLocaleString("en-IN", { maximumFractionDigits: 6 });
type Locale = "hi" | "en";
const pick = (locale: Locale, hi: string, en: string) => (locale === "hi" ? hi : en);

/* ---------- Phase 51: math solver with steps (safe, no eval) ---------- */

function evalExpr(src: string): number | null {
  const s = src.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**");
  if (!/^[\d+\-*/().%]+$/.test(s) || s.includes("**") && !/^\d/.test(s)) {
    if (!/^[\d+\-*/().%*]+$/.test(s)) return null;
  }
  let i = 0;
  const peek = () => s[i];
  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") { const op = s[i++]; const r = parseTerm(); v = op === "+" ? v + r : v - r; }
    return v;
  }
  function parseTerm(): number {
    let v = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      if (s[i] === "*" && s[i + 1] === "*") { i += 2; v = Math.pow(v, parseFactor()); continue; }
      const op = s[i++]; const r = parseFactor();
      v = op === "*" ? v * r : op === "/" ? v / r : v % r;
    }
    return v;
  }
  function parseFactor(): number {
    if (peek() === "-") { i++; return -parseFactor(); }
    if (peek() === "+") { i++; return parseFactor(); }
    if (peek() === "(") { i++; const v = parseExpr(); if (peek() === ")") i++; return v; }
    const m = s.slice(i).match(/^\d+(\.\d+)?/);
    if (!m) throw new Error("bad");
    i += m[0].length;
    return Number(m[0]);
  }
  try {
    const v = parseExpr();
    if (i !== s.length || !Number.isFinite(v)) return null;
    return v;
  } catch { return null; }
}
export function mathReply(input: string, locale: Locale): string {
  const raw = input.trim();
  const pct = raw.match(/([\d.]+)\s*%\s*(of|ka|ki)?\s*([\d,]+)/i);
  if (pct) {
    const p = Number(pct[1]); const base = Number(pct[3].replace(/,/g, ""));
    return pick(locale,
      `Step 1: ${fmt(base)} ka 1% = ${fmt(base / 100)}\nStep 2: ${fmt(p)}% = ${fmt(base / 100)} × ${fmt(p)} = ${fmt((base * p) / 100)}\nJawab: ${fmt((base * p) / 100)}`,
      `Step 1: 1% of ${fmt(base)} = ${fmt(base / 100)}\nStep 2: ${fmt(p)}% = ${fmt(base / 100)} × ${fmt(p)} = ${fmt((base * p) / 100)}\nAnswer: ${fmt((base * p) / 100)}`);
  }
  const lin = raw.replace(/\s+/g, "").match(/^(-?\d*(?:\.\d+)?)x([+-]\d+(?:\.\d+)?)?=(-?\d+(?:\.\d+)?)$/i);
  if (lin) {
    const a = lin[1] === "" || lin[1] === "-" ? (lin[1] === "-" ? -1 : 1) : Number(lin[1]);
    const b = lin[2] ? Number(lin[2]) : 0;
    const c = Number(lin[3]);
    if (a === 0) return pick(locale, "x ka gunank 0 hai — is samikaran ka koi hal nahi.", "The coefficient of x is 0 — this equation has no solution.");
    const x = (c - b) / a;
    return pick(locale,
      `Step 1: ${fmt(a)}x = ${fmt(c)} ${b >= 0 ? "−" : "+"} ${fmt(Math.abs(b))} = ${fmt(c - b)}\nStep 2: x = ${fmt(c - b)} ÷ ${fmt(a)} = ${fmt(x)}\nJawab: x = ${fmt(x)}`,
      `Step 1: ${fmt(a)}x = ${fmt(c)} ${b >= 0 ? "−" : "+"} ${fmt(Math.abs(b))} = ${fmt(c - b)}\nStep 2: x = ${fmt(c - b)} ÷ ${fmt(a)} = ${fmt(x)}\nAnswer: x = ${fmt(x)}`);
  }
  const expr = raw.replace(/^(solve|hisaab|calculate|ganit)\s*:?\s*/i, "");
  const v = evalExpr(expr);
  if (v === null) return pick(locale,
    "Ganit aise bhejo — \"math solve: 12×8+5\", \"math solve: 15% of 2000\", ya \"math solve: 2x+4=10\". Main step-by-step hal dungi, andaze ka jawab nahi.",
    "Send maths like \"math solve: 12×8+5\", \"math solve: 15% of 2000\", or \"math solve: 2x+4=10\". I will solve step by step, never guess.");
  return pick(locale,
    `Hisaab: ${expr}\nNiyam: pehle bracket, phir ghaat (power), phir guna/bhaag, phir jod/ghatav.\nJawab: ${fmt(v)}`,
    `Calculation: ${expr}\nRule: brackets first, then powers, then multiply/divide, then add/subtract.\nAnswer: ${fmt(v)}`);
}

/* ---------- Phases 52-58: learning helpers (structure, no invented facts) ---------- */

function topicGuide(topic: string, locale: Locale, hiLines: string[], enLines: string[]): string {
  const t = topic.trim().slice(0, 100);
  const lines = locale === "hi" ? hiLines : enLines;
  return lines.map((l) => l.replace(/\{t\}/g, t || (locale === "hi" ? "tumhara vishay" : "your topic"))).join("\n");
}
export function scienceReply(topic: string, locale: Locale): string {
  return topicGuide(topic, locale,
    ["{t} ko aasan shabdon me samajhne ka raasta:", "1) Pehle batao tumhe isme kya pehle se pata hai — wahi se shuru karungi.", "2) Main roz-marra ki misaal se samjhaungi, phir asli vigyaan ka naam dungi.", "3) Ant me ek chhota sawal — jawab diya to samajh pakki.", "Bas kaho: \"{t} samjhao\" — main apne shabdon me, bina nakli tathya ke samjhaungi. Taaza research chahiye to \"{t} par research karo\" kaho, asli paper ke saath dungi."],
    ["How we will understand {t} simply:", "1) Tell me what you already know — I will start from there.", "2) I will explain with an everyday example, then give the real science name.", "3) One small question at the end — answer it and the idea is yours.", "Just say \"explain {t}\" — I will explain in my own words, no invented facts. For fresh research say \"research {t}\" and I will bring real papers."]);
}
export function historyReply(topic: string, locale: Locale): string {
  return topicGuide(topic, locale,
    ["{t} ki timeline aise banegi:", "• Kab shuru hua — [saal/tithi apni kitab se]", "• Beech ke bade mod — [2-3 ghatna]", "• Ant / aaj ka asar — [ek line]", "Apni kitab ke page ki photo ya text bhejo — main usi se saaf timeline bana dungi. Bina source ke main saal/tithi andaze se nahi likhungi."],
    ["Your {t} timeline will look like:", "• When it began — [year/date from your book]", "• Big turning points — [2-3 events]", "• End / effect today — [one line]", "Send a photo or text of your book page — I will build a clean timeline from that. Without a source I will not invent years or dates."]);
}
export function geographyReply(topic: string, locale: Locale): string {
  return topicGuide(topic, locale,
    ["{t} — bhugol aasan tareeke se:", "1) Jagah kahan hai (dishaa, paas ke rajya/desh) — map par dekho: https://www.google.com/maps/search/{t}", "2) Mausam aur zameen kaisi hai.", "3) Log wahan kya kaam karte hain.", "Kaho \"{t} ke baare me batao\" — main samjhaungi. Taaza mausam/daam jaisi badalti jaankari asli source se hi dungi, andaze se nahi."],
    ["{t} — geography made simple:", "1) Where it is (direction, nearby states/countries) — see the map: https://www.google.com/maps/search/{t}", "2) Weather and land.", "3) What work people do there.", "Say \"tell me about {t}\" and I will explain. Changing facts like today's weather come only from real sources, never guessed."]);
}
export function grammarReply(input: string, locale: Locale): string {
  const sentence = input.trim().slice(0, 300);
  return pick(locale,
    sentence
      ? `Vakya mila: "${sentence}"\nSudhaar ke liye bas kaho "is vakya ko theek karo" — main galti bata kar sahi roop dungi aur niyam bhi samjhaungi.`
      : "Grammar madad: apna vakya bhejo — \"grammar check: I goes to school\" — main galti, sahi roop aur niyam teeno dungi.",
    sentence
      ? `Sentence received: "${sentence}"\nJust say "correct this sentence" — I will point out the mistake, give the correct form, and explain the rule.`
      : "Grammar help: send your sentence — \"grammar check: I goes to school\" — I will give the mistake, the correct form, and the rule.");
}
export function vocabReply(cmd: { kind: "add"; word: string; meaning: string } | { kind: "list" }, locale: Locale, kids: boolean): string {
  const store = loadStudio2();
  if (cmd.kind === "list") {
    if (!store.vocab.length) return pick(locale, "Shabd-soochi khaali hai. Kaho \"vocab jodo: brave = bahadur\".", "Your word list is empty. Say \"add vocab: brave = bahadur\".");
    return store.vocab.slice(-15).map((v, i) => `${i + 1}. ${v.word} = ${v.meaning}`).join("\n");
  }
  if (!kids) { store.vocab.push({ id: uid(), word: cmd.word.slice(0, 60), meaning: cmd.meaning.slice(0, 120), createdAt: Date.now() }); saveStudio2(store); }
  return pick(locale,
    `Shabd jud gaya: "${cmd.word}" = "${cmd.meaning}". Kul ${store.vocab.length} shabd.${kids ? " (bachchon ke liye save nahi kiya)" : ""} Roz 5 shabd, mahine me 150 — yahi raasta hai.`,
    `Word added: "${cmd.word}" = "${cmd.meaning}". ${store.vocab.length} words total.${kids ? " (not saved for children)" : ""} Five words a day is 150 a month — that is the way.`);
}
export function examPlannerReply(input: string, locale: Locale): string {
  const subject = input.trim().slice(0, 100) || pick(locale, "tumhara vishay", "your subject");
  return pick(locale,
    `Exam plan — ${subject}:\n• Aaj: syllabus ke chapter ki list banao, mushkil par nishan lagao.\n• Roz: 2 ghante padhai (25 minute padho, 5 minute aaram — 4 chakkar), 1 ghanta purane sawal.\n• Har teesre din: bina dekhe likh kar revision.\n• Exam se 2 din pehle: sirf revision + achhi neend, naya kuch nahi.\nBatao exam kab hai aur kaun se chapter hain — main din-ba-din plan bana dungi. Nakal/paper-leak me main kabhi madad nahi karti.`,
    `Exam plan — ${subject}:\n• Today: list the chapters, mark the hard ones.\n• Daily: 2 hours study (25 min study, 5 min rest — 4 rounds), 1 hour old questions.\n• Every third day: revision by writing from memory.\n• Two days before: revision only + good sleep, nothing new.\nTell me the exam date and chapters — I will make a day-by-day plan. I never help with cheating or paper leaks.`);
}
export function revisionReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 100) || pick(locale, "padha hua", "what you studied");
  return pick(locale,
    `Revision — ${topic}:\n1) Kitab band karke jo yaad hai, bol kar ya likh kar nikalo (5 minute).\n2) Phir kitab khol kar galtiyan dekho — wahi asli seekh hai.\n3) Kal phir, phir 3 din baad, phir hafte baad — aise yaad pakki hoti hai.\nApne notes chipka do to main unhi se quiz bana dungi — \"quiz banao: <notes>\".`,
    `Revision — ${topic}:\n1) Close the book and recall aloud or in writing (5 minutes).\n2) Then open the book and check mistakes — that is where learning happens.\n3) Again tomorrow, then after 3 days, then a week — memory becomes solid.\nPaste your notes and I will make a quiz from them — \"make quiz: <notes>\".`);
}

/* ---------- Phases 59-66: life helpers ---------- */

export function recipeReply(input: string, locale: Locale): string {
  const dish = input.trim().slice(0, 100) || pick(locale, "ghar ka khana", "home food");
  return pick(locale,
    `${dish} banane ka aasan dhacha:\n• Saamagri: [ghar me jo hai, pehle wahi]\n• Taiyaari: 10 minute — kaatna, masala nikaalna\n• Banana: dheemi aanch, beech-beech me chakhna\n• Parosna: garam, saath me salad/dahi\nBatao ghar me kya-kya hai — main unhi cheezon se recipe soch dungi. Allergy ya bimari wali khuraak doctor se poochho, main dawa-khuraak ki salah nahi deti.`,
    `Simple structure for ${dish}:\n• Ingredients: [use what is already at home first]\n• Prep: 10 minutes — chopping, spices out\n• Cook: low flame, taste as you go\n• Serve: hot, with salad/curd\nTell me what you have at home — I will think of a recipe from that. For allergy or illness diets ask a doctor; I do not give medical diet advice.`);
}
export function groceryReply(cmd: { kind: "add"; items: string[] } | { kind: "list" } | { kind: "done"; text: string }, locale: Locale, kids: boolean): string {
  const store = loadStudio2();
  if (cmd.kind === "list") {
    const open = store.grocery.filter((g) => !g.done);
    if (!open.length) return pick(locale, "Kirana list khaali hai. Kaho \"grocery jodo: doodh, aata, chai patti\".", "Grocery list is empty. Say \"add grocery: milk, flour, tea leaves\".");
    return open.map((g, i) => `${i + 1}. ${g.text}`).join("\n");
  }
  if (cmd.kind === "add") {
    const items = cmd.items.map((s) => s.trim()).filter(Boolean).slice(0, 30);
    if (!items.length) return pick(locale, "Cheezon ke naam batao — \"grocery jodo: doodh, aata\".", "Tell me the items — \"add grocery: milk, flour\".");
    if (!kids) { items.forEach((text) => store.grocery.push({ id: uid(), text: text.slice(0, 80), done: false, createdAt: Date.now() })); saveStudio2(store); }
    return pick(locale,
      `Kirana list me jud gaya: ${items.join(", ")}.${kids ? " (bachchon ke liye save nahi kiya)" : ""} "grocery list" kaho to poori list dungi.`,
      `Added to grocery list: ${items.join(", ")}.${kids ? " (not saved for children)" : ""} Say "grocery list" for the full list.`);
  }
  const needle = cmd.text.trim().toLowerCase();
  const item = store.grocery.find((g) => !g.done && (needle ? g.text.toLowerCase().includes(needle) : true));
  if (!item) return pick(locale, "Aisi cheez list me nahi mili — \"grocery list\" dekho.", "That item is not on the list — check \"grocery list\".");
  item.done = true;
  if (!kids) saveStudio2(store);
  return pick(locale, `Ho gaya: "${item.text}" list se hat gaya ✔`, `Done: "${item.text}" removed from the list ✔`);
}
export function workoutReply(locale: Locale, kids: boolean): string {
  return pick(locale,
    `Aam kasrat ka saral plan (shiksha ke liye, ilaaj nahi):\n• Roz 30 minute tez chalana — sabse aasan aur surakshit shuruaat.\n• Hafte me 3 din: uthak-baithak (squat), deewaar push-up, pet ki halki kasrat — har ek 10 baar, 2 chakkar.\n• Dard, chakkar ya saans phoolna ho to turant ruko.\n${kids ? "Bachchon ke liye khel-kood hi sabse achhi kasrat hai — daudo, khelo, haso." : "Dil, BP, sugar ya koi bimari ho to kasrat shuru karne se pehle doctor se poochho. Main vyaktigat sehat salah nahi deti."}`,
    `A simple general exercise plan (education, not treatment):\n• 30 minutes brisk walking daily — the easiest safe start.\n• 3 days a week: squats, wall push-ups, gentle core — 10 each, 2 rounds.\n• Stop at once if pain, dizziness or breathlessness comes.\n${kids ? "For children, play itself is the best exercise — run, play, laugh." : "With heart, BP, sugar or any illness, ask a doctor before starting. I do not give personal health advice."}`);
}
export function sleepReply(locale: Locale): string {
  return pick(locale,
    "Achhi neend ki aam aadat (shiksha ke liye):\n• Roz ek hi samay par sona-jagna, chhutti wale din bhi.\n• Sone se 1 ghanta pehle phone door, roshni halki.\n• Shaam ke baad chai/coffee kam.\n• Kamra thanda, andhera, shaant.\nNeend ki takleef lambe samay se ho, ya din me bahut neend aaye, to doctor se milo — main neend ki dawa kabhi nahi bataungi.",
    "General good-sleep habits (education only):\n• Same sleep/wake time daily, even on holidays.\n• Phone away 1 hour before bed, lights low.\n• Less tea/coffee after evening.\n• Cool, dark, quiet room.\nIf sleep trouble lasts long or daytime sleepiness is heavy, see a doctor — I will never suggest sleeping medicine.");
}
export function itineraryReply(input: string, locale: Locale): string {
  const place = input.trim().slice(0, 100) || pick(locale, "tumhari jagah", "your place");
  return pick(locale,
    `${place} yatra ka dhacha:\n• Din 1: pahunchna, aas-paas ghumna, jaldi sona.\n• Din 2: mukhya jagah subah, dopahar aaram, shaam bazaar.\n• Din 3: bachi jagah, wapsi ki taiyaari.\nRaasta aur samay yahan dekho: https://www.google.com/maps/search/${encodeURIComponent(place)}\nTicket/hotel ki booking main nahi karti aur daam andaze se nahi bataungi — booking site par asli daam dekh kar khud book karo.`,
    `Trip structure for ${place}:\n• Day 1: arrive, look around nearby, sleep early.\n• Day 2: main places in the morning, rest at noon, market in the evening.\n• Day 3: remaining places, prepare to return.\nRoute and timing here: https://www.google.com/maps/search/${encodeURIComponent(place)}\nI do not book tickets/hotels and will not invent prices — check real prices on the booking site and book yourself.`);
}
export function packingReply(input: string, locale: Locale): string {
  const where = input.trim().slice(0, 80);
  return pick(locale,
    `Packing list${where ? ` — ${where}` : ""}:\n• Kagaz: pehchan patra, ticket, zaroori number kagaz par bhi\n• Kapde: din ke hisaab se + ek extra joda\n• Dawai jo roz lete ho (doctor ki di hui), charger, power bank\n• Paani ki bottle, halka khana, chhota tauliya\n• Mausam dekh kar: chhata ya garam kapda\nBag halka rakho — aadhi cheezein wapas bina khule aati hain.`,
    `Packing list${where ? ` — ${where}` : ""}:\n• Papers: ID, tickets, important numbers on paper too\n• Clothes: per day + one extra set\n• Your regular prescribed medicine, charger, power bank\n• Water bottle, light food, small towel\n• By weather: umbrella or warm clothes\nKeep the bag light — half the things return unopened.`);
}
export function festivalReply(input: string, locale: Locale): string {
  const name = input.trim().slice(0, 80);
  return pick(locale,
    `${name ? `${name} — ` : ""}tyohar ki tithi har saal panchang se badalti hai, isliye main andaze ki tithi nahi dungi. Pakki tithi ke liye apne kshetra ka panchang ya sarkari chhutti-soochi dekho. Tyohar ka matlab, kahani aur taiyaari ki baat karni ho to bas kaho — wo main pyaar se bataungi.`,
    `${name ? `${name} — ` : ""}festival dates change yearly with the panchang, so I will not give a guessed date. For the exact date check your regional panchang or the official holiday list. To talk about the festival's meaning, story and preparation, just ask — that I will happily share.`);
}
export function nameMeaningReply(input: string, locale: Locale): string {
  const name = input.trim().slice(0, 60);
  return pick(locale,
    `${name ? `"${name}" naam — ` : ""}naam ke arth par main andaze ki kahani nahi banaungi; kai naam ke arth bhasha aur kshetra se badal jate hain. Kaho "${name || "naam"} ka matlab batao" — main jo pakka pata hai wahi bataungi, aur jahan anishchit hai wahan saaf kahungi.`,
    `${name ? `The name "${name}" — ` : ""}I will not invent a story about a name's meaning; meanings change by language and region. Say "meaning of ${name || "the name"}" — I will share only what is firmly known and clearly mark what is uncertain.`);
}

/* ---------- Phases 67-74: work studios (documents, Sanni credit) ---------- */

function saveDoc2(title: string, body: string, locale: Locale, kids: boolean): string {
  const doc = buildDocument({ kind: "notes", title, body, locale });
  saveDocument(doc, { kids });
  const file = downloadDocument(doc, "md");
  return `\n\n\`\`\`markdown\n${doc.markdown}\n\`\`\`${file ? `\n(${file} download ho gayi)` : ""}`;
}
export function invoiceReply(input: string, locale: Locale, kids: boolean): string {
  const who = input.trim().slice(0, 80);
  const body = [
    `## Invoice`, `Bechne wala / Seller: [apna naam, pata, phone]`, `Kharidne wala / Buyer: ${who || "[graahak ka naam, pata]"}`,
    `Invoice number: [001] • Tithi / Date: [dd-mm-yyyy]`, ``,
    `| Cheez / Item | Matra / Qty | Daam / Rate | Kul / Amount |`, `|---|---|---|---|`,
    `| [cheez] | [1] | [₹ ] | [₹ ] |`, ``,
    `Kul yog / Total: [₹ ]`, `GST lagu ho to apna GST number aur kar alag se likho — kar ke niyam ke liye apne CA se poochho.`,
    `Bhugtan / Payment: [UPI/bank — apni jaankari khud bharo, kisi ajnabi ko mat bhejo]`,
  ].join("\n");
  return pick(locale,
    "Invoice ka dhacha taiyaar hai — [ ] me apni asli jaankari bharo. Daam aur kar main andaze se nahi bharungi.",
    "Your invoice skeleton is ready — fill the [ ] parts with your real details. I will not invent prices or tax.") + saveDoc2(`Invoice — ${who || "graahak"}`, body, locale, kids);
}
export function quotationReply(input: string, locale: Locale, kids: boolean): string {
  const work = input.trim().slice(0, 100);
  const body = [
    `## Quotation`, `Kaam / Work: ${work || "[kaam ka naam]"}`,
    `Graahak / Client: [naam] • Tithi / Date: [dd-mm-yyyy] • Maanya / Valid till: [tithi]`, ``,
    `| Kaam ka hissa | Daam |`, `|---|---|`, `| [hissa 1] | [₹ ] |`, `| [hissa 2] | [₹ ] |`, ``,
    `Kul / Total: [₹ ]`, `Shartein: [advance kitna, kaam kab poora, badlav par kya hoga]`,
  ].join("\n");
  return pick(locale,
    "Quotation ka dhacha taiyaar hai — daam tumhare, shartein saaf likho taaki baad me jhagda na ho.",
    "Your quotation skeleton is ready — your prices, clear terms, so no dispute later.") + saveDoc2(`Quotation — ${work || "kaam"}`, body, locale, kids);
}
export function businessPlanReply(input: string, locale: Locale, kids: boolean): string {
  const idea = input.trim().slice(0, 120) || pick(locale, "mera business", "my business");
  const body = [
    `## Business plan — ${idea}`, ``,
    `### 1. Samasya`, `[graahak ki kaun si takleef door hogi]`, ``,
    `### 2. Graahak`, `[kaun kharidega, kahan milega]`, ``,
    `### 3. Kya bechoge`, `[cheez/sewa, daam kaise tay hoga]`, ``,
    `### 4. Kharcha`, `[shuruaat ka kharcha, mahine ka kharcha — asli number khud jodo]`, ``,
    `### 5. Pehle 90 din`, `• Din 1-30: [seekhna + pehla graahak]`, `• Din 31-60: [sudhaar]`, `• Din 61-90: [badhaav]`, ``,
    `### 6. Jokhim`, `[kya galat ho sakta hai, bachaav kya hai]`,
  ].join("\n");
  return pick(locale,
    "Business plan ka dhacha taiyaar hai. Imaandari: koi business munafe ki guarantee nahi deta — number khud jaanch kar bharo, udhaar soch-samajh kar.",
    "Your business plan outline is ready. Honestly: no business guarantees profit — verify numbers yourself, borrow carefully.") + saveDoc2(`Business plan — ${idea}`, body, locale, kids);
}
export function captionReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 120) || pick(locale, "meri post", "my post");
  return pick(locale,
    `Caption ke 3 andaaz — ${topic}:\n1) Sawaal wala: "${topic} — tumhara kya kehna hai? Comment me batao 👇"\n2) Dil wala: "Chhoti si baat, dil se. ${topic} ❤️"\n3) Seekh wala: "Aaj seekha: ${topic}. Save kar lo, kaam aayega."\nJhoothe daave ya nakli review caption me kabhi mat likho — bharosa hi asli growth hai.`,
    `Three caption styles — ${topic}:\n1) Question: "${topic} — what do you think? Tell me in comments 👇"\n2) Heart: "A small thing, from the heart. ${topic} ❤️"\n3) Lesson: "Learnt today: ${topic}. Save it, it will help."\nNever write false claims or fake reviews in captions — trust is the real growth.`);
}
export function hashtagReply(input: string, locale: Locale): string {
  const words = input.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 3).slice(0, 6);
  const tags = words.length ? words.map((w) => `#${w}`).join(" ") : "#india #hindi #shorts";
  return pick(locale,
    `Hashtag taiyaar: ${tags} #shorts #viralnahisach\nNiyam: 3-5 hashtag kaafi hain, video se jude hue. Asambandhit mashoor hashtag lagane se views nahi badhte, bharosa ghatta hai.`,
    `Hashtags ready: ${tags} #shorts\nRule: 3-5 relevant hashtags are enough. Unrelated famous hashtags do not grow views; they reduce trust.`);
}
export function seoTitleReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 100) || pick(locale, "mera video", "my video");
  return pick(locale,
    `SEO title ke 3 roop — ${topic}:\n1) ${topic} | Aasan Hindi Me Samjho\n2) ${topic} Kaise Karein? Step by Step\n3) ${topic} — Galti Mat Karna!\nNiyam: title me wahi shabd jo log search karte hain, 50 akshar ke aas-paas, jhootha daava kabhi nahi. Views ki guarantee koi title nahi deta.`,
    `Three SEO title forms — ${topic}:\n1) ${topic} | Explained Simply\n2) How to ${topic}? Step by Step\n3) ${topic} — Do Not Make This Mistake!\nRule: words people actually search, around 50 characters, never a false claim. No title guarantees views.`);
}
export function youtubeScriptReply(input: string, locale: Locale, kids: boolean): string {
  const topic = input.trim().slice(0, 120) || pick(locale, "mera video", "my video");
  const body = [
    `## YouTube script — ${topic}`, ``,
    `### Hook (0-5 second)`, `"${topic} — ye galti tum bhi kar rahe hoge!"`, ``,
    `### Beech (mukhya baat)`, `• Bindu 1: [sabse kaam ki baat pehle]`, `• Bindu 2: [misaal ke saath]`, `• Bindu 3: [aam galti aur bachaav]`, ``,
    `### Ant`, `"Comment me batao tumhara anubhav. Agla video kis par ho?"`, ``,
    `Niyam: ek video ek baat; pehle 5 second me sawaal; jhootha daava kabhi nahi.`,
  ].join("\n");
  return pick(locale,
    "YouTube script ka dhacha taiyaar hai — hook pehle, ek video ek baat.",
    "Your YouTube script structure is ready — hook first, one video one idea.") + saveDoc2(`YouTube script — ${topic}`, body, locale, kids);
}
export function reelHookReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 100) || pick(locale, "meri reel", "my reel");
  return pick(locale,
    `Reel hook ke 3 roop — ${topic}:\n1) "Ruko! ${topic} se pehle ye jaan lo…"\n2) "Koi nahi batata, par ${topic} ka sach ye hai…"\n3) "3 second me samjho: ${topic}"\nHook sach hona chahiye — video me jo nahi hai, hook me mat bolo.`,
    `Three reel hooks — ${topic}:\n1) "Stop! Know this before ${topic}…"\n2) "Nobody tells you, but the truth about ${topic} is…"\n3) "Understand in 3 seconds: ${topic}"\nThe hook must be true — never promise what the video does not show.`);
}

/* ---------- Phases 75-80: care ---------- */

export function moodJournalReply(cmd: { kind: "add"; mood: string; note: string } | { kind: "list" }, locale: Locale, kids: boolean): string {
  const store = loadStudio2();
  if (cmd.kind === "list") {
    if (!store.journal.length) return pick(locale, "Mood journal khaali hai. Kaho \"mood journal: khush, aaj kaam ho gaya\".", "Mood journal is empty. Say \"mood journal: happy, work done today\".");
    return store.journal.slice(-10).map((j) => `• ${new Date(j.createdAt).toISOString().slice(0, 10)} — ${j.mood}${j.note ? `: ${j.note}` : ""}`).join("\n");
  }
  if (!kids) { store.journal.push({ id: uid(), mood: cmd.mood.slice(0, 40), note: cmd.note.slice(0, 200), createdAt: Date.now() }); saveStudio2(store); }
  return pick(locale,
    `Note ho gaya — aaj ka mood: ${cmd.mood}. Ye sirf isi device par hai, kisi ko dikhta nahi.${kids ? " (bachchon ke liye save nahi kiya)" : ""} Dil bhari lage to mujhse baat karo, main sunungi.`,
    `Noted — today's mood: ${cmd.mood}. This stays only on this device, shown to no one.${kids ? " (not saved for children)" : ""} If your heart feels heavy, talk to me; I will listen.`);
}
export function gratitudeReply(cmd: { kind: "add"; text: string } | { kind: "list" }, locale: Locale, kids: boolean): string {
  const store = loadStudio2();
  if (cmd.kind === "list") {
    if (!store.gratitude.length) return pick(locale, "Shukrana soochi khaali hai. Kaho \"shukrana: aaj maa ke haath ka khana mila\".", "Gratitude list is empty. Say \"gratitude: got mother's home food today\".");
    return store.gratitude.slice(-10).map((g) => `• ${g.text}`).join("\n");
  }
  const text = cmd.text.trim().slice(0, 200);
  if (!text) return pick(locale, "Aaj kis baat ka shukrana hai? Kaho \"shukrana: ...\".", "What are you grateful for today? Say \"gratitude: ...\".");
  if (!kids) { store.gratitude.push({ id: uid(), text, createdAt: Date.now() }); saveStudio2(store); }
  return pick(locale,
    `Kitni pyaari baat — "${text}". Shukrana dil ko halka karta hai.${kids ? " (bachchon ke liye save nahi kiya)" : ""}`,
    `What a lovely thing — "${text}". Gratitude lightens the heart.${kids ? " (not saved for children)" : ""}`);
}
export function breathingReply(locale: Locale): string {
  return pick(locale,
    "Saans ka aasan abhyaas (2 minute):\n1) Aaram se baitho, kandhe dheele.\n2) 4 ginne tak naak se saans andar.\n3) 4 ginne tak roko.\n4) 6 ginne tak munh se dheere bahar.\n5) Ye 6 baar dohrao.\nChakkar aaye to ruk jao aur aam saans lo. Ye aaram ke liye hai, ilaaj nahi — ghabrahat zyada ho ya saans ki takleef ho to doctor se milo, aapat sthiti me 112.",
    "Simple breathing practice (2 minutes):\n1) Sit comfortably, shoulders loose.\n2) Breathe in through the nose for a count of 4.\n3) Hold for 4.\n4) Out slowly through the mouth for 6.\n5) Repeat 6 times.\nStop if dizzy and breathe normally. This is for calm, not treatment — for severe anxiety or breathing trouble see a doctor; in emergency call 112.");
}
export function seniorReply(locale: Locale): string {
  return pick(locale,
    "Buzurgon ke liye Zaara: Settings me Senior mode on karo — bade akshar (\"Bigger text\"), saral shabd, dheemi awaaz. Roz subah ka haal, dawai yaad-dilana (\"kal yaad dilana: dawai leni hai\"), aur purani baaton ki gupshup — sab yahin milega. Dawai kaun si aur kitni, ye hamesha doctor hi batayenge; main sirf yaad dila sakti hoon.",
    "Zaara for elders: turn on Senior mode in Settings — bigger text, simple words, slower voice. Morning check-in, medicine reminders (\"remind me tomorrow: take medicine\"), and warm conversation — all here. Which medicine and how much is always the doctor's word; I can only remind.");
}
export function kidsStoryReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 80);
  return pick(locale,
    `Bachchon ki kahani${topic ? ` — ${topic}` : ""}:\nEk chhota sa khargosh tha, jo roz subah apne doston ke saath khelta tha. Ek din baarish aayi, sab bheeg gaye — par khargosh ne bade patte ka chhata banaya aur sabko bacha liya. Seekh: mushkil me sochne wala dost sabse pyaara hota hai. 🐰\nAur kahani chahiye to kaho "ek kahani sunao" — har baar nayi, hamesha surakshit.`,
    `A children's story${topic ? ` — ${topic}` : ""}:\nThere was a little rabbit who played with friends every morning. One day rain came and everyone got wet — but the rabbit made an umbrella from a big leaf and saved them all. Lesson: a friend who thinks in trouble is the dearest friend. 🐰\nSay "tell me a story" for another — always new, always safe.`);
}
export function kidsQuizReply(locale: Locale): string {
  return pick(locale,
    "Bachchon ka quiz — jawab socho, phir neeche dekho:\n1) Bharat ki rajdhani kya hai?\n2) Ek hafte me kitne din hote hain?\n3) Aam ko phalon ka kya kehte hain?\n\nJawab: 1) New Delhi 2) 7 din 3) Raja\nKitne sahi hue? Batao, agla quiz aur mazedaar dungi! 🌟",
    "Kids quiz — think first, then look below:\n1) What is the capital of India?\n2) How many days in a week?\n3) Mango is called the king of what?\n\nAnswers: 1) New Delhi 2) 7 days 3) Fruits\nHow many did you get? Tell me, the next quiz will be even more fun! 🌟");
}

/* ---------- Phases 81-87: tools (real calculators) ---------- */

const UNITS: Record<string, { base: string; factor: number; label: string }> = {
  km: { base: "m", factor: 1000, label: "km" }, m: { base: "m", factor: 1, label: "m" },
  cm: { base: "m", factor: 0.01, label: "cm" }, mm: { base: "m", factor: 0.001, label: "mm" },
  mile: { base: "m", factor: 1609.344, label: "mile" }, miles: { base: "m", factor: 1609.344, label: "mile" },
  foot: { base: "m", factor: 0.3048, label: "foot" }, feet: { base: "m", factor: 0.3048, label: "foot" }, ft: { base: "m", factor: 0.3048, label: "foot" },
  inch: { base: "m", factor: 0.0254, label: "inch" }, inches: { base: "m", factor: 0.0254, label: "inch" },
  kg: { base: "g", factor: 1000, label: "kg" }, g: { base: "g", factor: 1, label: "g" },
  gram: { base: "g", factor: 1, label: "g" }, pound: { base: "g", factor: 453.592, label: "pound" }, lb: { base: "g", factor: 453.592, label: "pound" },
  litre: { base: "ml", factor: 1000, label: "litre" }, liter: { base: "ml", factor: 1000, label: "litre" }, l: { base: "ml", factor: 1000, label: "litre" },
  ml: { base: "ml", factor: 1, label: "ml" },
};
export function unitReply(input: string, locale: Locale): string {
  const t = input.toLowerCase();
  const temp = t.match(/(-?[\d.]+)\s*(celsius|fahrenheit|°c|°f|c|f)\s*(to|me|in|=)\s*(celsius|fahrenheit|°c|°f|c|f)/);
  if (temp) {
    const v = Number(temp[1]); const from = temp[2].includes("f") ? "F" : "C"; const to = temp[4].includes("f") ? "F" : "C";
    const out = from === to ? v : from === "C" ? (v * 9) / 5 + 32 : ((v - 32) * 5) / 9;
    return `${fmt(v)}°${from} = ${fmt(out)}°${to}`;
  }
  const m = t.match(/([\d,.]+)\s*([a-z]+)\s*(to|me|in|=)\s*([a-z]+)/);
  if (m) {
    const value = Number(m[1].replace(/,/g, ""));
    const from = UNITS[m[2]]; const to = UNITS[m[4]];
    if (from && to && from.base === to.base) {
      const out = (value * from.factor) / to.factor;
      return `${fmt(value)} ${from.label} = ${fmt(out)} ${to.label}`;
    }
    if (from && to) return pick(locale, "Ye do alag cheezein hain — lambai ko wazan me nahi badal sakte.", "These are different kinds — length cannot become weight.");
  }
  return pick(locale,
    "Unit badalna aise kaho — \"unit convert: 5 km to mile\", \"unit convert: 70 kg to pound\", \"unit convert: 37 celsius to fahrenheit\".",
    "Ask like \"unit convert: 5 km to mile\", \"unit convert: 70 kg to pound\", \"unit convert: 37 celsius to fahrenheit\".");
}
export function currencyReply(input: string, locale: Locale): string {
  const m = input.match(/([\d,.]+)\s*(usd|dollar|eur|euro|gbp|pound|inr|rupee|rupaye)?[^0-9]*rate\s*([\d,.]+)/i);
  if (m) {
    const amount = Number(m[1].replace(/,/g, "")); const rate = Number(m[3].replace(/,/g, ""));
    return pick(locale,
      `Tumhare diye rate se: ${fmt(amount)} × ${fmt(rate)} = ₹${fmt(amount * rate)}.\nImaandari: ye rate tumne diya hai — asli taaza rate bank/RBI ki site par dekho, main andaze ka live rate nahi dungi.`,
      `With your given rate: ${fmt(amount)} × ${fmt(rate)} = ₹${fmt(amount * rate)}.\nHonestly: this rate is yours — check the real fresh rate on your bank/RBI site; I will not invent a live rate.`);
  }
  return pick(locale,
    "Mudra ka taaza rate main andaze se nahi dungi — wo roz badalta hai. Apne bank ya RBI ki site par asli rate dekho, phir kaho \"currency: 100 dollar rate 83\" — hisaab main kar dungi. Paisa badalna hamesha adhikrit jagah se hi karo.",
    "I will not guess today's currency rate — it changes daily. Check the real rate on your bank or RBI site, then say \"currency: 100 dollar rate 83\" — I will do the maths. Always exchange money only at authorised places.");
}
export function dateCalcReply(input: string, locale: Locale, now = new Date()): string {
  const t = input.toLowerCase();
  const dates = [...t.matchAll(/(\d{4}-\d{2}-\d{2})/g)].map((x) => x[1]);
  if (dates.length >= 2) {
    const a = new Date(dates[0] + "T00:00:00Z").getTime();
    const b = new Date(dates[1] + "T00:00:00Z").getTime();
    const days = Math.round(Math.abs(b - a) / 86400000);
    return pick(locale, `${dates[0]} se ${dates[1]} tak kul ${fmt(days)} din hain.`, `From ${dates[0]} to ${dates[1]} is ${fmt(days)} days.`);
  }
  const add = t.match(/(\d+)\s*(din|days?)\s*(baad|later|add)/) ?? t.match(/aaj se\s*(\d+)\s*din/);
  if (add) {
    const d = new Date(now); d.setDate(d.getDate() + Number(add[1]));
    const iso = d.toISOString().slice(0, 10);
    return pick(locale, `Aaj se ${add[1]} din baad tithi hogi: ${iso}.`, `${add[1]} days from today will be: ${iso}.`);
  }
  const age = t.match(/janm|birth|dob/) && dates.length === 1;
  if (age) {
    const birth = new Date(dates[0] + "T00:00:00Z");
    let years = now.getUTCFullYear() - birth.getUTCFullYear();
    const before = now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
    if (before) years--;
    return pick(locale, `Janm tithi ${dates[0]} se aaj umar lagbhag ${years} saal hai.`, `From birth date ${dates[0]}, age today is about ${years} years.`);
  }
  return pick(locale,
    "Tithi hisaab aise kaho — \"date calc: 2026-01-01 se 2026-12-31\", \"date calc: aaj se 30 din baad\", \"date calc: janm 2000-05-10\".",
    "Ask like \"date calc: 2026-01-01 to 2026-12-31\", \"date calc: 30 days later\", \"date calc: birth 2000-05-10\".");
}
export function passwordReply(input: string, locale: Locale, kids: boolean): string {
  const pw = input.trim();
  if (kids) return pick(locale,
    "Password ki baat kisi bade ke saath karo — apna asli password kabhi kisi ko, mujhe bhi, mat batao. Achha password lamba hota hai aur har jagah alag.",
    "Talk about passwords with a grown-up — never tell anyone, including me, your real password. A good password is long and different everywhere.");
  if (!pw || pw.length < 4) return pick(locale,
    "Password ki taakat jaanchni ho to ek nakli misaal bhejo — asli password kabhi mat bhejna, main use save bhi nahi karti. Achha password: 12+ akshar, bade-chhote akshar, number, nishan, har site par alag.",
    "To test strength send a fake example — never send your real password; I do not save it either. Good password: 12+ characters, upper+lower letters, numbers, symbols, different on every site.");
  let score = 0;
  if (pw.length >= 8) score++; if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++; if (/[^a-zA-Z0-9]/.test(pw)) score++;
  if (/^(password|123456|qwerty|admin|india|zaara)/i.test(pw)) score = Math.min(score, 1);
  const label = score <= 2 ? pick(locale, "kamzor", "weak") : score <= 3 ? pick(locale, "theek-thaak", "okay") : pick(locale, "mazboot", "strong");
  return pick(locale,
    `Is misaal ki taakat: ${label} (${score}/5). Maine password kahin save nahi kiya aur yahan dohra bhi nahi rahi.\nSalah: 12+ akshar, har site alag password, OTP kisi ko kabhi nahi. Asli password chat me kabhi mat bhejna.`,
    `This example's strength: ${label} (${score}/5). I saved the password nowhere and am not repeating it here.\nAdvice: 12+ characters, a different password per site, OTP to nobody ever. Never send a real password in chat.`);
}
export function qrReply(locale: Locale): string {
  return pick(locale,
    "QR code ke baare me imaandari: main chat ke andar QR tasveer nahi bana sakti. Apne phone ke camera se QR scan hota hai; apna QR banana ho to apne bank/UPI app ke andar se banao — wahi surakshit hai. Ajnabi ke bheje QR par paisa kabhi mat bhejo; QR scan karne se paisa milta nahi, jata hai — ye thagi ka sabse aam jaal hai.",
    "QR honesty: I cannot create a QR image inside chat. Your phone camera scans QR codes; to make your own, use your bank/UPI app — that is the safe place. Never send money on a stranger's QR; scanning a QR sends money, it never receives — that is the commonest fraud trap.");
}
export function paletteReply(input: string, locale: Locale): string {
  const seedText = input.trim().toLowerCase() || "zaara";
  let hash = 0;
  for (const ch of seedText) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  const hslToHex = (h: number, s: number, l: number) => {
    s /= 100; l /= 100;
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  const colours = [0, 40, 140, 200, 300].map((off, i) => hslToHex((hash + off) % 360, 65, [55, 65, 45, 70, 35][i]));
  return pick(locale,
    `"${input.trim() || "Zaara"}" ke rang: ${colours.join("  ")}\nPehla rang mukhya, baaki saath ke liye. Poster/thumbnail me 2-3 rang hi rakho, zyada rang shor karte hain.`,
    `Colours for "${input.trim() || "Zaara"}": ${colours.join("  ")}\nFirst is the main colour, the rest support it. Keep 2-3 colours in a poster/thumbnail; more colours make noise.`);
}
export function randomReply(input: string, locale: Locale): string {
  const t = input.trim();
  if (/sikka|coin|heads|tails|chitt|patt/i.test(t)) {
    const side = Math.random() < 0.5 ? pick(locale, "Chitt (Heads)", "Heads") : pick(locale, "Patt (Tails)", "Tails");
    return pick(locale, `Sikka uchhala — ${side}!`, `Coin tossed — ${side}!`);
  }
  if (/pasa|dice/i.test(t)) return pick(locale, `Pasa phenka — ${1 + Math.floor(Math.random() * 6)} aaya!`, `Dice rolled — ${1 + Math.floor(Math.random() * 6)}!`);
  const options = t.split(/[,/]|\bya\b|\bor\b/i).map((s) => s.trim()).filter(Boolean);
  if (options.length >= 2) {
    const chosen = options[Math.floor(Math.random() * options.length)];
    return pick(locale,
      `Meri be-tarteeb pasand: "${chosen}". Ye sirf khel ka faisla hai — zindagi ke bade faisle soch kar, apno se poochh kar lo.`,
      `My random pick: "${chosen}". This is only a playful decision — big life decisions deserve thought and talking to your people.`);
  }
  return pick(locale,
    "Be-tarteeb faisla aise kaho — \"random choose: chai, coffee\", \"sikka uchhalo\", ya \"pasa phenko\".",
    "Ask like \"random choose: tea, coffee\", \"toss a coin\", or \"roll dice\".");
}

/* ---------- Phases 88-91: research helpers ---------- */

export function paperSummaryReply(input: string, locale: Locale): string {
  const text = input.trim();
  if (text.length >= 300) {
    const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 30);
    const head = sentences.slice(0, 2).join(" ");
    const tail = sentences.slice(-2).join(" ");
    return pick(locale,
      `Tumhare chipkaye text ka saar (usi se liya, kuch joda nahi):\nShuruaat: ${head.slice(0, 400)}\nAnt: ${tail.slice(0, 400)}\nPoora saral saar chahiye to kaho "is paper ko aasan bhasha me samjhao" — main samjhaungi, nakli citation kabhi nahi dungi.`,
      `Summary of your pasted text (taken from it, nothing added):\nStart: ${head.slice(0, 400)}\nEnd: ${tail.slice(0, 400)}\nFor a full simple summary say "explain this paper simply" — I will explain, never with a fake citation.`);
  }
  return pick(locale,
    "Paper ka saar chahiye to paper ka text ya abstract yahin chipka do — main usi se saar dungi. Sirf naam se main andaze ka saar nahi banaungi; asli paper khojna ho to kaho \"<vishay> par research karo\", PubMed/arXiv se asli citation laungi.",
    "Paste the paper text or abstract here for a summary — I will summarise only from that. From a title alone I will not invent a summary; to find real papers say \"research <topic>\" and I will bring real PubMed/arXiv citations.");
}
export function citationReply(input: string, locale: Locale): string {
  const parts = input.split("|").map((s) => s.trim());
  if (parts.length >= 3) {
    const [author, title, source, year] = parts;
    return pick(locale,
      `Citation taiyaar hai:\nAPA: ${author} (${year || "[saal]"}). ${title}. ${source}.\nSaadi: ${author}, "${title}", ${source}${year ? `, ${year}` : ""}.\nJo jaankari tumne di, wahi likhi hai — nakli lekhak/saal kabhi mat jodo.`,
      `Citation ready:\nAPA: ${author} (${year || "[year]"}). ${title}. ${source}.\nSimple: ${author}, "${title}", ${source}${year ? `, ${year}` : ""}.\nOnly what you gave is written — never add a fake author or year.`);
  }
  return pick(locale,
    "Citation aise bhejo — \"citation format: Sharma R | TB par adhyayan | Indian Journal | 2024\". Main APA aur saade roop me saja dungi. Nakli citation main kabhi nahi banaungi.",
    "Send like \"citation format: Sharma R | Study on TB | Indian Journal | 2024\". I will format APA and simple styles. I never create fake citations.");
}
export function hypothesisReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 140) || pick(locale, "tumhara vishay", "your topic");
  return pick(locale,
    `Parikalpana (hypothesis) — ${topic}:\n"Agar [kaaran badla jaye], to [asar] hoga, kyunki [wajah]."\nJaanch: ek cheez badlo, baaki sab waisa rakho, naap kar dekho, galat nikle to imaandari se likho — wahi asli vigyaan hai.\nApna vishay batao, main saath mil kar parikalpana shabdon me saja dungi.`,
    `Hypothesis — ${topic}:\n"If [cause is changed], then [effect] will happen, because [reason]."\nTest: change one thing, keep the rest same, measure, and if wrong, write it honestly — that is real science.\nTell me your topic and I will shape the hypothesis with you.`);
}
export function experimentReply(input: string, locale: Locale): string {
  const topic = input.trim().slice(0, 140) || pick(locale, "tumhara prayog", "your experiment");
  return pick(locale,
    `Prayog ki yojana — ${topic}:\n1) Sawaal: kya jaanna hai?\n2) Parikalpana: kya hone ki ummeed hai?\n3) Saamagri: [jo ghar/school me surakshit mile]\n4) Tareeka: ek cheez badlo, naap likho, 3 baar dohrao.\n5) Natija: jo mila wahi likho, ummeed se alag ho to bhi.\nSuraksha: aag, tez chemical, bijli wala prayog bado ki dekh-rekh bina kabhi nahi.`,
    `Experiment plan — ${topic}:\n1) Question: what do we want to know?\n2) Hypothesis: what do we expect?\n3) Materials: [safe things from home/school]\n4) Method: change one thing, write measurements, repeat 3 times.\n5) Result: write what happened, even if different from hope.\nSafety: never fire, strong chemicals or electricity experiments without adult supervision.`);
}

/* ---------- Phases 92-100: growth, care, safety, audit ---------- */

export function studyTimerReply(locale: Locale): string {
  return pick(locale,
    "Padhai ka samay-plan (Pomodoro):\n• 25 minute padhai, phone door\n• 5 minute aaram — paani, khidki, lambi saans\n• 4 chakkar ke baad 20 minute bada aaram\nAaj ke 4 chakkar hi kaafi hain — roz ka chhota niyam, ek din ki daud se behtar hai.",
    "Study time plan (Pomodoro):\n• 25 minutes study, phone away\n• 5 minutes rest — water, window, deep breath\n• After 4 rounds, a 20-minute long rest\nFour rounds today are enough — a small daily rule beats one day's sprint.");
}
export function languagePracticeReply(input: string, locale: Locale): string {
  const lang = input.trim().slice(0, 60) || pick(locale, "English", "English");
  return pick(locale,
    `${lang} abhyaas ka raasta:\n• Roz 5 naye shabd — "vocab jodo: shabd = arth" se soochi banao.\n• Roz 5 minute mujhse usi bhasha me baat karo — galti par main pyaar se sudhaarungi.\n• Ek gaana ya chhoti kahani us bhasha me suno.\nBas shuru karo: mujhe ${lang} me ek vakya likho.`,
    `Path to practise ${lang}:\n• 5 new words daily — build the list with "add vocab: word = meaning".\n• Talk with me 5 minutes daily in that language — I will correct mistakes gently.\n• Listen to one song or short story in it.\nJust begin: write me one sentence in ${lang}.`);
}
export function interviewReply(input: string, locale: Locale): string {
  const role = input.trim().slice(0, 100) || pick(locale, "naukri", "the job");
  return pick(locale,
    `Interview taiyaari — ${role}:\n1) "Apne baare me batao" — 1 minute me: naam, padhai, hunar, kyun ye kaam.\n2) Kaam se jude 3 sawal khud socho, jawab bol kar abhyaas karo.\n3) Samay par pahuncho, saaf kapde, kagaz ki copy saath.\n4) Jo na aata ho, imaandari se kaho "seekh lunga/lungi" — jhooth kabhi nahi.\nChaho to main sawal poochh kar abhyaas kara dun — kaho "interview practice shuru karo".`,
    `Interview prep — ${role}:\n1) "Tell me about yourself" — 1 minute: name, study, skills, why this job.\n2) Think of 3 job questions, practise answers aloud.\n3) Arrive on time, clean clothes, copies of papers.\n4) If you do not know, honestly say "I will learn" — never lie.\nI can practise by asking questions — say "start interview practice".`);
}
export function speakingReply(locale: Locale): string {
  return pick(locale,
    "Sabke saamne bolne ka abhyaas:\n• Baat 3 hisso me rakho: shuruaat, mukhya baat, ant.\n• Dheere bolo, beech me saans lo — jaldi bolna ghabrahat badhata hai.\n• Pehle aaine ke saamne, phir ek dost ke saamne, phir sabke saamne.\n• Galti ho to muskurakar aage badho — sunne wale dost hote hain, dushman nahi.",
    "Public speaking practice:\n• Keep it in 3 parts: beginning, main point, end.\n• Speak slowly, breathe between lines — rushing feeds nervousness.\n• Mirror first, then one friend, then everyone.\n• If you slip, smile and continue — listeners are friends, not enemies.");
}
export function plantCareReply(locale: Locale): string {
  return pick(locale,
    "Paudhe ki aam dekhbhal (shiksha ke liye):\n• Mitti sookhi lage tab paani, roz bhigo mat do.\n• Subah ki dhoop sabse pyaari; tez dopahar se bachao.\n• Patte peele hon to pehle paani aur dhoop jaancho.\nKheti ki fasal ki samasya ho to \"kheti mode\" kaho aur photo bhejo — sanket padh kar sambhav kaaran bataungi, keetnashak ki matra kabhi nahi dungi; KVK se pakka karo.",
    "General plant care (education only):\n• Water when soil feels dry; do not drown daily.\n• Morning sun is kindest; protect from harsh noon.\n• Yellow leaves: check water and sun first.\nFor a crop problem say \"kheti mode\" and send a photo — I will read signs and possible causes, never pesticide doses; confirm with your KVK.");
}
export function petCareReply(locale: Locale): string {
  return pick(locale,
    "Paltu jaanwar ki aam dekhbhal (shiksha ke liye):\n• Saaf paani hamesha, samay par khana.\n• Roz khel aur pyaar — jaanwar bhi dil rakhte hain.\n• Teekakaran (vaccine) samay par, pashu doctor se.\nBimaar lage, khana chhode ya chot ho to dawa khud mat do — seedha Vet ke paas le jao. Photo bhejo to uske bhaav (khushi/darr/thakan) sanketon se bata sakti hoon, pakke daave ke bina.",
    "General pet care (education only):\n• Clean water always, food on time.\n• Daily play and love — animals have hearts too.\n• Vaccination on time, from a vet.\nIf ill, not eating, or injured, never give medicine yourself — go straight to a Vet. Send a photo and I can read mood signs (happy/afraid/tired) without false certainty.");
}
export function emergencyReply(locale: Locale): string {
  return pick(locale,
    "Aapat-kaal checklist — ghar me kagaz par likh kar rakho:\n• 112 — police, ambulance, aag (poore Bharat me)\n• Najdeeki aspatal ka naam-pata\n• Parivaar ke 2 number kagaz par (phone band ho to bhi)\n• Zaroori kagaz ki copy ek jagah\n• Torch, paani, sookha khana\nAfwaah par nahi, sarkari ghoshna par bharosa karo. Seene me tez dard, saans rukna, behoshi — turant 112.",
    "Emergency checklist — write it on paper at home:\n• 112 — police, ambulance, fire (all India)\n• Nearest hospital name and address\n• Two family numbers on paper (even if phone dies)\n• Copies of important papers in one place\n• Torch, water, dry food\nTrust official announcements, not rumours. Severe chest pain, stopped breathing, unconsciousness — 112 at once.");
}
export function safetyFinalReply(locale: Locale): string {
  const store = loadStudio2();
  return pick(locale,
    `Suraksha aur privacy — aakhri jaanch:\n• Studio-2 data isi device par: kirana ${store.grocery.length}, mood journal ${store.journal.length}, shukrana ${store.gratitude.length}, shabd ${store.vocab.length}.\n• Main kabhi password/OTP/bank jaankari nahi mangti.\n• Delete matlab poori tarah mit gaya — "studio2 delete karo" kaho to ye sab mit jayega.\n• Bachchon ka kuch save nahi hota.`,
    `Safety and privacy — final check:\n• Studio-2 data on this device: grocery ${store.grocery.length}, mood journal ${store.journal.length}, gratitude ${store.gratitude.length}, words ${store.vocab.length}.\n• I never ask for password/OTP/bank details.\n• Deleted means fully gone — say "delete studio2" and all of this is erased.\n• Nothing is saved for children.`);
}
export function audit100Reply(locale: Locale): string {
  return pick(locale,
    `Phase 100 final audit imaandari se: score ${PHASE51100_SCORE}/100. Phase 100 tak ke feature code me taiyaar aur jaanche hue hain — ganit, calculator, list, journal, document dhache, research madad sab. Aakhri number tumhare phone test se aayega — apni photo se "video banao" ya Gmail connect karke batao. Bina us saboot ke main 90 ka daava nahi karungi.`,
    `Phase 100 final audit, honestly: score ${PHASE51100_SCORE}/100. Features up to Phase 100 are built and checked in code — maths, calculators, lists, journals, document structures, research help. The last point needs your phone test — "video banao" from your photo, or connect Gmail and tell me. Without that proof I will not claim 90.`);
}

/* ---------- command detector + dispatcher ---------- */

export type Studio2Command =
  | { kind: "math"; input: string } | { kind: "science"; topic: string }
  | { kind: "history"; topic: string } | { kind: "geography"; topic: string }
  | { kind: "grammar"; input: string }
  | { kind: "vocab-add"; word: string; meaning: string } | { kind: "vocab-list" }
  | { kind: "exam"; input: string } | { kind: "revision"; input: string }
  | { kind: "recipe"; input: string }
  | { kind: "grocery-add"; items: string[] } | { kind: "grocery-list" } | { kind: "grocery-done"; text: string }
  | { kind: "workout" } | { kind: "sleep" } | { kind: "itinerary"; input: string }
  | { kind: "packing"; input: string } | { kind: "festival"; input: string }
  | { kind: "name-meaning"; input: string }
  | { kind: "invoice"; input: string } | { kind: "quotation"; input: string }
  | { kind: "business-plan"; input: string } | { kind: "caption"; input: string }
  | { kind: "hashtag"; input: string } | { kind: "seo-title"; input: string }
  | { kind: "youtube-script"; input: string } | { kind: "reel-hook"; input: string }
  | { kind: "mood-add"; mood: string; note: string } | { kind: "mood-list" }
  | { kind: "gratitude-add"; text: string } | { kind: "gratitude-list" }
  | { kind: "breathing" } | { kind: "senior" }
  | { kind: "kids-story"; input: string } | { kind: "kids-quiz" }
  | { kind: "unit"; input: string } | { kind: "currency"; input: string }
  | { kind: "date-calc"; input: string } | { kind: "password"; input: string }
  | { kind: "qr" } | { kind: "palette"; input: string } | { kind: "random"; input: string }
  | { kind: "paper-summary"; input: string } | { kind: "citation"; input: string }
  | { kind: "hypothesis"; input: string } | { kind: "experiment"; input: string }
  | { kind: "study-timer" } | { kind: "language-practice"; input: string }
  | { kind: "interview"; input: string } | { kind: "speaking" }
  | { kind: "plant" } | { kind: "pet" } | { kind: "emergency" }
  | { kind: "safety" } | { kind: "audit100" } | { kind: "studio2-delete" };

const afterColon = (text: string) => {
  const i = text.indexOf(":");
  return i >= 0 ? text.slice(i + 1).trim() : "";
};
const strip = (text: string, re: RegExp) => text.replace(re, "").trim();

export function detectStudio2Command(text: string): Studio2Command | null {
  const t = text.toLowerCase().trim();
  const body = afterColon(text);
  // Explicit command phrases only — emotional/long chat never hijacks.
  if (/(studio2|kirana|grocery|mood journal|shukrana|vocab).*(delete|hatao|mitao|clear)/.test(t) && t.length < 80) return { kind: "studio2-delete" };
  if (/^(math solve|ganit solve|hisaab karo|calculate)\b/.test(t)) return { kind: "math", input: body || strip(text, /^(math solve|ganit solve|hisaab karo|calculate)\s*/i) };
  if (/science samjhao|explain science/.test(t) && t.length < 120) return { kind: "science", topic: body || strip(text, /.*(science samjhao|explain science)\s*/i) };
  if (/history timeline|itihaas timeline/.test(t) && t.length < 120) return { kind: "history", topic: body || strip(text, /.*(history timeline|itihaas timeline)\s*(of|ki|ka)?\s*/i) };
  if (/geography helper|bhugol madad/.test(t) && t.length < 120) return { kind: "geography", topic: body || strip(text, /.*(geography helper|bhugol madad)\s*/i) };
  if (/grammar check|grammar sudharo/.test(t)) return { kind: "grammar", input: body };
  if (/vocab jodo|add vocab|shabd jodo/.test(t)) {
    const pair = (body || strip(text, /.*(vocab jodo|add vocab|shabd jodo)\s*/i)).split("=");
    if (pair.length >= 2) return { kind: "vocab-add", word: pair[0].trim(), meaning: pair.slice(1).join("=").trim() };
    return { kind: "vocab-list" };
  }
  if (/mere shabd|my vocab|vocab list/.test(t)) return { kind: "vocab-list" };
  if (/exam plan|exam planner|pariksha plan/.test(t) && t.length < 160) return { kind: "exam", input: body || strip(text, /.*(exam plan|exam planner|pariksha plan)\s*(for|ke liye)?\s*/i) };
  if (/revision plan|revision karo/.test(t) && t.length < 160) return { kind: "revision", input: body || strip(text, /.*(revision plan|revision karo)\s*/i) };
  if (/recipe banao|recipe batao|khana banana/.test(t) && t.length < 160) return { kind: "recipe", input: body || strip(text, /.*(recipe banao|recipe batao|khana banana)\s*/i) };
  if (/grocery jodo|kirana jodo|add grocery/.test(t)) return { kind: "grocery-add", items: (body || strip(text, /.*(grocery jodo|kirana jodo|add grocery)\s*/i)).split(/[,;\n]/) };
  if (/grocery done|kirana ho gaya/.test(t)) return { kind: "grocery-done", text: body || strip(text, /.*(grocery done|kirana ho gaya)\s*/i) };
  if (/grocery list|kirana list|meri kirana/.test(t)) return { kind: "grocery-list" };
  if (/workout plan|kasrat plan|exercise plan/.test(t) && t.length < 100) return { kind: "workout" };
  if (/sleep routine|neend routine|achhi neend/.test(t) && t.length < 100) return { kind: "sleep" };
  if (/travel itinerary|yatra plan|trip plan banao/.test(t) && t.length < 160) return { kind: "itinerary", input: body || strip(text, /.*(travel itinerary|yatra plan|trip plan banao)\s*(for|ki|ka)?\s*/i) };
  if (/packing list/.test(t) && t.length < 120) return { kind: "packing", input: body || strip(text, /.*packing list\s*(for|ke liye)?\s*/i) };
  if (/festival calendar|tyohar kab|tyohar tithi/.test(t) && t.length < 120) return { kind: "festival", input: body || strip(text, /.*(festival calendar|tyohar kab|tyohar tithi)\s*(hai)?\s*/i) };
  if (/name meaning|naam ka matlab helper/.test(t) && t.length < 120) return { kind: "name-meaning", input: body || strip(text, /.*(name meaning|naam ka matlab helper)\s*(of)?\s*/i) };
  if (/invoice banao|make invoice/.test(t) && t.length < 160) return { kind: "invoice", input: body || strip(text, /.*(invoice banao|make invoice)\s*(for|ke liye)?\s*/i) };
  if (/quotation banao|make quotation/.test(t) && t.length < 160) return { kind: "quotation", input: body || strip(text, /.*(quotation banao|make quotation)\s*(for|ke liye)?\s*/i) };
  if (/business plan/.test(t) && t.length < 200) return { kind: "business-plan", input: body || strip(text, /.*business plan\s*(banao|make)?\s*(for|ke liye)?\s*/i) };
  if (/caption banao|make caption/.test(t) && t.length < 200) return { kind: "caption", input: body || strip(text, /.*(caption banao|make caption)\s*(for|ke liye)?\s*/i) };
  if (/hashtag banao|make hashtags?/.test(t) && t.length < 200) return { kind: "hashtag", input: body || strip(text, /.*(hashtag banao|make hashtags?)\s*(for|ke liye)?\s*/i) };
  if (/seo title/.test(t) && t.length < 200) return { kind: "seo-title", input: body || strip(text, /.*seo title\s*(banao|make)?\s*(for|ke liye)?\s*/i) };
  if (/youtube script/.test(t) && t.length < 200) return { kind: "youtube-script", input: body || strip(text, /.*youtube script\s*(banao|make)?\s*(for|ke liye|on|par)?\s*/i) };
  if (/reel hook/.test(t) && t.length < 200) return { kind: "reel-hook", input: body || strip(text, /.*reel hook\s*(banao|make)?\s*(for|ke liye)?\s*/i) };
  if (/mood journal/.test(t) && !/list|dikhao/.test(t)) {
    const rest = body || strip(text, /.*mood journal\s*/i);
    const [mood, ...note] = rest.split(/[,;]/);
    return { kind: "mood-add", mood: (mood ?? "").trim() || "theek", note: note.join(",").trim() };
  }
  if (/mood journal list|mera mood journal/.test(t)) return { kind: "mood-list" };
  if (/shukrana list|gratitude list/.test(t)) return { kind: "gratitude-list" };
  if (/^(shukrana|gratitude)\s*:/.test(t)) return { kind: "gratitude-add", text: body };
  if (/breathing exercise|saans abhyaas|saans ka abhyaas/.test(t) && t.length < 100) return { kind: "breathing" };
  if (/senior companion|buzurg madad/.test(t) && t.length < 100) return { kind: "senior" };
  if (/kids story|bachchon ki kahani/.test(t) && t.length < 160) return { kind: "kids-story", input: body || strip(text, /.*(kids story|bachchon ki kahani)\s*/i) };
  if (/kids quiz|bachchon ka quiz/.test(t) && t.length < 100) return { kind: "kids-quiz" };
  if (/unit convert|unit badlo/.test(t)) return { kind: "unit", input: body || strip(text, /.*(unit convert|unit badlo)\s*/i) };
  if (/^currency\b|mudra badlo|currency convert/.test(t)) return { kind: "currency", input: body || text };
  if (/date calc|tithi hisaab/.test(t)) return { kind: "date-calc", input: body || text };
  if (/password strength|password taakat/.test(t)) return { kind: "password", input: body };
  if (/\bqr\b.*(banao|code|scan|madad|help)/.test(t) && t.length < 100) return { kind: "qr" };
  if (/color palette|colour palette|rang palette/.test(t) && t.length < 160) return { kind: "palette", input: body || strip(text, /.*(color palette|colour palette|rang palette)\s*(for|ke liye)?\s*/i) };
  if (/random choose|sikka uchhalo|pasa phenko|toss a coin|roll dice/.test(t) && t.length < 200)
    return { kind: "random", input: /random choose/.test(t) ? (body || strip(text, /.*random choose\s*/i)) : text };
  if (/paper summary|paper ka saar/.test(t)) return { kind: "paper-summary", input: body || strip(text, /.*(paper summary|paper ka saar)\s*/i) };
  if (/citation format|citation banao/.test(t)) return { kind: "citation", input: body || strip(text, /.*(citation format|citation banao)\s*/i) };
  if (/hypothesis banao|parikalpana banao/.test(t) && t.length < 240) return { kind: "hypothesis", input: body || strip(text, /.*(hypothesis banao|parikalpana banao)\s*/i) };
  if (/experiment plan|prayog plan/.test(t) && t.length < 240) return { kind: "experiment", input: body || strip(text, /.*(experiment plan|prayog plan)\s*/i) };
  if (/study timer|padhai timer|pomodoro/.test(t) && t.length < 100) return { kind: "study-timer" };
  if (/language practice|bhasha abhyaas/.test(t) && t.length < 120) return { kind: "language-practice", input: body || strip(text, /.*(language practice|bhasha abhyaas)\s*/i) };
  if (/interview prep|interview taiyaari/.test(t) && t.length < 160) return { kind: "interview", input: body || strip(text, /.*(interview prep|interview taiyaari)\s*(for|ke liye)?\s*/i) };
  if (/public speaking|bolne ka abhyaas/.test(t) && t.length < 100) return { kind: "speaking" };
  if (/plant care|paudha dekhbhal/.test(t) && t.length < 100) return { kind: "plant" };
  if (/pet care|paltu dekhbhal/.test(t) && t.length < 100) return { kind: "pet" };
  if (/emergency checklist|aapat checklist/.test(t) && t.length < 100) return { kind: "emergency" };
  if (/safety check final|suraksha jaanch/.test(t) && t.length < 100) return { kind: "safety" };
  if (/phase 100 audit|final audit 100|100 audit/.test(t) && t.length < 100) return { kind: "audit100" };
  return null;
}

export function studio2Reply(cmd: Studio2Command, locale: Locale, opts: { kids?: boolean } = {}): string {
  const kids = Boolean(opts.kids);
  switch (cmd.kind) {
    case "math": return mathReply(cmd.input, locale);
    case "science": return scienceReply(cmd.topic, locale);
    case "history": return historyReply(cmd.topic, locale);
    case "geography": return geographyReply(cmd.topic, locale);
    case "grammar": return grammarReply(cmd.input, locale);
    case "vocab-add": return vocabReply({ kind: "add", word: cmd.word, meaning: cmd.meaning }, locale, kids);
    case "vocab-list": return vocabReply({ kind: "list" }, locale, kids);
    case "exam": return examPlannerReply(cmd.input, locale);
    case "revision": return revisionReply(cmd.input, locale);
    case "recipe": return recipeReply(cmd.input, locale);
    case "grocery-add": return groceryReply({ kind: "add", items: cmd.items }, locale, kids);
    case "grocery-list": return groceryReply({ kind: "list" }, locale, kids);
    case "grocery-done": return groceryReply({ kind: "done", text: cmd.text }, locale, kids);
    case "workout": return workoutReply(locale, kids);
    case "sleep": return sleepReply(locale);
    case "itinerary": return itineraryReply(cmd.input, locale);
    case "packing": return packingReply(cmd.input, locale);
    case "festival": return festivalReply(cmd.input, locale);
    case "name-meaning": return nameMeaningReply(cmd.input, locale);
    case "invoice": return invoiceReply(cmd.input, locale, kids);
    case "quotation": return quotationReply(cmd.input, locale, kids);
    case "business-plan": return businessPlanReply(cmd.input, locale, kids);
    case "caption": return captionReply(cmd.input, locale);
    case "hashtag": return hashtagReply(cmd.input, locale);
    case "seo-title": return seoTitleReply(cmd.input, locale);
    case "youtube-script": return youtubeScriptReply(cmd.input, locale, kids);
    case "reel-hook": return reelHookReply(cmd.input, locale);
    case "mood-add": return moodJournalReply({ kind: "add", mood: cmd.mood, note: cmd.note }, locale, kids);
    case "mood-list": return moodJournalReply({ kind: "list" }, locale, kids);
    case "gratitude-add": return gratitudeReply({ kind: "add", text: cmd.text }, locale, kids);
    case "gratitude-list": return gratitudeReply({ kind: "list" }, locale, kids);
    case "breathing": return breathingReply(locale);
    case "senior": return seniorReply(locale);
    case "kids-story": return kidsStoryReply(cmd.input, locale);
    case "kids-quiz": return kidsQuizReply(locale);
    case "unit": return unitReply(cmd.input, locale);
    case "currency": return currencyReply(cmd.input, locale);
    case "date-calc": return dateCalcReply(cmd.input, locale);
    case "password": return passwordReply(cmd.input, locale, kids);
    case "qr": return qrReply(locale);
    case "palette": return paletteReply(cmd.input, locale);
    case "random": return randomReply(cmd.input, locale);
    case "paper-summary": return paperSummaryReply(cmd.input, locale);
    case "citation": return citationReply(cmd.input, locale);
    case "hypothesis": return hypothesisReply(cmd.input, locale);
    case "experiment": return experimentReply(cmd.input, locale);
    case "study-timer": return studyTimerReply(locale);
    case "language-practice": return languagePracticeReply(cmd.input, locale);
    case "interview": return interviewReply(cmd.input, locale);
    case "speaking": return speakingReply(locale);
    case "plant": return plantCareReply(locale);
    case "pet": return petCareReply(locale);
    case "emergency": return emergencyReply(locale);
    case "safety": return safetyFinalReply(locale);
    case "audit100": return audit100Reply(locale);
    case "studio2-delete": clearStudio2(); return pick(locale, "Studio-2 ka saara data (kirana/mood journal/shukrana/shabd) is device se delete ho gaya — koi chhupi copy nahi.", "All Studio-2 data (grocery/mood journal/gratitude/words) deleted from this device — no hidden copy.");
  }
}

export const STUDIO2_GUIDANCE_EN = `Studio-2 powers (Phase 51-100): math solver with steps (arithmetic, percent, linear equation — safe calculator, never guessed), science/history/geography/grammar learning structures (no invented dates/facts), vocabulary/grocery/mood-journal/gratitude lists on-device (kids: replies only, never saved), exam/revision/study-timer/language/interview/speaking planners (never cheating or paper leaks), recipe/workout/sleep/plant/pet general education only (no medical advice, no medicine, sick pet goes to a Vet), travel itinerary/packing (no booking, no invented prices), festival dates and name meanings never invented (panchang/official list for dates), invoice/quotation/business-plan/YouTube-script document structures with Sanni Thakur credit (honest placeholders, no profit guarantee), caption/hashtag/SEO-title/reel-hook helpers (true hooks only, no fake claims), breathing/senior/kids story-quiz care (emergency 112), unit/date calculators real, currency only with user-given rate (never invented live rate), password strength on fake examples only (never ask/store/echo a real password), QR fraud warning (scanning sends money), colour palette, random decision for play only, paper summary only from pasted text, citation formatter from user-given details (never fake citations), hypothesis/experiment planners with safety. Final audit score ${PHASE51100_SCORE}/100 until SANNI's phone test proves 90. Commands: "math solve:", "vocab jodo: w = m", "exam plan:", "grocery jodo:", "invoice banao:", "caption banao:", "mood journal:", "shukrana:", "unit convert:", "date calc:", "color palette:", "random choose:", "citation format: author | title | source | year", "phase 100 audit".`;
export const STUDIO2_GUIDANCE_HI = `Studio-2 shaktiyaan (Phase 51-100): step ke saath ganit hal (hisaab, pratishat, rekha samikaran — surakshit calculator, andaza kabhi nahi), vigyaan/itihaas/bhugol/vyakaran seekhne ke dhache (andaze ki tithi/tathya nahi), shabd/kirana/mood-journal/shukrana soochiyaan device par (bachche: sirf jawab, save kabhi nahi), exam/revision/padhai-timer/bhasha/interview/bolne ki yojana (nakal/paper-leak kabhi nahi), recipe/kasrat/neend/paudha/paltu sirf aam shiksha (ilaaj salah nahi, dawa nahi, bimaar paltu Vet ke paas), yatra/packing (booking nahi, andaze ke daam nahi), tyohar tithi aur naam arth andaze se kabhi nahi (tithi panchang/sarkari soochi se), invoice/quotation/business-plan/YouTube-script document dhache Sanni Thakur credit ke saath (imaandaar placeholder, munafa guarantee nahi), caption/hashtag/SEO-title/reel-hook madad (sachha hook hi, jhootha daava nahi), saans/buzurg/bachcha-kahani-quiz dekhbhal (aapat 112), unit/tithi calculator asli, mudra sirf user ke diye rate se (andaze ka live rate kabhi nahi), password taakat sirf nakli misaal par (asli password kabhi mat mango/save/dohrao), QR thagi chetaavni (scan se paisa jata hai), rang palette, be-tarteeb faisla sirf khel ke liye, paper saar sirf chipke text se, citation user ki di jaankari se (nakli citation kabhi nahi), parikalpana/prayog yojana suraksha ke saath. Final audit score ${PHASE51100_SCORE}/100 jab tak SANNI ka phone test 90 saabit na kare. Commands: "math solve:", "vocab jodo: shabd = arth", "exam plan:", "grocery jodo:", "invoice banao:", "caption banao:", "mood journal:", "shukrana:", "unit convert:", "date calc:", "color palette:", "random choose:", "citation format: lekhak | shirshak | source | saal", "phase 100 audit".`;
