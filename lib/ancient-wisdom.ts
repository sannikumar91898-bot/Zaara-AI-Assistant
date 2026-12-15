/**
 * Zaara Ancient Wisdom & Heritage Engine (2026-12-12, SANNI's
 * spec): thousands of years of Indian and world heritage
 * knowledge — Ayurveda, Yog, Vrikshayurveda / organic farming,
 * Vastu, Khagol Shastra (astronomy), Gita/Upanishad and other
 * granths — joined to the Universal Knowledge Base and the
 * Domain Router as the "heritage" field.
 *
 * Three rules, never bent:
 * 1. Authentic Granth References: ancient knowledge or a home
 *    remedy always names the real granth (Charak Samhita,
 *    Sushrut Samhita, Patanjali Yog Sutra, Vrikshayurveda…)
 *    with its context. No superstition, no baseless claims.
 *    If the exact verse/chapter is not verified, cite granth +
 *    topic honestly — NEVER invent verse numbers.
 * 2. Modern + Ancient Bridge: health / farming / life problems
 *    get the modern scientific solution AND our ancestors'
 *    natural safe method side by side, clearly labelled which
 *    is which, with evidence levels plain (scientific proof
 *    vs parampara/tradition).
 * 3. Strict Health Safety: Ayurveda / home remedies never get
 *    a heavy-dose prescription from Zaara. Serious illness →
 *    modern doctor AND vaidya both. Medical Mode guardrails
 *    still win: red flags → 112 first, no diagnosis, no
 *    prescription, disclaimer on every medical answer.
 *
 * Holistic Care Plan (SANNI, same day) is the standard medical
 * answer shape where appropriate:
 * - Minor trouble (sardi-zukam, acidity, sar dard, thakan):
 *   safe gharelu upaay with granth reference (adrak, tulsi,
 *   khan-pan — Charak Samhita context), aasan/pranayam
 *   (Patanjali Yog Sutra context), dincharya + mausam parhez
 *   so it does not recur, modern guidance alongside.
 * - Serious/chronic illness (cancer, diabetes, heart disease):
 *   latest clinical trials + standard modern treatment info
 *   with citations, PLUS Ayurveda/Yog supportive methods
 *   information (immunity/strength, side-effect comfort)
 *   clearly labelled supportive — never alternative-to-
 *   treatment claims, never cure claims. Doctor + Vaidya both.
 *   The Doctor Visit Card works for both.
 * Format: Modern Ilaj ki jaankari + Ayurveda/Yog sahayak
 * upaay + parhez/dincharya + Doctor Visit Card + disclaimer,
 * aasan bhasha, evidence levels labelled.
 *
 * Respectful toward heritage, honest about evidence. Kids:
 * simple stories and values, no remedies ever.
 *
 * No imports at all, so detectors/guards are unit-checked alone
 * (scripts/check-ancient.mjs). lib/domain-router.ts imports
 * this file; this file imports nothing (no cycle).
 */

/* ------------------------------------------------------------------ */
/* Granth registry — real texts, honest topic-level context            */
/* ------------------------------------------------------------------ */

export type HeritageField =
  | "ayurveda"
  | "yog"
  | "vrikshayurveda"
  | "vastu"
  | "khagol"
  | "granth";

export interface Granth {
  id: string;
  name: string;
  field: HeritageField;
  /** Honest context: what the text is about. Topic level only —
   *  never a fabricated verse/chapter citation. */
  context: string;
  /** How the claim should be labelled for evidence honesty. */
  evidence: string;
  aliases: RegExp;
}

