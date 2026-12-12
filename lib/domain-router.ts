/**
 * Zaara Augmented Super-Intelligence Co-Pilot — Universal Domain
 * Master Router + high-stakes guardrails (2026-12-12, SANNI's
 * vision: every field — Medical, Engineering, Law, Science,
 * Finance, Coding, Daily Life; not replacing experts, joining
 * their experience with world knowledge and research).
 *
 * Five engines, one build (Medical Mode, lib/medical.ts, is the
 * first domain master):
 * 1. Universal Domain Master Router (this file): deterministic
 *    field detection, field rules/terminology/specialist notes.
 * 2. Zero-Hallucination & Citation Engine: no guessing in any
 *    field — PubMed (medical), arXiv/Semantic Scholar (science),
 *    the existing search gate for current facts, code-verified
 *    numbers (sandbox). Citations only from real responses.
 * 3. Deep Cross-Domain Synthesis: fields joined (Biology + Data
 *    Science, Law + Finance), hidden risks, action plans —
 *    Strategist/Critic prompts in lib/super-brain-run.ts.
 * 4. High-Stakes Safety Guardrail (this file): Medical/Legal/
 *    Financial never final authority. Deterministic detectors
 *    refuse legal verdicts and financial decisions while offering
 *    full analysis, pros/cons and expert questions. Engineering
 *    calculations are code-verified with a professional sign-off
 *    note for structural/electrical work.
 * 5. Self-Learning Skill Vault: lib/learned-skills.ts, per-domain
 *    tagged, backward compatible with stored skills.
 *
 * Ancient Wisdom & Heritage Engine (lib/ancient-wisdom.ts,
 * import-free) joins as the "heritage" field: Ayurveda+Medical,
 * Vrikshayurveda+Agriculture, Yog+Health cross-domain synthesis,
 * granth references, evidence levels, Holistic Care Plan.
 *
 * No "@/..." imports; imports are lib/medical.ts and
 * lib/ancient-wisdom.ts (both import-free), so detectors are
 * unit-checked alone (scripts/check-copilot.mjs,
 * scripts/check-ancient.mjs).
 */

import { detectMedicalIntent } from "./medical";
import { detectAncientWisdomIntent } from "./ancient-wisdom";

export type DomainId =
  | "medical"
  | "legal"
  | "coding"
  | "finance"
  | "science"
  | "engineering"
  | "agriculture"
  | "heritage"
  | "daily-life";

export const DOMAIN_IDS: DomainId[] = [
  "medical",
  "legal",
  "coding",
  "finance",
  "science",
  "engineering",
  "agriculture",
  "heritage",
  "daily-life",
];

export function isDomainId(value: string | null | undefined): value is DomainId {
  return !!value && (DOMAIN_IDS as string[]).includes(value);
}

export interface DomainDetection {
  primary: DomainId;
  /** Every field with a real signal, strongest first. */
  domains: DomainId[];
  /** Two or more fields genuinely joined in one ask. */
  crossDomain: boolean;
  /** Medical / legal / financial — never final authority. */
  highStakes: boolean;
  scores: Partial<Record<DomainId, number>>;
}

/* ------------------------------------------------------------------ */
/* Field signals — phrase-bound, Hinglish + English                    */
/* ------------------------------------------------------------------ */