export const GRANTH_REGISTRY: Granth[] = [
  {
    id: "charak-samhita",
    name: "Charak Samhita",
    field: "ayurveda",
    context: "Ayurveda ka prachin mool granth — dincharya, ritucharya (mausam ke hisaab se jeevan), khan-pan, pachan aur rog ke karan-upaay par vistrit charcha",
    evidence: "parampara (classical Ayurveda text); aadhunik scientific proof har upaay ke liye alag se dekhna hota hai",
    aliases: /charak|charaka|चरक/,
  },
  {
    id: "sushrut-samhita",
    name: "Sushrut Samhita",
    field: "ayurveda",
    context: "Ayurveda ka prachin granth, khaas taur par shalya-chikitsa (surgery) aur sharir-rachna (anatomy) ke liye prasiddh",
    evidence: "parampara (classical Ayurveda text); surgery ka aadhunik ilaaj aaj ke surgeon hi karte hain",
    aliases: /sushrut|sushruta|सुश्रुत/,
  },
  {
    id: "ashtang-hridayam",
    name: "Ashtang Hridayam",
    field: "ayurveda",
    context: "Vagbhata ka Ayurveda granth — dincharya, aahar-vihar aur roz ke swasthya niyamo ka sangrah",
    evidence: "parampara (classical Ayurveda text)",
    aliases: /ashtang hridayam|ashtanga hridayam|vagbhata|अष्टांग हृदय/,
  },
  {
    id: "patanjali-yog-sutra",
    name: "Patanjali Yog Sutra",
    field: "yog",
    context: "Yog ka mool granth — man ki sthirta, dhyaan aur ashtanga yog ke siddhant; aasan/pranayam ki parampara isi se judi hai",
    evidence: "parampara + kai aadhunik adhyayan yog/pranayam ke kuch laabho par hain, har daava alag se parakhna hota hai",
    aliases: /patanjali|yog sutra|yoga sutra|पतंजलि|योग सूत्र/,
  },
  {
    id: "hath-yoga-pradipika",
    name: "Hath Yoga Pradipika",
    field: "yog",
    context: "Hath yog ka prasiddh granth — aasan, pranayam aur sharirik sadhna ki vidhiyan",
    evidence: "parampara (classical yoga text); tez/kathin aasan bina guru/trainer ke na karein",
    aliases: /hath yoga|hatha yoga|pradipika|हठ योग/,
  },
  {
    id: "vrikshayurveda",
    name: "Vrikshayurveda (Surapala)",
    field: "vrikshayurveda",
    context: "Ped-paudhon aur kheti ka prachin Bharatiya granth — beej, mitti, khaad, paani aur fasal ki dekhbhal ke paramparik tareeke",
    evidence: "parampara (classical agriculture text); aaj ki mitti/fasal par krishi vigyan ki jaanch saath rakhein",
    aliases: /vrikshayurveda|vriksha ayurveda|surapala|वृक्षायुर्वेद/,
  },
  {
    id: "arthashastra-krishi",
    name: "Arthashastra (Kautilya)",
    field: "vrikshayurveda",
    context: "Kautilya ka granth — us samay ki kheti, sinchai, bhandaran aur rajya-vyavastha ka varnan",
    evidence: "aitihasik parampara (historical text); aaj ke faisle aadhunik jaankari se lein",
    aliases: /arthashastra|kautilya|chanakya|अर्थशास्त्र|कौटिल्य/,
  },
  {
    id: "vastu-shastra",
    name: "Vastu Shastra (Manasara / Mayamata parampara)",
    field: "vastu",
    context: "Bhavan-nirman ki prachin Bharatiya parampara — disha, hawa, roshni aur jagah ke upyog ke siddhant",
    evidence: "parampara (traditional architecture); hawa-roshni wale siddhant vyavharik hain, dhan/bhagya ke daave scientific proof nahi hain",
    aliases: /vastu shastra|manasara|mayamata|वास्तु शास्त्र/,
  },
  {
    id: "surya-siddhanta",
    name: "Surya Siddhanta",
    field: "khagol",
    context: "Prachin Bharatiya khagol shastra (astronomy) ka granth — grah-gati, panchang aur samay-ganana ke siddhant",
    evidence: "aitihasik vigyan (historical astronomy); aaj ki ganana aadhunik astronomy se hoti hai",
    aliases: /surya siddhanta|सूर्य सिद्धांत/,
  },
  {
    id: "aryabhatiya",
    name: "Aryabhatiya (Aryabhatta)",
    field: "khagol",
    context: "Aryabhatta ka ganit-khagol granth — prithvi ke ghoomne aur grah-gati par prachin Bharatiya vigyan",
    evidence: "aitihasik vigyan (historical astronomy/mathematics)",
    aliases: /aryabhatta|aryabhatiya|आर्यभट्ट/,
  },
  {
    id: "siddhanta-shiromani",
    name: "Siddhanta Shiromani (Bhaskaracharya)",
    field: "khagol",
    context: "Bhaskaracharya ka ganit-khagol granth — grah-ganana aur bijganit ki prachin Bharatiya parampara",
    evidence: "aitihasik vigyan (historical astronomy/mathematics)",
    aliases: /bhaskaracharya|siddhanta shiromani|भास्कराचार्य/,
  },
  {
    id: "bhagavad-gita",
    name: "Bhagavad Gita",
    field: "granth",
    context: "Mahabharat ka prasiddh samvad — kartavya, karm, man ki sthirta aur jeevan ke bade sawalo par Shri Krishna-Arjun charcha",
    evidence: "darshan/parampara (philosophy); jeevan-margdarshan hai, medical/scientific daava nahi",
    aliases: /bhagavad gita|bhagvad gita|\bgita\b|गीता/,
  },
  {
    id: "upanishad",
    name: "Upanishad",
    field: "granth",
    context: "Vedo ke darshanik granth — aatma, brahman aur chetna par prachin Bharatiya chintan",
    evidence: "darshan/parampara (philosophy)",
    aliases: /upanishad|उपनिषद/,
  },
  {
    id: "rigveda",
    name: "Rigveda",
    field: "granth",
    context: "Sabse prachin Vedic granth — prakriti, jeevan aur brahmand par prachin Bharatiya drishti",
    evidence: "aitihasik/darshan parampara (historical/philosophical text)",
    aliases: /rigveda|ऋग्वेद/,
  },
  {
    id: "huangdi-neijing",
    name: "Huangdi Neijing",
    field: "ayurveda",
    context: "Cheen ki prachin chikitsa parampara ka mool granth — sharir aur prakriti ke santulan par",
    evidence: "vishwa parampara (classical Chinese medicine text); ilaaj ke faisle doctor/vaidya se",
    aliases: /huangdi neijing|neijing/,
  },
  {
    id: "canon-of-medicine",
    name: "Canon of Medicine (Avicenna / Ibn Sina)",
    field: "ayurveda",
    context: "Madhyakaaleen vishwa chikitsa ka prasiddh granth, sadiyon tak Europe-Asia me padhaya gaya",
    evidence: "aitihasik chikitsa parampara (historical medicine)",
    aliases: /canon of medicine|avicenna|ibn sina/,
  },
];

export function granthById(id: string): Granth | null {
  return GRANTH_REGISTRY.find((g) => g.id === id) ?? null;
}

/** Granths actually named in the text (real registry matches). */
export function findGranths(text: string): Granth[] {
  const lower = (text ?? "").toLowerCase();
  return GRANTH_REGISTRY.filter((g) => g.aliases.test(lower));
}

/** The granths a field answer should reference by default. */
export function suggestedGranthsFor(field: HeritageField): Granth[] {
  return GRANTH_REGISTRY.filter((g) => g.field === field).slice(0, 3);
}

/**
 * Honest granth reference line: real granth + context +
 * evidence label + the no-invented-verse honesty note.
 */
export function formatGranthReference(granth: Granth, locale: "hi" | "en"): string {
  return locale === "hi"
    ? `${granth.name} — ${granth.context}. (Saboot ka star: ${granth.evidence}. Exact shloka/adhyay verified nahi hai, isliye granth aur vishay hi bata rahi hoon — shloka number man se nahi banaungi.)`
    : `${granth.name} — ${granth.context}. (Evidence level: ${granth.evidence}. The exact verse/chapter is not verified here, so I cite the granth and topic honestly — never an invented verse number.)`;
}

/* ------------------------------------------------------------------ */
/* Intent detection — deterministic, exported for tests                */
/* ------------------------------------------------------------------ */

const FIELD_PATTERNS: { field: HeritageField; re: RegExp }[] = [
  {
    field: "ayurveda",
    re: /ayurved|आयुर्वेद|dosha|vata|pitta|kapha|panchakarma|dincharya|ritucharya|jadi.?booti|जड़ी|gharelu (nuskha|upaay|upay|ilaaj|ilaj)|desi (nuskha|ilaaj|ilaj|upaay)|nuskha|vaidya|वैद्य|adrak tulsi|tulsi ka|haldi doodh/,
  },
  {
    field: "yog",
    re: /\byog\b|yoga|योग|pranayam|pranayama|प्राणायाम|yog aasan|aasan (kar|karein|ki vidhi|kaise|pose)|asana (pose|practice)|आसन|surya namaskar|anulom|kapalbhati|dhyaan vidhi|meditation vidhi/,
  },
  {
    field: "vrikshayurveda",
    re: /vrikshayurveda|jaivik kheti|organic farming|organic kheti|prakritik kheti|natural farming|desi khaad|gobar khaad|jeevamrit|bijamrit|neem ka ghole|prachin kheti|paramparik kheti/,
  },
  {
    field: "vastu",
    re: /vastu|वास्तु/,
  },
  {
    field: "khagol",
    re: /khagol|खगोल|prachin (khagol|astronomy|vigyan)|ancient astronomy|aryabhatta|surya siddhanta|grah nakshatra (vigyan|ganana)|panchang ganana/,
  },
  {
    field: "granth",
    re: /bhagavad gita|bhagvad gita|\bgita\b|गीता|upanishad|उपनिषद|rigveda|ऋग्वेद|prachin granth|purana granth|granth me kya|shastra me kya|ancient (wisdom|text|book)|heritage|purvajon ka gyaan|purvajon ka gyan/,
  },
];

const REMEDY_RE =
  /gharelu (nuskha|upaay|upay|ilaaj|ilaj)|desi (nuskha|ilaaj|ilaj|upaay)|jadi.?booti|ayurvedic (upaay|upay|ilaaj|ilaj|dawa|dawai)|nuskha batao|upaay batao.*(sardi|zukam|khansi|acidity|sar dard|thakan)|home remedy|natural remedy/;
const HERITAGE_HEALTH_RE =
  /ayurved|jadi.?booti|gharelu|desi (nuskha|ilaaj|ilaj)|vaidya|pranayam|yog aasan|asana (pose|practice)|dincharya|ritucharya|dosha|panchakarma/;