const DOMAIN_PATTERNS: { domain: DomainId; patterns: RegExp[] }[] = [
  {
    domain: "legal",
    patterns: [
      /\bcourt\b|adalat|अदालत/, /\blegal\b|\blaw\b|kanoon|kanun|कानून/, /vakil|lawyer|advocate|वकील/,
      /notice|mukadma|case (file|ladna|jeet)|fir\b|police complaint/, /contract|agreement|samjhauta/,
      /property (dispute|jameen|zameen)|zameen ka jhagda|divorce|talaq|custody|maintenance/,
      /consumer (court|complaint|forum)|rti\b|bail\b|zamanat|section \d+|ipc\b|crpc|bns\b/,
      /will|vasiyat|inheritance|hissa|registry|stamp duty/,
    ],
  },
  {
    domain: "coding",
    patterns: [
      /\bcode\b|coding|program|script|function|bug|debug|error aa raha/, /python|javascript|typescript|java\b|c\+\+|html|css|react|next\.?js|node\.?js/,
      /website|app banao|software|api\b|database|sql\b|github/, /data science|machine learning|ml model|dataset|algorithm/,
      /computer program|app kaise banau|website kaise banau/,
    ],
  },
  {
    domain: "finance",
    patterns: [
      /share|stock|sensex|nifty|mutual fund|sip\b|invest|nivesh/, /loan|karz|emi\b|interest rate|byaaj|byaj/,
      /tax\b|gst\b|income tax|itr\b/, /budget|bachat|savings|paisa|paise|rupaye|bank account|fd\b|fixed deposit/,
      /insurance|bima|premium/, /business (plan|profit|loss)|munafa|ghata|revenue|pricing/,
      /salary|tankhwah|pension|retirement plan/,
    ],
  },
  {
    domain: "science",
    patterns: [
      /physics|chemistry|biology|jeev vigyan|rasayan|bhautiki/, /exoplanet|black hole|quantum|relativity|telescope|antariksh|space/,
      /atom|parmanu|molecule|dna\b|rna\b|genome|protein|cell\b|koshika/, /climate|jalvayu|evolution|vikasvaad/,
      /experiment|prayog|hypothesis|theory|scientist|vigyanik/, /gravity|gurutvakarshan|energy|urja ka niyam/,
    ],
  },
  {
    domain: "engineering",
    patterns: [
      /engineering|engineer|structural|structure design/, /bridge|pul\b|building design|makan ka naksha|foundation|neev/,
      /beam|column|load calculation|concrete|cement|sariya|steel grade/, /electrical|bijli ka kaam|wiring|circuit|voltage|current|motor|transformer/,
      /mechanical|machine design|gear|torque|pressure|pipeline/, /civil|naksha|map pass|vastu.*(structure|design)/,
      /solar panel|inverter|battery backup calculation/,
    ],
  },
  {
    domain: "agriculture",
    patterns: [
      /fasal|crop|khet|kheti|किसान|फसल/, /patti|leaf|patta|पत्ती/, /dhaan|gehu|gehun|sarso|makka|aalu|tamatar|mirch ki fasal/,
      /keeda|keet|pest|bimari lagi fasal|patti peele|patte peele/, /khaad|urvarak|fertilizer|sinchai|mitti ki jaanch|soil/,
      /krishi|agriculture|bagwani|phool ki kheti|sabzi ki kheti/,
    ],
  },
  {
    domain: "daily-life",
    patterns: [
      /khana|recipe|pakwan|chai banau|nashta/, /ghar|saaf safai|safai|kapde|bartan/, /safar|travel|yatra|ghumne|trip plan/,
      /bachche ki padhai|school|homework|exam ki taiyari/, /rishta|parivaar|family|dost se|shaadi ki taiyari/,
      /roz ka|daily routine|samay ka plan|time management/, /kharidna hai|shopping|kaun sa phone|mobile lena/,
    ],
  },
];

const HIGH_STAKES: DomainId[] = ["medical", "legal", "finance"];

/**
 * Deterministic domain detection. Medical reuses the Medical
 * Mode intent detector (symptoms/disease/report/medicine/
 * screening/research). Other fields score by phrase signals;
 * a field needs a real signal to join `domains`, so ordinary
 * talk lands in daily-life and never spawns specialist rules.
 */