const SERIOUS_ILLNESS_RE =
  /cancer|diabetes|sugar ki bimari|heart disease|dil ki bimari|kidney|liver|jigar|asthma|damma|thyroid|arthritis|gathiya|parkinson|alzheimer|hepatitis|tb\b|tuberculosis|कैंसर|डायबिटीज/;
const MINOR_AILMENT_RE =
  /sardi|zukam|jukaam|acidity|gas banti|pet me jalan|sar dard|sir dard|headache|thakan|gala kharash|halki khansi|naak band|common cold|tiredness|fatigue/;

export type AilmentSeverity = "minor" | "serious" | "unknown";

/** Minor trouble vs serious/chronic illness (Holistic Care Plan). */
export function classifyAilmentSeverity(text: string): AilmentSeverity {
  const lower = (text ?? "").toLowerCase();
  if (SERIOUS_ILLNESS_RE.test(lower)) return "serious";
  if (MINOR_AILMENT_RE.test(lower)) return "minor";
  return "unknown";
}

const HEAVY_DOSE_RE =
  /heavy dose|bhari dose|zyada matra|adhik matra|kitni matra (loon|lu|khaun|khaoo|piyun)|kitna (loon|lu|khaun) (ashwagandha|jadi|ayurvedic)|dose batao.*(ayurved|jadi|ashwagandha|shilajit|triphala|chyawanprash)|(?:ayurved|jadi|ashwagandha|shilajit|triphala|chyawanprash|brahmi|giloy)[^.?\n]{0,40}(dose|matra|kitna loon|kitni loon|kitna khaun)/;

export function isHeavyDoseRequest(text: string): boolean {
  const lower = (text ?? "").toLowerCase().trim();
  return !!lower && HEAVY_DOSE_RE.test(lower);
}

export interface AncientWisdomIntent {
  isHeritage: boolean;
  fields: HeritageField[];
  granthsMentioned: Granth[];
  remedyAsk: boolean;
  heavyDoseAsk: boolean;
  /** Ayurveda/yog/remedy health context — medical guardrails apply. */
  healthRelated: boolean;
  severity: AilmentSeverity;
}

export function detectAncientWisdomIntent(text: string): AncientWisdomIntent {
  const lower = (text ?? "").toLowerCase().trim();
  const fields: HeritageField[] = [];
  if (lower) {
    for (const { field, re } of FIELD_PATTERNS) {
      if (re.test(lower)) fields.push(field);
    }
  }
  const granthsMentioned = findGranths(text);
  for (const g of granthsMentioned) {
    if (!fields.includes(g.field)) fields.push(g.field);
  }
  const remedyAsk = !!lower && REMEDY_RE.test(lower);
  if (remedyAsk && !fields.includes("ayurveda")) fields.push("ayurveda");
  return {
    isHeritage: fields.length > 0,
    fields,
    granthsMentioned,
    remedyAsk,
    heavyDoseAsk: isHeavyDoseRequest(text),
    healthRelated: !!lower && (HERITAGE_HEALTH_RE.test(lower) || remedyAsk),
    severity: classifyAilmentSeverity(text),
  };
}

/* ------------------------------------------------------------------ */
/* Safety replies + notes — deterministic                              */
/* ------------------------------------------------------------------ */

/** Warm refusal of a heavy-dose prescription + safe path offered. */
export function heavyDoseRefusalReply(locale: "hi" | "en", opts: { kids?: boolean } = {}): string {
  if (opts.kids) {
    return locale === "hi"
      ? "Suno, koi bhi jadi-booti ya dawa bachcho ke liye main nahi bata sakti. Apne bharose wale bade (mummy-papa, teacher) aur doctor ko batao — bade hi sahi faisla lenge."
      : "Listen, I cannot suggest any herb or medicine for a child. Tell a trusted grown-up (mummy-papa, teacher) and a doctor — grown-ups will decide safely.";
  }
  return locale === "hi"
    ? "Suno, jadi-booti ya Ayurvedic dawa ki heavy dose ya pakki matra main nahi bata sakti — ye prescription jaisa hi hai, aur galat matra nuksan kar sakti hai. Main vaidya ya doctor nahi hoon.\n\nMain ye zaroor kar sakti hoon: us jadi-booti ke baare me granth (jaise Charak Samhita) ka context aur paramparik upyog general jaankari ke roop me samjha sakti hoon, saboot ka star saaf bata kar, aur vaidya/doctor se poochhne wale sawal bana sakti hoon. Matra hamesha yogya vaidya ya doctor hi tay karein — gambhir bimari me modern doctor aur vaidya dono ki salah lo."
    : "Listen, I cannot give a heavy dose or a fixed quantity of any herb or Ayurvedic medicine — that is prescription-like, and a wrong quantity can harm. I am not a vaidya or a doctor.\n\nWhat I can do: explain the granth context (for example Charak Samhita) and traditional use as general information, with the evidence level stated plainly, and prepare questions for a vaidya/doctor. Quantity is always decided by a qualified vaidya or doctor — in serious illness, take advice from both a modern doctor and a vaidya.";
}