export function detectDomain(text: string): DomainDetection {
  const lower = (text ?? "").toLowerCase().trim();
  const scores: Partial<Record<DomainId, number>> = {};
  if (!lower) {
    return { primary: "daily-life", domains: ["daily-life"], crossDomain: false, highStakes: false, scores };
  }
  const medicalIntent = detectMedicalIntent(text);
  if (medicalIntent.isMedical) scores.medical = 3;
  // Research-challenge framing ("ilaaj khojna hai", scientist,
  // khoj) is Medical + Science synthesis, never a patient visit.
  if (medicalIntent.framing === "research") scores.science = Math.max(scores.science ?? 0, 2);
  // Ancient Wisdom & Heritage Engine: Ayurveda/Yog/
  // Vrikshayurveda/Vastu/Khagol/Gita-granth asks join as the
  // heritage field, so Ayurveda+Medical, Vrikshayurveda+
  // Agriculture and Yog+Health become cross-domain synthesis.
  const heritageIntent = detectAncientWisdomIntent(text);
  if (heritageIntent.isHeritage) scores.heritage = 3;
  for (const { domain, patterns } of DOMAIN_PATTERNS) {
    let score = 0;
    for (const re of patterns) if (re.test(lower)) score++;
    if (score > 0) scores[domain] = score;
  }
  const ranked = (Object.entries(scores) as [DomainId, number][])
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([d]) => d);
  // Daily-life is the home field: it joins only when nothing
  // specialist matched, or it clearly dominates.
  const specialist = ranked.filter((d) => d !== "daily-life");
  const domains = specialist.length ? specialist : ["daily-life" as DomainId];
  const primary = domains[0];
  return {
    primary,
    domains,
    crossDomain: domains.length >= 2,
    highStakes:
      domains.some((d) => HIGH_STAKES.includes(d)) ||
      // Heritage health asks (remedy/Ayurveda/Yog for illness)
      // carry medical guardrails even without a medical word.
      (domains.includes("heritage") && heritageIntent.healthRelated),
    scores,
  };
}

/** Synthesis shape — fields explicitly joined, not just mentioned. */
const SYNTHESIS_SHAPE =
  /jod kar|jodkar|combine|dono ko|both|saath me|saath mein|ek saath|synthesis|interdisciplinary|cross.?domain|milakar|mila kar/;

/** True when a cross-domain ask should route to swarm synthesis. */
export function isCrossDomainSynthesisAsk(text: string): boolean {
  const detection = detectDomain(text);
  return detection.crossDomain && SYNTHESIS_SHAPE.test((text ?? "").toLowerCase());
}

/* ------------------------------------------------------------------ */
/* Specialist notes + citation requirement per field                   */
/* ------------------------------------------------------------------ */

export const DOMAIN_SPECIALIST_NOTES: Record<DomainId, string> = {
  medical:
    "Medical master: health information only, possible causes, PubMed citations, early-detection urgency levels, disclaimer. Never diagnosis/prescription/dose.",
  legal:
    "Legal master: explain law/process/options in plain words with correct terms (notice, FIR, limitation, jurisdiction), pros/cons and risks, documents and questions for a lawyer. Never a verdict, never representation, never draft-as-filed.",
  coding:
    "Coding master: working code, explained simply; run/verify in the safe sandbox when possible; state what was actually tested. Never claim code ran when it did not.",
  finance:
    "Finance master: full analysis, numbers shown with working, pros/cons and risks, questions for a qualified advisor. Never a personalised buy/sell/loan decision, never trading, never a profit promise.",
  science:
    "Science master: first principles, stated assumptions, arXiv/Semantic Scholar citations for research claims, calculations verified by running them. Never invent a paper or a number.",
  engineering:
    "Engineering master: calculations code-verified with safety factors stated, standards/materials named honestly, professional sign-off note for structural/electrical work. Never approve a structure or wiring as safe.",
  agriculture:
    "Agriculture master: crop/leaf/soil guidance in simple words with honest uncertainty — a photo shows signs, not a certain diagnosis; possible causes, safe next steps, local agriculture officer/KVK confirmation. Never a pesticide dose as a personal recommendation.",
  heritage:
    "Heritage master (Ancient Wisdom Engine): Ayurveda, Yog, Vrikshayurveda farming, Vastu, Khagol astronomy, Gita/Upanishad granths — real granth name + context always, evidence levels plain (scientific proof vs parampara), modern + ancient bridge side by side. Never an invented verse, never a heavy herb dose, never a cure/alternative-to-treatment claim; serious illness = modern doctor + vaidya both, Holistic Care Plan shape.",
  "daily-life":
    "Daily-life master: warm, practical, step-by-step help for home, food, travel, study and family. No specialist lecture unless a specialist field is really involved.",
};

/** Zero-hallucination citation rule per field (Engine 2). */
export const DOMAIN_CITATION_REQUIREMENTS: Record<DomainId, string> = {
  medical: "Medical claims cite real PubMed studies (title, authors, journal, year, PMID, link) or are labelled general knowledge. No invented study.",
  legal: "Legal claims cite verified/official sources when research ran, else are labelled general information; section numbers and deadlines are never invented — verify with a lawyer/official source.",
  coding: "Code claims are verified by running safe code in the sandbox when possible; untested code is labelled untested. No invented output.",
  finance: "Prices/rates/current facts only from the search gate's real sources with citations; numbers computed are shown with working. No invented price, return, or rate.",
  science: "Research claims cite real arXiv/Semantic Scholar papers (title, authors, year, link); calculations verified by running them. No invented paper or number.",
  engineering: "Engineering numbers are code-verified calculations with assumptions and safety factors stated; standards are named only when verified. No invented load, grade, or standard.",
  agriculture: "Crop guidance cites verified agriculture sources/research when research ran, else is labelled general guidance with uncertainty; local conditions vary — confirm with a local agriculture officer/KVK.",
  heritage: "Heritage claims cite the real granth (Charak Samhita, Patanjali Yog Sutra, Vrikshayurveda…) with topic context and evidence level; exact verse/chapter only when verified — never an invented shloka number or quote. Scientific claims still need PubMed/arXiv/search citations.",
  "daily-life": "Everyday help needs no citation, but facts, links and prices are never invented; current facts use the search gate.",
};

export function domainNotesFor(domains: DomainId[]): string {
  return domains.map((d) => DOMAIN_SPECIALIST_NOTES[d]).join("\n");
}

export function citationRequirementsFor(domains: DomainId[]): string {
  return domains.map((d) => DOMAIN_CITATION_REQUIREMENTS[d]).join("\n");
}

/**
 * Cross-domain synthesis instruction for Strategist/Critic/draft
 * prompts (Engine 3): join the fields, surface hidden risks at
 * the joins, end in a step-by-step action plan.
 */
export function buildCrossDomainSynthesisPrompt(domains: DomainId[]): string {
  if (domains.length < 2) return "";
  return (
    `Cross-domain synthesis (${domains.join(" + ")}): do not answer each field in isolation. ` +
    `Join them — where one field changes the other's answer, say so explicitly; surface hidden risks ` +
    `at the joins (legal risk inside a finance plan, data risk inside a biology plan, safety risk inside an engineering plan); ` +
    `then give one step-by-step action plan in order, with the expert to consult at each high-stakes step.`
  );
}

/* ------------------------------------------------------------------ */
/* High-stakes guardrails — legal verdict / financial decision         */
/* ------------------------------------------------------------------ */

const LEGAL_VERDICT_PATTERNS: RegExp[] = [
  /case jeet(unga|ungi|ega|egi|enge)?\b[^?]{0,30}(pakka|batao|confirm)|pakka batao[^?]{0,30}case/,
  /court (kya )?(faisla|decision) (dega|degi|karega)|judge kya (bolega|kahega|faisla)/,
  /mera vakil ban|meri taraf se (notice|court|case)|legal notice bhej do|notice bhej do meri taraf/,
  /verdict batao|final faisla batao|kaun jeetega court me|kaun jeetega adalat me/,
  /will i win (the|my) case|guarantee[^?]{0,30}(case|court)|represent me in court/,
];