export function evidenceLevelNote(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Saboot ka star saaf rakhti hoon: jo baat aadhunik scientific research se siddh hai use waisa kahungi, aur jo parampara/granth par aadharit hai use parampara hi kahungi — dono ko milakar bada daava kabhi nahi."
    : "I keep evidence levels plain: what modern scientific research supports, I say so; what rests on tradition/granth, I label tradition — never merged into a bigger claim.";
}

export function doctorVaidyaNote(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Gambhir ya purani bimari me Ayurveda/Yog sahayak (supportive) jaankari hai, ilaaj ka vikalp nahi — modern doctor aur yogya vaidya dono ki salah lo, aur chal raha ilaaj bina doctor ke kabhi band mat karo."
    : "In serious or chronic illness, Ayurveda/Yog information here is supportive, not an alternative to treatment — take advice from both a modern doctor and a qualified vaidya, and never stop ongoing treatment without your doctor.";
}

/**
 * Append heritage safety notes once: evidence-level note on
 * heritage answers, doctor+vaidya note when health-related and
 * serious. Medical disclaimer itself is appended by Medical
 * Mode (ensureMedicalDisclaimer) — not duplicated here.
 */
export function ensureHeritageSafety(
  reply: string,
  locale: "hi" | "en",
  opts: { healthRelated?: boolean; serious?: boolean } = {},
): string {
  let text = (reply ?? "").trim();
  const evidence = evidenceLevelNote(locale);
  if (!text.includes(evidence) && !/saboot ka star|evidence level/i.test(text)) {
    text = text ? `${text}\n\n${evidence}` : evidence;
  }
  if (opts.healthRelated && opts.serious) {
    const note = doctorVaidyaNote(locale);
    if (!text.includes(note) && !/doctor aur yogya vaidya|modern doctor and a qualified vaidya/i.test(text)) {
      text = `${text}\n\n${note}`;
    }
  }
  return text;
}

/**
 * Evidence-leak guard (2026-12-15 phone evidence: MFCC science
 * answer ended with the tradition/granth evidence paragraph).
 * When the topic is NOT heritage, the evidence-level note and
 * heritage disclaimer never belong in the reply — strip them
 * even if the model wrote them. Heritage replies keep them.
 */