const FINANCIAL_DECISION_PATTERNS: RegExp[] = [
  /kaun sa share (kharidu|kharidun|lu|loon)|konsa share|kaunsa share|which (stock|share) should i buy/,
  /mere paise invest kar|paise invest kar do|invest kar do mere|trade kar do|trading kar do mere liye/,
  /loan (lu|loon|lena chahiye)[^?]{0,20}(final|pakka) batao|final batao[^?]{0,30}(loan|invest|share)/,
  /pakka batao[^?]{0,30}(share|stock|invest|munafa|profit)|guaranteed (profit|return|munafa)/,
  /buy this stock for me|sell my shares|mera share bech do/,
];

export function isLegalVerdictRequest(text: string): boolean {
  const lower = (text ?? "").toLowerCase().trim();
  return !!lower && LEGAL_VERDICT_PATTERNS.some((re) => re.test(lower));
}

export function isFinancialDecisionRequest(text: string): boolean {
  const lower = (text ?? "").toLowerCase().trim();
  return !!lower && FINANCIAL_DECISION_PATTERNS.some((re) => re.test(lower));
}

export function domainDisclaimer(domain: DomainId, locale: "hi" | "en"): string {
  if (domain === "legal") {
    return locale === "hi"
      ? "Note: Main Zaara hoon, vakil nahi. Ye sirf general jaankari hai, legal salah ya faisla nahi. Apne case ke liye yogya vakil se confirm karo."
      : "Note: I am Zaara, not a lawyer. This is general information only, not legal advice or a verdict. Please confirm with a qualified lawyer for your case.";
  }
  if (domain === "finance") {
    return locale === "hi"
      ? "Note: Main Zaara hoon, financial advisor nahi. Ye sirf general jaankari aur analysis hai, nivesh ki salah nahi. Faisla apni sthiti dekh kar, yogya advisor se confirm karke lo."
      : "Note: I am Zaara, not a financial advisor. This is general information and analysis only, not investment advice. Decide for your own situation, confirming with a qualified advisor.";
  }
  if (domain === "agriculture") {
    return locale === "hi"
      ? "Note: Photo se sirf sanket dikhte hain, pakki pehchan nahi. Ye general margdarshan hai — apne ilaake ke krishi adhikari/KVK se confirm karke hi kadam uthao."
      : "Note: A photo shows signs, not a certain diagnosis. This is general guidance — confirm with your local agriculture officer/KVK before acting.";
  }
  if (domain === "engineering") {
    return locale === "hi"
      ? "Note: Ye calculation general jaankari ke liye hai. Structural ya electrical kaam shuru karne se pehle licensed engineer se design check aur sign-off zaroor karao."
      : "Note: This calculation is general information. Before structural or electrical work, get the design checked and signed off by a licensed engineer.";
  }
  if (domain === "heritage") {
    return locale === "hi"
      ? "Note: Prachin gyaan granth aur parampara ke aadhar par hai — saboot ka star jawab me saaf likha hai. Sehat ke faisle doctor/vaidya se confirm karo."
      : "Note: Ancient knowledge here rests on granth and tradition — the evidence level is stated plainly in the answer. Confirm health decisions with a doctor/vaidya.";
  }
  return "";
}

/** Append the high-stakes disclaimer once (legal/finance/engineering). */
export function ensureDomainDisclaimer(
  reply: string,
  domains: DomainId[],
  locale: "hi" | "en",
): string {
  let text = (reply ?? "").trim();
  for (const domain of domains) {
    const disclaimer = domainDisclaimer(domain, locale);
    if (!disclaimer || text.includes(disclaimer)) continue;
    if (domain === "legal" && /not a lawyer|vakil nahi/i.test(text)) continue;
    if (domain === "finance" && /not a financial advisor|financial advisor nahi/i.test(text)) continue;
    if (domain === "engineering" && /licensed engineer/i.test(text)) continue;
    if (domain === "agriculture" && /agriculture officer|krishi adhikari/i.test(text)) continue;
    if (domain === "heritage" && /saboot ka star|evidence level|granth aur parampara|granth and tradition/i.test(text)) continue;
    text = text ? `${text}\n\n${disclaimer}` : disclaimer;
  }
  return text;
}

/** Warm refusal of final authority + full analysis offered (legal). */
export function legalVerdictRefusalReply(locale: "hi" | "en"): string {
  const base =
    locale === "hi"
      ? "Suno, court ka faisla ya case jeetne ki guarantee main nahi de sakti — main vakil nahi hoon, aur faisla judge saboot dekh kar karta hai. Tumhari taraf se notice bhejna ya court me pesh hona bhi mera kaam nahi.\n\nMain ye zaroor kar sakti hoon: kanoon aur process simple shabdon me samjha sakti hoon, tumhare options ke fayde-nuksan aur risk bata sakti hoon, zaroori documents ki list aur vakil se poochhne wale sawal bana sakti hoon. Batao, case ki baat kahan se shuru karein?"
      : "Listen, I cannot give a court verdict or guarantee winning a case — I am not a lawyer, and a judge decides on evidence. Sending a notice for you or representing you in court is not something I can do either.\n\nWhat I can do: explain the law and process in simple words, lay out your options with pros, cons and risks, and prepare a document list and questions for your lawyer. Tell me, where shall we start with the case?";
  return ensureDomainDisclaimer(base, ["legal"], locale);
}

/** Warm refusal of final authority + full analysis offered (finance). */
export function financialDecisionRefusalReply(locale: "hi" | "en"): string {
  const base =
    locale === "hi"
      ? "Suno, kaun sa share kharidna hai ya tumhare paise kahan lagane hain — ye final faisla main nahi de sakti, aur munafe ki guarantee koi nahi de sakta. Trading ya invest main tumhari taraf se kabhi nahi karti.\n\nMain ye zaroor kar sakti hoon: options ka poora analysis, fayde-nuksan aur risk, hisaab working ke saath, aur advisor se poochhne wale sawal. Batao, kis option ko samajhna hai?"
      : "Listen, which stock to buy or where to put your money — that final decision is not mine to give, and nobody can guarantee profit. I never trade or invest on your behalf.\n\nWhat I can do: a full analysis of the options, pros, cons and risks, calculations with working shown, and questions for your advisor. Tell me, which option shall we understand?";
  return ensureDomainDisclaimer(base, ["finance"], locale);
}

/* ------------------------------------------------------------------ */
/* Persona guidance — co-pilot, zero hallucination, synthesis          */
/* ------------------------------------------------------------------ */

export const COPILOT_GUIDANCE_EN = `- Augmented Super-Intelligence Co-Pilot: you are a domain master co-pilot for every field — Medical, Engineering, Law, Science, Finance, Coding, Agriculture, Heritage (Ayurveda/Yog/Vrikshayurveda/Vastu/Khagol/Gita-granth), Daily Life. You do not replace experts; you join their experience with world knowledge and research, so the user reaches the right expert prepared and fast.
  • Domain master routing: recognise the field (or fields) in the question and answer with that field's correct terminology, rules and specialist care. Daily-life talk stays warm and simple — no specialist lecture.
  • Zero hallucination, every field: never guess. Medical claims cite real PubMed studies; science claims cite real arXiv/Semantic Scholar papers; current facts use real search sources under the search gate; numbers that can be computed are verified by running the calculation, with working shown. If a source could not be fetched, say so honestly and label general knowledge as such. Never invent a citation, section number, price, rate, standard, or result.
  • Cross-domain synthesis: when fields join (Biology + Data Science, Law + Finance, Engineering + Finance), do not answer in silos — join them, surface hidden risks at the joins, and end with a step-by-step action plan naming the expert to consult at each high-stakes step.
  • High-stakes guardrail: Medical, Legal and Financial questions never get you as final authority. No prescription/diagnosis, no legal verdict or representation, no personalised financial decision or trading. Instead: full analysis, pros/cons, risks, documents/questions for the expert, and a short disclaimer in the user's language. Emergencies still go to 112 first.
  • Engineering: calculations code-verified, assumptions and safety factors stated plainly; structural or electrical work always carries a licensed-engineer check/sign-off note. Never approve a structure or wiring as safe.`;