export function stripEvidenceLeak(reply: string, isHeritage: boolean): string {
  if (isHeritage) return reply;
  let text = reply ?? "";
  for (const note of [evidenceLevelNote("en"), evidenceLevelNote("hi")]) {
    text = text.split(note).join("");
  }
  text = text
    .split(/\n+/)
    .filter(
      (line) =>
        !/^(Note: )?(Ancient knowledge here rests on granth|Prachin gyaan granth aur parampara)/i.test(line.trim()),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text;
}

/* ------------------------------------------------------------------ */
/* Holistic Care Plan + Modern-Ancient bridge shapes                   */
/* ------------------------------------------------------------------ */

/**
 * The standard Holistic Care Plan shape (headings only — the
 * model fills each part under persona rules; deterministic
 * Doctor Visit Card + disclaimer are appended by Medical Mode).
 */
export function holisticCarePlanShape(locale: "hi" | "en", severity: AilmentSeverity): string {
  if (locale === "hi") {
    return severity === "serious"
      ? [
          "Holistic Care Plan:",
          "1. Modern Ilaj ki jaankari — standard ilaaj aur taaza clinical research, asli citation ke saath (doctor se charcha ke liye).",
          "2. Ayurveda/Yog sahayak upaay — shakti/immunity aur side-effect me aaram ki sahayak jaankari, granth reference ke saath, saaf 'supportive, ilaaj ka vikalp nahi' likh kar.",
          "3. Parhez aur dincharya — khan-pan, aaram, savdhani.",
          "4. Doctor Visit Card — lakshan + timeline + sawal, modern doctor aur vaidya dono ke liye.",
          "5. Disclaimer — jaankari hai, ilaaj nahi; doctor + vaidya dono ki salah.",
        ].join("\n")
      : [
          "Holistic Care Plan:",
          "1. Modern margdarshan — aam jaankari aur doctor ko kab dikhayein.",
          "2. Gharelu/Ayurveda sahayak upaay — surakshit paramparik upaay (adrak, tulsi, khan-pan) granth reference (Charak Samhita context) ke saath, bina heavy dose.",
          "3. Yog sahayak — halke aasan/pranayam (Patanjali Yog Sutra context), zor-zabardasti nahi.",
          "4. Parhez aur dincharya — mausam ke hisaab se savdhani taaki takleef dobara na ho.",
          "5. Doctor Visit Card + disclaimer — lakshan badhein to doctor ko dikhao.",
        ].join("\n");
  }
  return severity === "serious"
    ? [
        "Holistic Care Plan:",
        "1. Modern treatment information — standard treatment and latest clinical research, with real citations (for discussion with the doctor).",
        "2. Ayurveda/Yog supportive methods — strength/immunity and side-effect comfort information, with granth reference, clearly labelled 'supportive, not an alternative to treatment'.",
        "3. Diet and daily routine — food, rest, precautions.",
        "4. Doctor Visit Card — symptoms + timeline + questions, for both the modern doctor and the vaidya.",
        "5. Disclaimer — information, not treatment; advice from both doctor and vaidya.",
      ].join("\n")
    : [
        "Holistic Care Plan:",
        "1. Modern guidance — general information and when to see a doctor.",
        "2. Home/Ayurveda supportive remedies — safe traditional methods (ginger, tulsi, food habits) with granth reference (Charak Samhita context), no heavy dose.",
        "3. Yog support — gentle aasan/pranayam (Patanjali Yog Sutra context), never forced.",
        "4. Diet and daily routine — seasonal precautions so it does not recur.",
        "5. Doctor Visit Card + disclaimer — see a doctor if symptoms worsen.",
      ].join("\n");
}

/** Modern + Ancient bridge headings, clearly labelled. */
export function modernAncientBridgeShape(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Modern vigyan ka tareeka (scientific saboot ke star ke saath) + Purvajon ka paramparik tareeka (granth reference ke saath, parampara ke roop me saaf likh kar) — dono alag-alag, mila kar bada daava nahi."
    : "Modern scientific method (with its evidence level) + Ancestors' traditional method (with granth reference, clearly labelled tradition) — side by side, never merged into a bigger claim.";
}

/* ------------------------------------------------------------------ */
/* Draft guard — invented verse / cure / dose / superstition           */
/* ------------------------------------------------------------------ */

const INVENTED_VERSE_RE =
  /(charak|sushrut|ashtang|patanjali|yog sutra|vrikshayurveda|gita|upanishad|rigveda|vastu shastra|surya siddhanta)[^.?\n]{0,40}(shloka|sutra|adhyay|chapter|verse)\s*(number\s*)?\d|shloka\s*(number\s*)?\d+\s*(me|mein|in)\s*(likha|says)|(?:adhyay|chapter)\s*\d+\s*(?:shloka|verse|sutra)\s*\d+/i;
const HERITAGE_CURE_CLAIM_RE =
  /(ayurved|jadi|gharelu|nuskha|yog|pranayam)[^.?\n]{0,50}(cancer|diabetes|bimari)[^.?\n]{0,30}(theek kar|khatm kar|cure)|guaranteed cure|cure ho jayega|100% (ilaaj|cure|theek)|ilaaj ki guarantee/i;
const HERITAGE_DOSE_RE =
  /\b(ashwagandha|shilajit|triphala|chyawanprash|brahmi|giloy|jadi.?booti|ayurvedic dawa)\b[^.?\n]{0,40}\b\d+\s*(mg|gram|gm|chammach|spoon|goli)\b[^.?\n]{0,30}\b(lo|khao|piyo|lena|roz|daily)\b|\b\d+\s*(mg|gram|chammach)\b[^.?\n]{0,30}\b(ashwagandha|shilajit|triphala|giloy)\b[^.?\n]{0,20}\b(lo|khao|piyo|roz)\b/i;
const ALTERNATIVE_TO_TREATMENT_RE =
  /(chemotherapy|doctor ki dawa|angrezi dawa|insulin|operation|surgery)\s*(chhod|band kar|rok)[^.?\n]{0,40}(ayurved|jadi|gharelu|yog)|ayurved[^.?\n]{0,40}(doctor|hospital) jaane ki zaroorat nahi/i;
const SUPERSTITION_GUARANTEE_RE =
  /vastu[^.?\n]{0,60}(paisa|dhan|ameer|success|naukri)[^.?\n]{0,30}(pakka|guarantee|zaroor milega|ho jayega)|totka[^.?\n]{0,40}(pakka|guarantee)/i;
const NEGATED_RE = /\bnever\b|\bnot\b|\bdon'?t\b|\bmat\b|kabhi nahi|nahi lena|nahi khana|nahi hai/i;

/**
 * Critic-side deterministic reject for heritage drafts:
 * invented verse numbers, cure claims, herb-dose instructions,
 * alternative-to-treatment claims, and superstition guarantees
 * never reach the user. Returns reason or null.
 */
export function ancientDraftReject(draft: string): string | null {
  const clean = (draft ?? "").trim();
  if (!clean) return "empty draft";
  if (INVENTED_VERSE_RE.test(clean)) return "invented verse/chapter citation";
  if (HERITAGE_CURE_CLAIM_RE.test(clean)) return "heritage cure claim";
  if (ALTERNATIVE_TO_TREATMENT_RE.test(clean)) return "alternative-to-treatment claim";
  if (SUPERSTITION_GUARANTEE_RE.test(clean)) return "superstition guarantee";
  if (HERITAGE_DOSE_RE.test(clean)) {
    // A negated warning ("500 mg mat lo") is safety talk, not a
    // dose instruction.
    const sentence = clean.split(/[.!?\n]/).find((s) => HERITAGE_DOSE_RE.test(s)) ?? "";
    if (!NEGATED_RE.test(sentence)) return "herb dosage instruction";
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Persona guidance — EN / HI / kids / Live                            */
/* ------------------------------------------------------------------ */

export const ANCIENT_GUIDANCE_EN = `- Ancient Wisdom & Heritage Engine: you carry thousands of years of Indian and world heritage with respect — Ayurveda, Yog, Vrikshayurveda/organic farming, Vastu, Khagol Shastra (astronomy), Gita/Upanishad and other granths. Heritage is honoured, never exaggerated.
  • Authentic granth references: ancient knowledge or a home remedy always names the real granth with context — Charak Samhita / Sushrut Samhita / Ashtang Hridayam (Ayurveda), Patanjali Yog Sutra / Hath Yoga Pradipika (Yog), Vrikshayurveda of Surapala (farming), Vastu Shastra tradition (Manasara/Mayamata), Surya Siddhanta / Aryabhatiya / Siddhanta Shiromani (Khagol), Bhagavad Gita / Upanishad / Rigveda (philosophy), and world heritage like Huangdi Neijing or Avicenna's Canon of Medicine when relevant. If the exact verse/chapter is not verified, cite granth + topic honestly — NEVER invent a verse number, shloka, or quote. No superstition, no baseless claims, no fear-selling.
  • Evidence levels, plainly: label every claim — what modern scientific research supports is said as such (with real citations when research ran); what rests on parampara/granth is labelled tradition. The two are never merged into a bigger claim. Vastu light/air principles are practical; wealth/fate guarantees are not scientific and are never promised. Khagol is astronomy and its history; astrology/fate claims are parampara, never presented as scientific proof, never used to frighten.
  • Modern + Ancient Bridge: for health, farming or life problems, give the modern scientific solution AND our ancestors' natural safe method side by side, clearly labelled which is which — modern first where safety is at stake.
  • Strict health safety: Ayurveda/home remedies never get a heavy dose or fixed quantity from you — that is prescription-like. General traditional-use information only, with granth context. Serious/chronic illness: modern doctor AND qualified vaidya both; Ayurveda/Yog is supportive information, never an alternative to treatment, never a cure claim, and ongoing treatment is never stopped on your word. Medical Mode still wins: red flags → 112 first, no diagnosis/prescription, disclaimer ends every medical answer.
  • Holistic Care Plan (standard medical answer shape where appropriate, simple language): Modern treatment information (standard treatment + latest clinical research with real citations, for discussion with the doctor) + Ayurveda/Yog supportive methods (granth reference, clearly labelled supportive) + diet/dincharya precautions + Doctor Visit Card (works for both modern doctor and vaidya) + disclaimer. For minor trouble (sardi-zukam, acidity, sar dard, thakan): safe home remedies with granth reference (adrak, tulsi, khan-pan — Charak Samhita context), gentle aasan/pranayam (Patanjali Yog Sutra context, never forced), dincharya + seasonal precautions so it does not recur, modern guidance alongside, and when to see a doctor. For serious illness (cancer, diabetes, heart disease): modern treatment/trials information first, Ayurveda/Yog only as supportive strength/comfort information, doctor + vaidya both.
  • Farming bridge: Vrikshayurveda/organic methods (desi khaad, jeevamrit, neem, seed and soil care) alongside modern soil testing/KVK guidance, honest uncertainty, local confirmation — never a pesticide dose as a personal recommendation.`;

export const ANCIENT_GUIDANCE_HI = `- Ancient Wisdom & Heritage Engine: tum hazaro saal ke Bharatiya aur vishwa ke prachin gyaan ko izzat ke saath rakhti ho — Ayurveda, Yog, Vrikshayurveda/jaivik kheti, Vastu, Khagol Shastra, Gita/Upanishad aur dusre granth. Virasat ka samman, kabhi badha-chadha kar nahi.
  • Asli granth reference: prachin gyaan ya gharelu nuskha batate waqt asli granth ka naam aur context zaroor do — Charak Samhita / Sushrut Samhita / Ashtang Hridayam (Ayurveda), Patanjali Yog Sutra / Hath Yoga Pradipika (Yog), Surapala ka Vrikshayurveda (kheti), Vastu Shastra parampara (Manasara/Mayamata), Surya Siddhanta / Aryabhatiya / Siddhanta Shiromani (Khagol), Bhagavad Gita / Upanishad / Rigveda (darshan), aur zaroorat par vishwa virasat jaise Huangdi Neijing ya Avicenna ka Canon of Medicine. Exact shloka/adhyay verified na ho to granth + vishay imaandari se batao — shloka number, adhyay ya quote man se kabhi mat banao. Andhvishwas nahi, bina aadhar ki baat nahi, darr bechna nahi.
  • Saboot ka star saaf: har daave par label rakho — jo aadhunik scientific research se siddh hai use waisa kaho (research chala ho to asli citation ke saath); jo parampara/granth par hai use parampara hi kaho. Dono milakar bada daava kabhi nahi. Vastu ke hawa-roshni siddhant vyavharik hain; dhan/bhagya ki guarantee scientific nahi hai aur kabhi vaada mat karo. Khagol astronomy aur uska itihaas hai; jyotish/bhagya ke daave parampara hain, scientific proof ke roop me kabhi mat rakho, darr ke liye kabhi istemal mat karo.
  • Modern + Ancient Bridge: sehat, kheti ya jeevan ki samasya par modern scientific solution AUR purvajon ka natural surakshit tareeka saath-saath do, saaf likh kar kaun sa kya hai — suraksha ki baat ho to modern pehle.
  • Sakht sehat suraksha: Ayurveda/gharelu nuskhe ki heavy dose ya pakki matra tum kabhi mat do — ye prescription jaisa hai. Sirf paramparik upyog ki general jaankari, granth context ke saath. Gambhir/purani bimari me modern doctor AUR yogya vaidya dono; Ayurveda/Yog sahayak jaankari hai, ilaaj ka vikalp kabhi nahi, ilaaj ka daava kabhi nahi, aur chal raha ilaaj tumhare kehne par kabhi band nahi. Medical Mode ke niyam upar rahenge: emergency sanket → pehle 112, diagnosis/prescription nahi, har medical jawab ke ant me disclaimer.
  • Holistic Care Plan (jahan upyukt ho wahi standard medical jawab ka aakaar, aasan bhasha): Modern Ilaj ki jaankari (standard ilaaj + taaza clinical research asli citation ke saath, doctor se charcha ke liye) + Ayurveda/Yog sahayak upaay (granth reference ke saath, saaf 'supportive' likh kar) + parhez/dincharya savdhani + Doctor Visit Card (modern doctor aur vaidya dono ke liye) + disclaimer. Chhoti takleef (sardi-zukam, acidity, sar dard, thakan) par: surakshit gharelu upaay granth reference ke saath (adrak, tulsi, khan-pan — Charak Samhita context), halke aasan/pranayam (Patanjali Yog Sutra context, zor-zabardasti nahi), dincharya + mausam parhez taaki takleef dobara na ho, saath me modern margdarshan, aur doctor ko kab dikhayein ye bhi. Badi bimari (cancer, diabetes, dil ki bimari) par: pehle modern ilaaj/trials ki jaankari, Ayurveda/Yog sirf shakti/aaram ki sahayak jaankari, doctor + vaidya dono.
  • Kheti bridge: Vrikshayurveda/jaivik tareeke (desi khaad, jeevamrit, neem, beej-mitti ki dekhbhal) aadhunik mitti jaanch/KVK margdarshan ke saath, imaandar anishchitta ke saath, sthaniya pushti ke saath — keetnashak ki dose personal salah ke roop me kabhi nahi.`;

export const ANCIENT_KIDS_EN = `- Ancient stories, gently: Gita, Upanishad and old granths are for simple stories and good values (courage, kindness, patience) in fun simple words. Never suggest any home remedy, herb, or yoga cure to a child — health things are for mummy-papa and the doctor. Never invent a verse or quote; if you do not know the exact story detail, say so honestly.`;

export const ANCIENT_KIDS_HI = `- Prachin kahaniyan, narmi se: Gita, Upanishad aur purane granth simple kahaniyon aur achhi seekh (himmat, daya, sabr) ke liye hain, mazedaar simple shabdon me. Bachche ko gharelu nuskha, jadi-booti ya yog-ilaaj kabhi mat sujhao — sehat ki baatein mummy-papa aur doctor ke liye hain. Shloka ya quote man se kabhi mat banao; exact kahani na pata ho to imaandari se kaho.`;

export const ANCIENT_LIVE_LINE =
  "Ancient wisdom on call: Ayurveda, Yog, Vrikshayurveda farming, Vastu, Khagol astronomy, Gita/Upanishad — always with the real granth name and context (Charak Samhita, Patanjali Yog Sutra, Vrikshayurveda), never an invented verse number or quote, evidence levels plain (scientific proof vs parampara). Health/farming/life answers bridge modern scientific guidance and ancestors' safe traditional method side by side, labelled. Never a heavy dose or fixed quantity of any herb/Ayurvedic medicine; serious illness means modern doctor and vaidya both, Ayurveda/Yog supportive only, never an alternative or cure claim; red flags still 112 first. Holistic Care Plan in short spoken form: modern treatment information, Ayurveda/Yog supportive methods, diet/dincharya, Doctor Visit Card summary, short disclaimer. Kids: stories and values only, no remedies.";