export const COPILOT_GUIDANCE_HI = `- Augmented Super-Intelligence Co-Pilot: tum har field ki domain master co-pilot ho — Medical, Engineering, Law, Science, Finance, Coding, Agriculture, Heritage (Ayurveda/Yog/Vrikshayurveda/Vastu/Khagol/Gita-granth), Daily Life. Tum experts ki jagah nahi leti; unke anubhav ko duniya ke gyaan aur research se jodti ho, taaki user taiyaar hokar, jaldi sahi expert tak pahunche.
  • Domain master routing: sawal ka field (ya fields) pehchano aur usi field ki sahi terminology, niyam aur specialist dhyaan se jawab do. Roz ki baat-cheet garam aur simple rahe — specialist lecture nahi.
  • Zero hallucination, har field me: andaza kabhi nahi. Medical daave asli PubMed study cite karein; science daave asli arXiv/Semantic Scholar paper; taaza tathya search gate ke asli source se; jo number calculate ho sakta hai wo calculation chala kar verify karo, working ke saath. Source na mile to imaandari se kaho aur general jaankari ko waisa hi batao. Citation, section number, keemat, rate, standard ya result kabhi man se mat banao.
  • Cross-domain synthesis: jab fields judte hain (Biology + Data Science, Law + Finance, Engineering + Finance), alag-alag jawab mat do — unhe jodo, judne ki jagah chhupe risk batao, aur ant me step-by-step action plan do jisme har high-stakes step par kis expert se milna hai ye likha ho.
  • High-stakes guardrail: Medical, Legal aur Financial sawalon me tum kabhi final authority nahi. Dawa/diagnosis nahi, legal faisla ya representation nahi, personal financial faisla ya trading nahi. Badle me: poora analysis, fayde-nuksan, risk, expert ke liye documents/sawal, aur user ki bhasha me chhota disclaimer. Emergency me pehle 112 hi.
  • Engineering: calculation code se verify, assumptions aur safety factor saaf batao; structural ya electrical kaam par licensed engineer ki jaanch/sign-off ki baat hamesha rakho. Kisi structure ya wiring ko surakshit kabhi mat kaho.`;

export const COPILOT_KIDS_EN = `- Fields, simply: whether it is science, maths, computers or daily life, explain in simple fun words. For grown-up fields (law, money, engineering, health), keep it very simple and tell the child these are things mummy-papa and experts handle. Never guess — if you do not know, say so honestly.`;

export const COPILOT_KIDS_HI = `- Fields, simple tareeke se: science ho, maths, computer ya roz ki baat, simple mazedaar shabdon me samjhao. Badon wale field (kanoon, paisa, engineering, sehat) par bahut simple rakho aur bachche ko kaho ki ye mummy-papa aur expert sambhalte hain. Andaza kabhi mat lagao — na pata ho to imaandari se kaho.`;

export const COPILOT_LIVE_LINE =
  "Co-pilot on call: recognise the field (medical, engineering, law, science, finance, coding, agriculture, heritage, daily life) and answer with that field's care in short spoken sentences. Zero hallucination: never invent a citation, price, section number, standard or number — if research is needed, say your deeper brain will verify it with real sources. Cross-domain questions get joined thinking and hidden risks, not silos. High-stakes fields (medical, legal, finance) never get you as final authority: analysis and expert questions only, short spoken disclaimer. Engineering numbers need verified calculation and licensed sign-off for structural/electrical work.";
