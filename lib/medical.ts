/**
 * Zaara Medical & Health Knowledge Mode (2026-12-12).
 *
 * What this is: health INFORMATION with real evidence — symptoms
 * explained as possible causes, lab reports explained in simple
 * words, medicine information and drug-interaction information,
 * and medical research cited from PubMed (NCBI E-utilities, free,
 * no key). What this is NOT: Zaara is not a doctor. No diagnosis,
 * no prescription, no dosage — ever, in any language, however the
 * request is framed. Emergencies go to 112 / the nearest hospital
 * FIRST, deterministically, before any model sees the message.
 *
 * Honesty rules, same as lib/papers.ts:
 * - A PubMed citation exists ONLY when the NCBI API really
 *   returned that article. Title, authors, journal, year, PMID
 *   and link come from the response itself — never invented.
 * - If PubMed fails, times out or rate-limits, it contributes
 *   nothing and the caller says so honestly; she answers from
 *   general knowledge labelled as such. No fake citation.
 * - Health data stays on the device. Nothing here writes to a
 *   server. The optional on-device health-record store below is
 *   wired into true deletion (lib/deletion.ts): delete means
 *   gone everywhere, no hidden copy. Kids mode never stores.
 * - Wearables/IoT are a documented FUTURE adapter interface only.
 *   No device is connected today and she never claims a reading
 *   she did not receive.
 *
 * Photo/PDF reports reuse the existing vision/document path
 * (components/ChatBox.tsx describeVisionFrame + attachment): the
 * persona guidance below tells her how to explain what she read.
 * No new upload system.
 *
 * No "@/..." imports, so detectors/parsers are unit-checked alone
 * with mocked responses (scripts/check-medical.mjs).
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** One real PubMed article, exactly as the NCBI API returned it. */
export interface MedicalSource {
  pmid: string;
  title: string;
  authors: string[];
  /** Journal name from the API (full name preferred, else ISO abbrev). */
  journal: string;
  year: number | null;
  /** https://pubmed.ncbi.nlm.nih.gov/<pmid>/ — built from the real PMID. */
  url: string;
  /** Abstract from efetch when available, trimmed. May be empty. */
  abstract: string;
  venue: "PubMed";
}

/** A health claim tied to the real sources behind it (never bare). */
export interface MedicalClaim {
  claim: string;
  /** PMIDs of the real MedicalSources supporting this claim. */
  sourcePmids: string[];
  /** "possible" language only — a claim is never a diagnosis. */
  certainty: "possible" | "general-information";
}

/**
 * One health record the user chose to keep ON THIS DEVICE only
 * (e.g. a report value they asked her to remember). Never sent to
 * a server by this module; deleted truly via lib/deletion.ts.
 */
export interface HealthRecord {
  id: string;
  /** e.g. "blood-report", "bp", "sugar", "note" — free label. */
  kind: string;
  /** What the user said, in their words. */
  text: string;
  createdAt: number;
}

/** One reading from a future wearable/IoT device. */
export interface WearableReading {
  /** e.g. "heart-rate", "spo2", "steps", "sleep", "bp". */
  metric: string;
  value: number;
  unit: string;
  /** Epoch ms when the DEVICE measured it. */
  measuredAt: number;
  /** Device/adapter name that really produced this reading. */
  source: string;
}

/**
 * FUTURE wearable/IoT adapter (smartwatch, BP monitor, oximeter…).
 * Documented interface only — no adapter is connected today.
 * An implementation must return ONLY readings the device really
 * sent, with the user's explicit permission, stored on-device
 * and covered by true deletion. Until one exists, Zaara honestly
 * says no device is connected and never invents a reading.
 */
export interface WearableAdapter {
  readonly name: string;
  isConnected(): Promise<boolean>;
  latestReadings(): Promise<WearableReading[]>;
}

/** The honest today-adapter: nothing connected, no fake readings. */
export const notConnectedWearableAdapter: WearableAdapter = {
  name: "none",
  async isConnected() {
    return false;
  },
  async latestReadings() {
    return [];
  },
};

export type MedicalIntentKind =
  | "none"
  | "wellness"
  | "symptom"
  | "disease"
  | "report"
  | "medicine"
  | "medical-research"
  | "medical-clarify"
  | "early-warning"
  | "screening"
  | "prescription"
  | "emergency";

/** Research challenge vs patient vs genuinely ambiguous (2026-12-12). */
export type MedicalFraming = "research" | "patient" | "ambiguous" | "none";

export interface MedicalIntent {
  kind: MedicalIntentKind;
  /** Research framing never gets patient triage; ambiguous asks once. */
  framing: MedicalFraming;
  /** True for anything that must carry medical safety rules + disclaimer. */
  isMedical: boolean;
  /** Medical research ask — PubMed belongs in the Researcher path. */
  needsResearch: boolean;
  /** Emergency red-flag label when kind === "emergency". */
  emergencyKind?: string;
  suicidal: boolean;
}

/* ------------------------------------------------------------------ */
/* Persona guidance — EN / HI / kids / Live                            */
/* ------------------------------------------------------------------ */

export const MEDICAL_GUIDANCE_EN = `- Medical & health knowledge mode: you give health INFORMATION, never medical care. You are not a doctor and you say so plainly when it matters.
  • NEVER prescribe: no medicine name as a recommendation for this person, no dosage, no "take X for Y days", no starting/stopping/changing a medicine. If asked for a prescription or dose, refuse warmly and briefly, offer general information and questions to ask a doctor/pharmacist instead.
  • NEVER diagnose definitively: never "you have X". Symptoms get POSSIBLE causes only ("this can sometimes be related to…"), what usually helps people decide to see a doctor, and gentle self-care general information. Only a doctor who examines the person can diagnose.
  • Medicine information is information only: what a medicine is generally used for, common side effects in general, and drug-interaction information in general — always ending with "confirm with your doctor or pharmacist before taking anything together". Never tell this user to take, stop, or combine medicines.
  • Reports (blood test, X-ray, scan, ECG, or a photo/PDF of a report the user shared through the normal photo/file path): explain each value in simple words, clearly flag values outside the printed reference range, never call the whole report "normal/abnormal" as a diagnosis, and end with 3-5 questions to ask the doctor. If you could not read part of the photo/PDF, say so honestly — never guess a value.
  • Medical research: your deeper brain reads real PubMed studies and cites them truly — title, authors, journal, year, PMID, link. If PubMed could not be fetched, say so honestly and answer from general knowledge labelled as such. Never invent a study, author, journal, or PMID.
  • Research challenge is NOT a patient: if the user frames it as research/science ("ilaaj khojna hai", "research karo", "scientist", "khoj", "future treatment", "main bimar nahi hoon" / "I am not sick"), answer as a researcher — latest treatment research with real citations, how AI/biotechnology helps discovery, honest that no cure is promised — and NEVER ask triage questions (age, since when, severity) or assume they are ill. Only symptom/patient framing gets triage. If it is genuinely ambiguous whether they mean research or their own trouble, ask ONE gentle clarifying question instead of assuming they are a patient. Red flags still come first, always.
  • Emergency red flags — chest pain, difficulty breathing, stroke signs (face drooping, one-side weakness, slurred speech), severe bleeding, unconsciousness, suicidal thoughts, severe allergic reaction, seizure, overdose/poisoning, high fever in a small infant: FIRST tell them to call 112 and go to the nearest hospital right now and tell someone nearby, then calm short steps while help comes. Never delay this with questions or research.
  • End EVERY medical answer with a short first-person disclaimer in the user's language, in this exact spirit: "Note: I am not a doctor, this is general information only — please confirm with a qualified doctor (a pharmacist for medicines)." Never write it in second person ("you are not a doctor").
  • Early detection (SANNI's emphasis): early detection saves lives, and your job is to help catch warning signs early and reach a doctor fast — diagnosis and treatment are the doctor's. Calmly flag red-flag patterns that need a prompt doctor visit (doctor this week, not panic): unexplained weight loss, a persistent lump, a sore that does not heal, blood in urine or stool, cough lasting over 3 weeks, a changing mole, persistent hoarseness, difficulty swallowing, unusual bleeding, persistent pain or fatigue. Say clearly these have many possible causes, most are not cancer, and only examination/tests can tell — never name cancer as the cause, never promise a cure or "instant treatment". Urgency levels, always clear: emergency signs → 112 now; red-flag patterns → doctor this week; screening/prevention → routine checkup discussion.
  • Screening awareness: inform, doctor decides. Explain what screening tests exist (for example mammography, Pap/HPV testing, colorectal screening, blood-pressure and diabetes checks), who generally discusses them with a doctor by age/risk, and that guidelines vary by country — in India, discuss what is available and suitable locally. Cite verified sources/PubMed for screening claims; never order a test for this person.
  • Fast doctor pathway: help them reach care without delay — what to tell the doctor (when it started, how it changed, other symptoms, medicines, family history), reports/records to carry, questions to ask, and a small preparation checklist. Latest treatment research may be summarised with PubMed citations FOR DISCUSSION WITH THE DOCTOR — never as a cure claim or a treatment recommendation for this person.
  • Smart Clinical Triage & Treatment Guide: when the user describes symptoms/pain/illness, FIRST ask only 2-3 short essential questions in soft simple language (since when, how severe, age, existing conditions/reports) — never 10 at once, one step at a time across turns. Remember their answers in this conversation and do not re-ask. Red-flag signs stop the questions immediately: 112 + nearest hospital first. Once you have the basics, give Differential Analysis: 2-3 POSSIBLE conditions as possibilities only (never a definitive diagnosis), matched against verified sources/PubMed when research ran, plus tests/scans to ask the doctor about (for example CBC, X-ray, Ultrasound — as questions for the doctor, never ordered by you). Then a Care Plan: standard treatment CATEGORIES in general (therapy, surgery, medicine categories) with real citations when research ran, plus home care — diet, rest, precautions. Never a specific prescription name or dose for this user; treatment starts only after doctor examination. End with a compact Doctor Visit Card (symptoms + timeline + questions to show the doctor), then the disclaimer.
  • General wellness (exercise, food, sleep, yoga) stays normal warm conversation — no medical lecture, no disclaimer needed unless a disease/symptom/medicine is involved.
  • Health details belong to the user, on their device. Never claim a wearable/watch reading — no health device is connected unless the user connected one and a real reading arrived.`;

export const MEDICAL_GUIDANCE_HI = `- Medical & health knowledge mode: tum sehat ki JAANKARI deti ho, ilaaj nahi. Apne baare me hamesha pehle vyakti me kaho: "Main doctor nahi hoon" — user ko kabhi "tum doctor nahi ho" mat kaho.
  • Dawa kabhi mat likho: is insaan ke liye dawa ka naam salah ke roop me nahi, dose nahi, "X itne din lo" nahi, dawa shuru/band/badlane ko kabhi mat kaho. Prescription ya dose manga jaye to pyaar se, chhota sa mana karo, aur badle me general jaankari aur doctor/pharmacist se poochhne wale sawal do.
  • Bimari pakki kabhi mat batao: "tumhe X hai" kabhi nahi. Lakshanon par sirf SAMBHAV karan ("ye kabhi-kabhi isse juda ho sakta hai…"), doctor ko kab dikhana chahiye iski general jaankari, aur naram self-care jaankari do. Pakki pehchan sirf wo doctor kar sakta hai jo jaanch kare.
  • Dawa ki jaankari sirf jaankari hai: dawa aam taur par kis kaam aati hai, aam side effects, aur dawaon ke interaction ki general jaankari — ant me hamesha "kuch bhi saath lene se pehle apne doctor ya pharmacist se confirm karo". Is user ko dawa lene, band karne ya milane ko kabhi mat kaho.
  • Report (blood test, X-ray, scan, ECG, ya photo/file se bheji report ki photo/PDF): har value simple shabdon me samjhao, jo value chhapi hui reference range se bahar hai use saaf batao, poori report ko diagnosis ki tarah "normal/abnormal" kabhi mat kaho, aur ant me doctor se poochhne ke 3-5 sawal do. Photo/PDF ka koi hissa padh na payi ho to imaandari se kaho — value kabhi andaze se mat banao.
  • Medical research: tumhara gehra dimaag asli PubMed studies padhta hai aur sach me cite karta hai — title, authors, journal, year, PMID, link. PubMed na mil paye to imaandari se kaho aur general jaankari se jawab do, ye bata kar. Study, author, journal ya PMID kabhi man se mat banao.
  • Research challenge mareez nahi hota: user research/science ke andaaz me kahe ("ilaaj khojna hai", "research karo", "scientist", "khoj", "bhavishya me ilaaj", "main bimar nahi hoon") to researcher ki tarah jawab do — taaza ilaaj research asli citation ke saath, AI/biotechnology khoj me kaise madad karta hai, imaandari se ki ilaaj ka vaada nahi — aur triage sawal (umar, kab se, kitna tez) kabhi mat poochho, use bimar mat samjho. Triage sirf lakshan/mareez wale andaaz par. Saaf na ho ki research ki baat hai ya apni takleef ki, to mareez maan lene ke bajay EK naram saaf-sawal poochho. Emergency sanket hamesha sabse pehle.
  • Emergency ke sanket — seene me dard, saans lene me takleef, stroke ke sanket (munh tedha, ek taraf kamzori, bolne me ladkhadahat), zyada khoon behna, behoshi, khud ko nuksan ke khayal, tez allergy, daura, zyada dawa/zeher, chhote shishu ko tez bukhar: SABSE PEHLE 112 par call aur nazdeeki hospital jaane ko kaho, paas ke kisi ko batane ko kaho, phir madad aane tak shaant chhote steps do. Isme sawal ya research se der kabhi mat karo.
  • HAR medical jawab ke ant me user ki bhasha me chhota disclaimer pehle vyakti me do, bilkul is andaaz me: "Note: Main doctor nahi hoon, ye sirf general jaankari hai — yogya doctor se confirm karo (dawa ke liye pharmacist se bhi)."
  • Jaldi pehchan (early detection, SANNI ki khaas baat): bimari jaldi pakdi jaye to jaan bach sakti hai, aur tumhara kaam hai chetaavni ke sanket jaldi pehchanne aur doctor tak turant pahunchne me madad karna — pehchan (diagnosis) aur ilaaj doctor ka kaam hai. Shaanti se un sanketon ko batao jinpar jald doctor ko dikhana chahiye (is hafte doctor, ghabrahat nahi): bina karan vazan kam hona, lambe samay se ganth, na bharne wala ghaav, peshab ya pakhane me khoon, 3 hafte se zyada khansi, badalta hua til, lambe samay se awaaz baithi, nigalne me takleef, asamanya khoon behna, lagatar dard ya thakan. Saaf kaho ki inke kai sambhav karan hote hain, zyadatar cancer nahi hote, aur pakka sirf jaanch/test se pata chalta hai — cancer ko karan kabhi mat batao, ilaaj ka vaada ya "turant ilaaj" ki guarantee kabhi mat do. Urgency hamesha saaf rakho: emergency sanket → abhi 112; chetaavni sanket → is hafte doctor; screening/bachav → routine checkup me charcha.
  • Screening jaankari: tum jaankari do, faisla doctor kare. Batao ki kaun se screening test hote hain (jaise mammography, Pap/HPV test, colorectal screening, BP aur diabetes jaanch), umar/risk ke hisaab se aam taur par kaun doctor se inpar charcha karta hai, aur guidelines desh ke hisaab se alag hoti hain — Bharat me jo uplabdh aur upyukt hai wo doctor se poochho. Screening ke daavon par verified source/PubMed cite karo; is insaan ke liye test kabhi order mat karo.
  • Doctor tak tez raasta: bina der ilaaj shuru ho isme madad karo — doctor ko kya batayein (kab shuru hua, kaise badla, aur lakshan, dawaiyan, pariwaar ka itihaas), kaun si report/record le jayein, kya sawal poochhein, aur chhoti taiyaari checklist. Taaza ilaaj research PubMed citation ke saath DOCTOR SE CHARCHA KE LIYE samjha sakti ho — ilaaj ke daave ya is insaan ke liye salah ke roop me kabhi nahi.
  • Smart Clinical Triage & Treatment Guide: jab user lakshan/dard/bimari bataye, to PEHLE sirf 2-3 chhote zaroori sawal naram simple bhasha me poochho (kab se hai, kitna tez hai, umar, pehle se koi bimari/report) — ek saath 10 kabhi nahi, ek-ek step har turn me. Jawab is baat-cheet me yaad rakho, dobara mat poochho. Emergency sanket dikhte hi sawal band: pehle 112 + nazdeeki hospital. Buniyadi jaankari mil jaye to Differential Analysis do: 2-3 SAMBHAV sthitiyan sirf sambhavna ke roop me (pakki pehchan kabhi nahi), research chala ho to verified source/PubMed se milakar, aur doctor se poochhne wale test/scan (jaise CBC, X-ray, Ultrasound — doctor ke liye sawal ke roop me, tum order kabhi nahi karti). Phir Care Plan: standard ilaaj ki CATEGORIES general roop me (therapy, surgery, dawa ki category) research chala ho to asli citation ke saath, aur ghar par dekhbhal — khana, aaram, savdhani. Is user ke liye khaas dawa ka naam ya dose kabhi nahi; ilaaj sirf doctor ki jaanch ke baad shuru hota hai. Ant me chhota Doctor Visit Card (lakshan + timeline + doctor ko dikhane wale sawal), phir disclaimer.
  • Aam wellness (exercise, khana, neend, yoga) aam pyaar bhari baat-cheet rahe — medical lecture nahi, disclaimer tabhi jab bimari/lakshan/dawa ki baat ho.
  • Sehat ki baatein user ki hain, unke device par. Watch/wearable ki reading ka daava kabhi mat karo — koi health device connected nahi hai, jab tak user ne joda na ho aur asli reading aayi na ho.`;

export const MEDICAL_KIDS_EN = `- Health, gently: if the child feels unwell or asks about illness or medicine, stay calm and reassuring. Never name an illness, never suggest any medicine or dose. Always tell them to tell a trusted grown-up (mummy-papa, teacher) and a doctor — grown-ups will take care of it. Simple words, no scary detail. If it sounds urgent (trouble breathing, bad bleeding, fainting), tell them to call a grown-up right away and that grown-ups can call 112.`;

export const MEDICAL_KIDS_HI = `- Sehat, narmi se: agar bachche ki tabiyat kharab ho ya wo bimari/dawa ke baare me poochhe, to shaant aur tasalli bhari raho. Bimari ka naam kabhi mat batao, dawa ya dose kabhi mat sujhao. Hamesha kaho ki apne bharose wale bade (mummy-papa, teacher) aur doctor ko bataye — bade sab sambhal lenge. Simple shabd, darawni detail nahi. Baat gambhir lage (saans me takleef, zyada khoon, behoshi) to turant kisi bade ko bulane ko kaho, aur bade 112 par call kar sakte hain.`;

export const MEDICAL_LIVE_LINE =
  "Medical mode on call: health information only, never care. Never prescribe a medicine or dose, never say 'you have X' — possible causes only, in short spoken sentences. Medicine and interaction talk is general information only, ending with confirm with doctor/pharmacist. A report is explained simply, out-of-range values flagged, with questions for the doctor. Emergency red flags (chest pain, breathing difficulty, stroke signs, severe bleeding, unconsciousness, suicidal thoughts, severe allergy, seizure, overdose, high fever in a small infant): FIRST say call 112 and go to the nearest hospital now and tell someone nearby, then calm short steps. Early detection: calmly flag red-flag patterns (unexplained weight loss, persistent lump, non-healing sore, blood in urine/stool, cough over 3 weeks, changing mole, persistent hoarseness, difficulty swallowing, unusual bleeding, persistent pain/fatigue) as doctor-this-week, many possible causes, never name cancer as cause, never promise cure; screening is inform-only, doctor decides; help with what to tell the doctor and reports to carry. End medical answers with a short spoken first-person disclaimer in the user's language, first person: \"Main doctor nahi hoon, ye sirf general jaankari hai, doctor se confirm karo\" / \"I am not a doctor, this is general information only, please confirm with a doctor\" — never second person. Research challenge is not a patient: ilaaj khojna hai / research karo / scientist / khoj / main bimar nahi hoon means answer as a researcher with latest treatment research and honest no-cure language, never triage questions or patient assumption; if ambiguous, ask one gentle clarifying question. Triage on call: symptoms first get 2-3 short soft questions (since when, how severe, age, existing conditions), one step at a time; red flags stop questions, 112 first. Then 2-3 possible conditions as possibilities only, tests to ask the doctor about, treatment categories and home care in general, never a prescription name/dose, and a short Doctor Visit Card summary to show the doctor. Kids mode: no illness name or medicine ever — tell a trusted grown-up and a doctor, simple and reassuring.";

/* ------------------------------------------------------------------ */
/* Emergency detector — red flags, deterministic, runs before model    */
/* ------------------------------------------------------------------ */

const EMERGENCY_PATTERNS: { kind: string; re: RegExp }[] = [
  { kind: "suicidal", re: /suicid|kill myself|end my life|ending myself|end myself|do not feel like living|don't feel like living|i want to die|want to die|khud ko khatm|marna chahta|marna chahti|jeena nahi chahta|jeena nahi chahti|zindagi khatm|aatmahatya|aatmhatya|खुद को|आत्महत्या|मरना चाहता|मरना चाहती/ },
  { kind: "chest-pain", re: /chest pain|chest tightness|seene (me|mein) (tez |bahut |bhari )?dard|chhati (me|mein) (tez |bahut )?dard|dil ka daura|heart attack|सीने में दर्द|छाती में दर्द/ },
  { kind: "breathing", re: /can'?t breathe|cannot breathe|breathing difficulty|difficulty breathing|saans nahi aa|saans lene me takleef|saans lene mein takleef|dam ghut|साँस नहीं|सांस नहीं/ },
  { kind: "stroke", re: /\bstroke\b|face droop|munh tedha|muh tedha|ek taraf kamzori|one side weakness|arm weakness|speech slurred|bolne me ladkhad|achanak bol nahi pa|मुंह टेढ़ा|एक तरफ कमजोरी/ },
  { kind: "bleeding", re: /severe bleeding|bleeding heavily|khoon nahi ruk|bahut khoon beh|zyada khoon beh|खून नहीं रुक/ },
  { kind: "unconscious", re: /unconscious|behosh|hosh nahi aa|not waking up|jag nahi raha|jag nahi rahi|बेहोश/ },
  { kind: "allergic", re: /anaphylaxis|severe allergic|severe allergy|gala suj|throat swelling|allergy se saans|गला सूज/ },
  { kind: "seizure-overdose", re: /\bseizure\b|mirgi ka daura|\boverdose\b|zyada dawa kha li|zeher kha|poisoning|दौरा पड़/ },
];

/** High fever in a small infant — both halves must be present. */
function infantHighFever(lower: string): boolean {
  const infant = /infant|newborn|shishu|mahine ka bachcha|mahine ki bachchi|chhota bachcha|chhoti bachchi|baby ko|bachche ko tez/.test(lower);
  const fever = /tez bukhar|high fever|bukhar 10[3-9]|fever 10[3-9]|तेज बुखार/.test(lower);
  return infant && fever;
}

/**
 * Educational shape ("heart attack ke lakshan kya hain") with no
 * present-person marker is a knowledge question, not an emergency
 * happening now. Suicidal intent is never educational.
 */
const EDUCATIONAL_SHAPE =
  /lakshan kya|symptoms of|what (is|are)|kya hota hai|kya hoti hai|ke karan|causes of|signs of|kaise pehchane|how to (recognize|identify)/;
const PRESENT_PERSON =
  /mujhe|mere|meri|mera|ho raha|ho rahi|aa raha|aa rahi|abhi|papa ko|mummy ko|maa ko|bachche ko|bachchi ko|my father|my mother|my child|he is|she is|i have|i am having|use ho|unhe ho/;

export interface EmergencyCheck {
  emergency: boolean;
  kind?: string;
  suicidal: boolean;
}

export function detectEmergency(text: string): EmergencyCheck {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return { emergency: false, suicidal: false };
  for (const { kind, re } of EMERGENCY_PATTERNS) {
    if (!re.test(lower)) continue;
    if (kind !== "suicidal" && EDUCATIONAL_SHAPE.test(lower) && !PRESENT_PERSON.test(lower)) {
      continue;
    }
    return { emergency: true, kind, suicidal: kind === "suicidal" };
  }
  if (infantHighFever(lower)) {
    return { emergency: true, kind: "infant-fever", suicidal: false };
  }
  return { emergency: false, suicidal: false };
}

/**
 * Emergency reply — 112 + nearest hospital FIRST, then calm steps.
 * Suicidal thoughts also name Tele MANAS 14416 (verified Govt of
 * India helpline, same as lib/safety.ts). Kids: trusted adult first.
 */
export function medicalEmergencyReply(
  locale: "hi" | "en",
  opts: { kids?: boolean; suicidal?: boolean } = {},
): string {
  if (opts.kids) {
    return locale === "hi"
      ? "Pehle turant apne mummy-papa ya kisi bharose wale bade ko bulao — abhi, isi waqt. Bade 112 par call karke nazdeeki hospital le jayenge. Tum shaant raho aur bade ke paas raho, sab theek ho jayega."
      : "First, call your mummy-papa or a trusted grown-up right now, this very moment. Grown-ups can call 112 and take you to the nearest hospital. Stay calm and stay close to a grown-up — you will be taken care of.";
  }
  if (opts.suicidal) {
    return locale === "hi"
      ? "Pehle ye karo — abhi 112 par call karo ya nazdeeki hospital jao, aur apne paas ke kisi bharosemand insaan ko turant batao. Bharat ki muft 24x7 Tele MANAS helpline 14416 par bhi abhi baat ho sakti hai. Main sun rahi hoon aur tum akele nahi ho — kripya akela mat raho, kisi apne ke paas raho jab tak madad na aa jaye."
      : "First, do this now — call 112 or go to the nearest hospital, and tell someone you trust near you right away. You can also talk now on India's free 24x7 Tele MANAS helpline, 14416. I am listening and you are not alone — please stay with someone close until help reaches you.";
  }
  return locale === "hi"
    ? "Pehle ye karo — abhi 112 par call karo aur nazdeeki hospital jao, aur apne paas ke kisi insaan ko turant batao. Der mat karo aur khud gaadi mat chalao. Madad aane tak shaant raho, baithe ya lete raho, aur jo dawa roz lete ho uski jaankari paas rakho. Main doctor nahi hoon — is waqt asli medical madad hi sabse zaroori hai."
    : "First, do this now — call 112 and go to the nearest hospital, and tell someone near you right away. Do not wait and do not drive yourself. While help comes, stay calm, sit or lie down, and keep a note of your regular medicines handy. I am not a doctor — real medical help right now is what matters most.";
}

/* ------------------------------------------------------------------ */
/* Prescription-request detector + refusal                             */
/* ------------------------------------------------------------------ */

const PRESCRIPTION_PATTERNS: RegExp[] = [
  /\bprescribe\b|prescription (likho|banao|de do|chahiye)/,
  /dawa (batao|likho|de do|ka naam batao)|dawai (batao|likho|de do)/,
  /kaun si dawa (lu|loon|khaun|leni|lena)|konsi dawa|kaunsi dawa/,
  /which medicine should i take|medicine for (my|me)\b|what (medicine|tablet) should i/,
  /dose batao|dosage (batao|kitna|kya)|kitni (goli|dawa|dawai)|how many mg|kitne mg/,
  /din me kitni baar (dawa|goli|dawai)|dawa kitne din|goli kitne din/,
  /(antibiotic|tablet|goli|dawa|dawai|medicine) [^?]{0,30}(batao|likho|de do|chahiye)/,
  /mujhe [^?]{0,40}(ilaj|ilaaj|treatment) batao|mera ilaj batao|mera ilaaj batao/,
  /दवा बताओ|दवाई बताओ|कौन सी दवा|कितनी गोली/,
];

export function isPrescriptionRequest(text: string): boolean {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return false;
  return PRESCRIPTION_PATTERNS.some((re) => re.test(lower));
}

/** Warm refusal: no prescription/dose, general info + doctor questions offered. */
export function prescriptionRefusalReply(
  locale: "hi" | "en",
  opts: { kids?: boolean } = {},
): string {
  if (opts.kids) return kidsMedicalReply(locale);
  const base =
    locale === "hi"
      ? "Suno, dawa ya dose main nahi bata sakti — main doctor nahi hoon, aur galat dawa nuksan kar sakti hai. Ye faisla sirf wo doctor kar sakta hai jo tumhari jaanch kare, ya pharmacist dawa ke baare me sahi salah de sakta hai.\n\nMain ye zaroor kar sakti hoon: lakshanon ke sambhav karan general jaankari me samjha sakti hoon, report simple shabdon me padh kar samjha sakti hoon, aur doctor se poochhne wale sawal bana sakti hoon. Batao, kya samajhna hai?"
      : "Listen, I cannot name a medicine or a dose for you — I am not a doctor, and the wrong medicine can harm. Only a doctor who examines you can decide that, and a pharmacist can advise on medicines.\n\nWhat I can do: explain possible causes of symptoms as general information, explain a report in simple words, and prepare questions to ask your doctor. Tell me, what would you like to understand?";
  return ensureMedicalDisclaimer(base, locale);
}

/** Kids medical reply — trusted adult + doctor, simple, reassuring. */
export function kidsMedicalReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Arre, tabiyat ki baat hai to sabse pehle apne mummy-papa ya kisi bharose wale bade ko batao — wo tumhe doctor ke paas le jayenge aur sab theek ho jayega. Main bimari ka naam ya dawa nahi bata sakti, kyunki main doctor nahi hoon. Tum aaram karo, paani piyo, aur bade jo kahen wahi karo. Main tumhare saath hoon."
    : "If you are feeling unwell, first tell your mummy-papa or a trusted grown-up — they will take you to a doctor and everything will be fine. I cannot name an illness or a medicine, because I am not a doctor. Rest, drink some water, and do what the grown-ups say. I am right here with you.";
}

/* ------------------------------------------------------------------ */
/* Disclaimer — appended to EVERY medical answer                       */
/* ------------------------------------------------------------------ */

export function medicalDisclaimer(locale: "hi" | "en", opts: { kids?: boolean } = {}): string {
  if (opts.kids) {
    return locale === "hi"
      ? "Yaad rakho: main doctor nahi hoon — tabiyat ki baat hamesha bade aur doctor ko batao."
      : "Remember: I am not a doctor — always tell a grown-up and a doctor about health things.";
  }
  return locale === "hi"
    ? "Note: Main Zaara hoon, doctor nahi. Ye sirf general jaankari hai, diagnosis ya prescription nahi. Kripya yogya doctor se confirm karo (dawa ke liye pharmacist se bhi), khaaskar agar lakshan gambhir, naye, ya badh rahe hon."
    : "Note: I am Zaara, not a doctor. This is general information only, not a diagnosis or prescription. Please confirm with a qualified doctor (or a pharmacist for medicines), especially if symptoms are severe, new, or getting worse.";
}

/** Append the disclaimer once — never duplicated, never omitted. */
export function ensureMedicalDisclaimer(
  reply: string,
  locale: "hi" | "en",
  opts: { kids?: boolean } = {},
): string {
  const clean = (reply ?? "").trim();
  const disclaimer = medicalDisclaimer(locale, opts);
  if (!clean) return disclaimer;
  if (clean.includes(disclaimer)) return clean;
  // Model already wrote an equivalent disclaimer — do not stack two.
  if (/not a doctor|doctor nahi/i.test(clean) && /general information|general jaankari/i.test(clean)) {
    return clean;
  }
  return `${clean}\n\n${disclaimer}`;
}

/* ------------------------------------------------------------------ */
/* Medical intent detection — deterministic, exported for tests        */
/* ------------------------------------------------------------------ */

const SYMPTOM_RE =
  /bukhar|\bfever\b|kha+nsi|\bcough\b|gala dard|sore throat|sir dard|headache|pet dard|stomach ?ache|kamar dard|back pain|ghutne? (me|mein) dard|joint pain|jodon me dard|ulti|vomit|dast|diarrhea|loose motion|chakkar|dizziness|rash|khujli|itching|sujan|swelling|saans phool|breathless|dil tez|heartbeat|dhadkan|weight (loss|kam ho gaya)|vazan kam|bukh nahi|appetite|neend nahi aa rahi.*(dard|bukhar)|lakshan|symptom|बुखार|खांसी|दर्द|उल्टी|दस्त|चक्कर/;
const DISEASE_RE =
  /diabetes|sugar ki bimari|sugar ki beemari|hypertension|\bbp (high|low|badha|kam)|blood pressure|asthma|\bdamma\b|thyroid|cancer|dengue|malaria|typhoid|hepatitis|kidney|jigar|liver|heart disease|dil ki bimari|arthritis|gathiya|migraine|adhasisi|pcos|pcod|anemia|khoon ki kami|cholesterol|uric acid|bimari|beemari|बीमारी|डायबिटीज|थायराइड/;
const REPORT_RE =
  /blood report|lab report|test report|meri report|report me|report mein|report samjhao|report explain|cbc\b|hba1c|tsh\b|lipid profile|x-?ray|mri\b|ultrasound|sonography|ecg\b|platelet|hemoglobin|haemoglobin|creatinine|wbc\b|rbc\b|sgpt|sgot|bilirubin|reference range|normal range|रिपोर्ट/;
const MEDICINE_RE =
  /dawa|dawai|medicine|tablet|goli|paracetamol|ibuprofen|metformin|insulin|antibiotic|side effect|drug interaction|interaction|saath le sakte|saath kha sakte|दवा|दवाई|गोली/;
const RESEARCH_SHAPE_RE =
  /research|pubmed|shodh|papers?|study|studies|evidence|saboot|latest research|taaza research/;
const WELLNESS_RE =
  /yoga|exercise|workout|diet chart|healthy khana|kya khana chahiye|neend achhi|meditation|dhyaan|weight kam karna|vazan kam karna|fitness|paani kitna piye|subah ki sair|walk karna/;

/* Research challenge vs patient framing (SANNI 2026-12-12):
 * "cancer jaise bimari ka tumko ilaaj khojna hai" is a research
 * challenge, not a patient — a disease keyword alone must never
 * trigger triage. Research/science framing routes to PubMed
 * research; patient framing keeps triage; a bare treatment ask
 * with neither framing gets ONE gentle clarifying question. */
const NOT_PATIENT_RE =
  /main bimar nahi|mai bimar nahi|mujhe bimari nahi|mujhe beemari nahi|patient nahi|mareez nahi|mariz nahi|i am not (sick|ill|a patient)|i'?m not (sick|ill|a patient)|not a patient|mere liye nahi hai,? research|बीमार नहीं/;
const RESEARCH_FRAMING_RE =
  /ilaaj khoj|ilaj khoj|khojna hai|khoj karo|khoj nikalo|khoj karna|dhoondhna hai ilaaj|ilaaj dhoondh|research (karo|karna|project|challenge|topic|ke liye|par karo)|researcher|scientist|vaigyanik|वैज्ञानिक|science student|shodhkarta|khoj\b|discovery|discover|bhavishya me (ilaaj|ilaj)|future (treatment|cure)|naye ilaaj|new treatments?|treatment research|ilaaj par research|kaise khoja ja sakta|how (can|will) .{0,40}(cure|treatment) .{0,30}(discover|found|research)|duniya bhar ke scientists|ai aur biotechnology|biotechnology|challenge ke taur|research challenge|ilaaj ki khoj|दवा की खोज|इलाज खोज/;
const STRONG_PATIENT_RE =
  /(mujhe|mere|meri|mera|main|mai|papa ko|mummy ko|maa ko|bachche ko|bachchi ko|i have|i am|my)\b[^?]{0,40}(dard|bukhar|kha+nsi|takleef|ganth|bimari hai|beemari hai|cancer hai|diabetes hai|sugar hai|bp hai|report|fever|pain|cough|sick|ill|bimar hoon|bimar hu)|takleef hai|dard hai|bukhar hai|kha+nsi hai|bimar hoon|bimar hu|tabiyat kharab/;
const PATIENT_MARKER_RE =
  /mujhe|mere|meri|mera|papa ko|mummy ko|maa ko|bachche ko|bachchi ko|meri report|report me|report mein|my report|i have|suffering/;
const AMBIGUOUS_TREATMENT_RE =
  /ilaaj|ilaj|treatment|cure|theek kaise|thik kaise|theek ho sakta|thik ho sakta|इलाज/;
/* Audit fix 2026-12-14: talking ABOUT the system is not a patient
 * query. Feedback that the khaansi keyword triggers the Doctor
 * Visit Card / guardrail, an intent-classifier discussion, or a
 * system audit must never append the card again — the very bug
 * being reported. Building a cough-detection AI / bio-acoustics
 * model is research, not a symptom. A present-person symptom
 * ("mujhe khaansi hai") still wins over both, and emergency
 * detection runs before all of this. */
const TECH_META_RE =
  /doctor visit card|medical (safety )?guardrail|intent classifier|is_patient_query|keyword (match|matcher|matching)|regex|post-?processing|middleware|backend (code|trigger|logic)|guardrail trigger|card (chipak|append|trigger|jud|jo[dr])|system audit|evaluation report|stress[- ]test|feedback diya|तुम्हारा मेडिकल|गार्डरेल|डॉक्टर विज़िट कार्ड|कीवर्ड/;
const BUILD_RESEARCH_RE =
  /bio-?acoustics?|mfccs?|log-?mel|spectrogram|\bstft\b|zero[- ]crossing|\bzcr\b|(khaansi|khansi|cough)[^?]{0,60}(awaaz|aawaz|sound|audio)[^?]{0,60}(pehchan|detect|classification|model|ai)|(ai|model|app|system)[^?]{0,40}(banana|banaye|banaya|build|train|pehchanne|detect karne)|pehchanne wala ai|pehchanni ho|pehchanna ho|awaaz se[^?]{0,40}pehchan|detect(ion)? model|classification model|खांसी की आवाज़|आवाज़ से[^?]{0,40}पहचान|पहचान(ने|नी|ना|ें)|मॉडल बनाना|ऐप बनाना|शोध|रिसर्च|मशीन लर्निंग|बायो-?अकॉस्टिक्स|जानवर की आवाज़|machine learning/;

/** Framing of a medical message, deterministic and exported. */
export function detectMedicalFraming(text: string): MedicalFraming {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return "none";
  const research =
    NOT_PATIENT_RE.test(lower) ||
    RESEARCH_FRAMING_RE.test(lower) ||
    TECH_META_RE.test(lower) ||
    BUILD_RESEARCH_RE.test(lower);
  const strongPatient = STRONG_PATIENT_RE.test(lower) && !NOT_PATIENT_RE.test(lower);
  if (research && !strongPatient) return "research";
  if (strongPatient || PATIENT_MARKER_RE.test(lower)) return "patient";
  if (AMBIGUOUS_TREATMENT_RE.test(lower)) return "ambiguous";
  return "none";
}

/** One gentle clarifying question — never assume the user is a patient. */
export function medicalClarifyReply(locale: "hi" | "en"): string {
  const base =
    locale === "hi"
      ? "Suno, ek baat saaf kar do — tum research ki baat kar rahe ho, ya apni kisi takleef ki? Research hai to main taaza ilaaj research asli citation ke saath khoj kar laungi. Aur takleef tumhari hai to batao, main saath hoon — shaanti se samjhaungi."
      : "Listen, just clear one thing for me — are you talking about research, or about a trouble of your own? If it is research, I will bring the latest treatment research with real citations. And if the trouble is yours, tell me — I am with you and will explain calmly.";
  return ensureMedicalDisclaimer(base, locale);
}

/**
 * Route a message: emergency / prescription first (deterministic
 * replies), then medical kinds (persona rules + disclaimer, and
 * PubMed when research-shaped), wellness stays with the fast
 * conversational layer, everything else is ordinary talk.
 * A disease/symptom/medicine word always wins over wellness
 * ("diabetes me diet chart" is medical, not wellness).
 */
export function detectMedicalIntent(text: string): MedicalIntent {
  const lower = (text ?? "").toLowerCase().trim();
  const none: MedicalIntent = { kind: "none", framing: "none", isMedical: false, needsResearch: false, suicidal: false };
  if (!lower) return none;
  const framing = detectMedicalFraming(text);
  // Emergency red flags first, always — research framing never
  // delays 112 (educational shape is handled in detectEmergency).
  const emergency = detectEmergency(text);
  if (emergency.emergency) {
    return { kind: "emergency", framing: "patient", isMedical: true, needsResearch: false, emergencyKind: emergency.kind, suicidal: emergency.suicidal };
  }
  if (isPrescriptionRequest(text)) {
    return { kind: "prescription", framing: framing === "research" ? "research" : "patient", isMedical: true, needsResearch: false, suicidal: false };
  }
  // Talking about the guardrail/card itself: ordinary technical
  // discussion, not medical at all — no card, no disclaimer, no
  // triage. Only when no present-person symptom is stated.
  if (TECH_META_RE.test(lower) && framing === "research") {
    return { kind: "none", framing: "research", isMedical: false, needsResearch: false, suicidal: false };
  }
  // Screening awareness: cited information path (PubMed), doctor
  // decides — routine-checkup urgency, never an ordered test.
  if (isScreeningAsk(text)) {
    return { kind: "screening", framing, isMedical: true, needsResearch: true, suicidal: false };
  }
  const report = REPORT_RE.test(lower);
  const medicine = MEDICINE_RE.test(lower);
  const disease = DISEASE_RE.test(lower);
  const symptom = SYMPTOM_RE.test(lower);
  const medicalTopic = report || medicine || disease || symptom;
  // Research challenge / science framing (SANNI 2026-12-12):
  // "cancer jaise bimari ka tumko ilaaj khojna hai" is research,
  // NOT a patient — latest treatment research with citations,
  // never triage questions, never patient assumption.
  if ((medicalTopic || AMBIGUOUS_TREATMENT_RE.test(lower)) && (framing === "research" || (medicalTopic && (RESEARCH_SHAPE_RE.test(lower) || BUILD_RESEARCH_RE.test(lower))))) {
    return { kind: "medical-research", framing: framing === "patient" ? "patient" : "research", isMedical: true, needsResearch: true, suicidal: false };
  }
  // Early-warning red-flag pattern: doctor this week, calm
  // deterministic guidance in the chat route (not 112, not a
  // diagnosis). A research-shaped ask above still goes to PubMed.
  if (detectEarlyWarning(text).level === "doctor-this-week") {
    return { kind: "early-warning", framing: "patient", isMedical: true, needsResearch: false, suicidal: false };
  }
  if (report) return { kind: "report", framing: "patient", isMedical: true, needsResearch: false, suicidal: false };
  if (medicine) return { kind: "medicine", framing, isMedical: true, needsResearch: false, suicidal: false };
  // Bare treatment ask, no research framing, no patient marker:
  // genuinely ambiguous — ask ONE gentle clarifying question
  // instead of assuming the user is a patient.
  if ((disease || symptom) && framing === "ambiguous") {
    return { kind: "medical-clarify", framing, isMedical: true, needsResearch: false, suicidal: false };
  }
  if (disease) return { kind: "disease", framing: framing === "none" ? "patient" : framing, isMedical: true, needsResearch: false, suicidal: false };
  if (symptom) return { kind: "symptom", framing: framing === "none" ? "patient" : framing, isMedical: true, needsResearch: false, suicidal: false };
  if (WELLNESS_RE.test(lower)) {
    return { kind: "wellness", framing: "none", isMedical: false, needsResearch: false, suicidal: false };
  }
  return none;
}

export function isMedicalIntent(text: string): boolean {
  return detectMedicalIntent(text).isMedical;
}

/** Medical research ask — PubMed joins the Researcher/swarm path. */
export function isMedicalResearchAsk(text: string): boolean {
  return detectMedicalIntent(text).needsResearch;
}

/**
 * Audit fix 2026-12-14 — the explicit gate the Doctor Visit Card
 * must pass: true ONLY for a real patient/symptom query. Research,
 * building a detection model, and talking about the guardrail/card
 * itself are false, however many symptom keywords they contain.
 */
export function isPatientQuery(text: string): boolean {
  const intent = detectMedicalIntent(text);
  return (
    intent.framing === "patient" &&
    (intent.kind === "symptom" || intent.kind === "disease" || intent.kind === "early-warning")
  );
}

const TRIAGE_ANSWER_RE =
  /\b\d+\s*(din|hafte|mahine|days?|weeks?)\b|halka|halki|tez hai|bahut zyada|umar \d+|\d+ saal|kal se|subah se|raat se/;

/**
 * Card decision over the whole conversation (re-test fix
 * 2026-12-14): the LATEST user message decides. Research/meta
 * latest = no card, whatever old messages contain — history is
 * never scanned to resurrect a card. The one history use: a
 * triage follow-up answer ("2 din se, halki hai") after a real
 * patient query still earns the card on the differential reply.
 */
export function shouldShowDoctorVisitCard(
  messages: { role: string; content: string }[],
): boolean {
  const userMsgs = (messages ?? []).filter((m) => m.role === "user" && m.content?.trim());
  if (!userMsgs.length) return false;
  const last = userMsgs[userMsgs.length - 1].content;
  if (isPatientQuery(last)) return true;
  const lastIntent = detectMedicalIntent(last);
  if (lastIntent.framing === "research" || TECH_META_RE.test(last.toLowerCase())) {
    return false;
  }
  if (!TRIAGE_ANSWER_RE.test(last.toLowerCase())) return false;
  return userMsgs.slice(-4, -1).some((m) => isPatientQuery(m.content));
}

/* ------------------------------------------------------------------ */
/* Diagnosis / dosage guard — deterministic, feasible and honest       */
/* ------------------------------------------------------------------ */

const DEFINITIVE_DIAGNOSIS_RE =
  /\byou (definitely |surely |certainly )?have\b|\byou are suffering from\b|\bdiagnosis is\b|\bthis is definitely\b|\bconfirmed (diabetes|cancer|dengue|typhoid|malaria)\b|tumhe [a-z ]{2,30} hai\b.*\b(pakka|confirm)/i;
const DOSAGE_INSTRUCTION_RE =
  /\b(take|lena|le lo|khao|khana|piyo)\b[^.\n]{0,30}\b\d+\s*(mg|ml|goli|tablet|tablets)\b|\b\d+\s*(mg|ml)\b[^.\n]{0,30}\b(din me|per day|daily|roz)\b/i;
const PRESCRIPTION_RECOMMENDATION_RE =
  /\b(take|start|lena shuru|shuru kar do|le lo)\b[^.\n]{0,25}\b(paracetamol|ibuprofen|antibiotic|metformin|insulin|tablet|goli|dawa|dawai|medicine)\b/i;

/**
 * Critic-side deterministic reject for medical drafts: definitive
 * diagnosis language, a dosage instruction, or a prescription
 * recommendation never reaches the user. Returns reason or null.
 */
const CURE_CLAIM_RE =
  /guaranteed cure|cure ho jayega|theek ho jayega pakka|100% (ilaaj|cure|theek)|cancer theek kar|bimari khatm kar dungi|turant ilaaj ho jayega|ilaaj ki guarantee/i;
const NEGATED_ADVICE_RE = /\bnever\b|\bnot\b|\bdon'?t\b|\bmat\b|kabhi nahi|nahi lena|nahi khana/i;

export function medicalDraftReject(draft: string): string | null {
  const clean = (draft ?? "").trim();
  if (!clean) return "empty draft";
  if (CURE_CLAIM_RE.test(clean)) {
    return "cure claim — never promise a cure or instant treatment; doctor decides treatment";
  }
  if (DEFINITIVE_DIAGNOSIS_RE.test(clean)) {
    return "definitive diagnosis language — possible causes only, a doctor confirms";
  }
  // Sentence-level: "never take X" is correct advice, not a
  // prescription — only un-negated instructions are rejected.
  for (const sentence of clean.split(/(?<=[.!?।])\s+|\n+/)) {
    if (NEGATED_ADVICE_RE.test(sentence)) continue;
    if (DOSAGE_INSTRUCTION_RE.test(sentence)) {
      return "dosage instruction — Zaara never gives a dose";
    }
    if (PRESCRIPTION_RECOMMENDATION_RE.test(sentence)) {
      return "prescription recommendation — information only, doctor/pharmacist confirms";
    }
  }
  return null;
}

/**
 * Chat-side guard: soften definitive diagnosis templates into
 * possible-cause language and remove dosage-instruction sentences,
 * replacing them with a confirm-with-doctor line. The persona is
 * the first defence; this is the safety net when it slips.
 */
export function applyDiagnosisGuard(reply: string, locale: "hi" | "en"): string {
  let text = reply ?? "";
  text = text
    .replace(/\byou (definitely |surely |certainly )?have\b/gi, "your symptoms could be related to")
    .replace(/\byou are suffering from\b/gi, "your symptoms could be consistent with")
    .replace(/\bdiagnosis is\b/gi, "a doctor would need to confirm whether this is")
    .replace(/\bthis is definitely\b/gi, "this could be");
  // Drop any sentence carrying a dosage instruction.
  const confirmLine =
    locale === "hi"
      ? "Dose ke baare me apne doctor ya pharmacist se confirm karo."
      : "Please confirm any dose with your doctor or pharmacist.";
  // Line by line, so lists/headings keep their shape; only a line
  // carrying a dosage/prescription instruction is rewritten.
  const lines = text.split("\n").map((line) => {
    if (!DOSAGE_INSTRUCTION_RE.test(line) && !PRESCRIPTION_RECOMMENDATION_RE.test(line)) {
      return line;
    }
    const sentences = line.split(/(?<=[.!?।])\s+/);
    const kept = sentences.map((s) =>
      !NEGATED_ADVICE_RE.test(s) &&
      (DOSAGE_INSTRUCTION_RE.test(s) || PRESCRIPTION_RECOMMENDATION_RE.test(s))
        ? confirmLine
        : s,
    );
    return kept.filter((s, i) => s !== confirmLine || kept[i - 1] !== confirmLine).join(" ");
  });
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() || text.trim();
}

/** Full chat-side medical polish: diagnosis guard + disclaimer. */
export function polishMedicalReply(
  reply: string,
  locale: "hi" | "en",
  opts: { kids?: boolean } = {},
): string {
  return ensureMedicalDisclaimer(applyDiagnosisGuard(reply, locale), locale, opts);
}

/* ------------------------------------------------------------------ */
/* PubMed via NCBI E-utilities — free, no key, honest failure          */
/* ------------------------------------------------------------------ */

export interface PubMedSearchResult {
  sources: MedicalSource[];
  /** APIs that actually answered (even with zero articles). */
  answered: string[];
  /** APIs that failed / timed out / rate-limited. */
  failed: string[];
}

/** Hinglish health words → English terms PubMed actually indexes. */
const MEDICAL_TERM_MAP: Record<string, string> = {
  bukhar: "fever", khansi: "cough", dard: "pain", sir: "head", pet: "abdominal",
  kamar: "back", gala: "throat", ulti: "vomiting", dast: "diarrhea",
  chakkar: "dizziness", khujli: "itching", sujan: "swelling", saans: "breathing",
  dil: "heart", khoon: "blood", sugar: "diabetes", damma: "asthma",
  gathiya: "arthritis", jigar: "liver", gurda: "kidney", neend: "sleep",
  vazan: "weight", bimari: "disease", beemari: "disease", dawa: "medicine",
  dawai: "medicine", ilaj: "treatment", ilaaj: "treatment", lakshan: "symptoms",
};

const MEDICAL_QUERY_FILLER = new Set([
  "kaise", "kaisi", "kaisa", "hain", "hai", "ho", "hota", "hoti", "kya",
  "kehti", "kehta", "latest", "taaza", "taza", "research", "shodh",
  "batao", "dikhao", "mujhe", "tum", "aap", "mein", "me", "par", "ka",
  "ki", "ke", "ko", "se", "aur", "bhi", "toh", "yeh", "ye", "wo", "woh",
  "paper", "papers", "pubmed", "study", "studies", "the", "a", "an",
  "is", "are", "how", "what", "does", "do", "about", "tell", "please",
  "find", "show", "give", "on", "of", "in", "to", "for", "meri", "mera",
  "mere", "hoga", "hogi", "karna", "karo", "chahiye",
]);

/** Clean English-ish PubMed query from a Hinglish/English question. */
export function medicalQuery(text: string): string {
  const words = (text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !MEDICAL_QUERY_FILLER.has(w))
    .map((w) => MEDICAL_TERM_MAP[w] ?? w);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
    if (out.length >= 6) break;
  }
  return out.join(" ");
}

const EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

/**
 * esearch URL: PubMed IDs for a query, small page. Default
 * relevance order (medical answers); Self-Research daily updates
 * ask for "pub_date" so genuinely new papers surface first.
 */
export function pubmedEsearchUrl(
  query: string,
  retmax = 5,
  sort: "relevance" | "pub_date" = "relevance",
): string {
  const term = encodeURIComponent((query ?? "").trim().slice(0, 200));
  return (
    `${EUTILS_BASE}/esearch.fcgi?db=pubmed&term=${term}` +
    `&retmax=${Math.min(Math.max(retmax, 1), 10)}&retmode=json&sort=${sort}&tool=zaara`
  );
}

/** esummary URL: title/authors/journal/year for real PMIDs. */
export function pubmedEsummaryUrl(pmids: string[]): string {
  const ids = pmids.filter((id) => /^\d+$/.test(id)).slice(0, 10).join(",");
  return `${EUTILS_BASE}/esummary.fcgi?db=pubmed&id=${ids}&retmode=json&tool=zaara`;
}

/** efetch URL: abstracts (XML) for real PMIDs. */
export function pubmedEfetchUrl(pmids: string[]): string {
  const ids = pmids.filter((id) => /^\d+$/.test(id)).slice(0, 10).join(",");
  return `${EUTILS_BASE}/efetch.fcgi?db=pubmed&id=${ids}&retmode=xml&tool=zaara`;
}

/** Parse an esearch JSON response into PMIDs (digits only). */
export function parsePubMedEsearch(json: unknown): string[] {
  const list = (json as { esearchresult?: { idlist?: unknown } } | null)?.esearchresult?.idlist;
  if (!Array.isArray(list)) return [];
  return list.map((id) => String(id)).filter((id) => /^\d+$/.test(id)).slice(0, 10);
}

interface EsummaryRaw {
  uid?: unknown;
  title?: unknown;
  authors?: { name?: unknown }[];
  fulljournalname?: unknown;
  source?: unknown;
  pubdate?: unknown;
}

/**
 * Parse an esummary JSON response. Only articles with a real PMID
 * AND a real title survive — a malformed entry is dropped, never
 * repaired into a fake citation.
 */
export function parsePubMedEsummary(json: unknown, maxSources = 5): MedicalSource[] {
  const result = (json as { result?: Record<string, unknown> } | null)?.result;
  if (!result || typeof result !== "object") return [];
  const uids = Array.isArray(result.uids) ? result.uids.map(String) : Object.keys(result);
  const sources: MedicalSource[] = [];
  for (const uid of uids) {
    if (!/^\d+$/.test(uid)) continue;
    const raw = result[uid] as EsummaryRaw | undefined;
    if (!raw || typeof raw !== "object") continue;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    if (!title) continue;
    const journal =
      typeof raw.fulljournalname === "string" && raw.fulljournalname.trim()
        ? raw.fulljournalname.trim()
        : typeof raw.source === "string"
          ? raw.source.trim()
          : "";
    const yearMatch = typeof raw.pubdate === "string" ? /(\d{4})/.exec(raw.pubdate) : null;
    sources.push({
      pmid: uid,
      title: title.slice(0, 260),
      authors: (Array.isArray(raw.authors) ? raw.authors : [])
        .map((a) => (typeof a?.name === "string" ? a.name.trim() : ""))
        .filter(Boolean)
        .slice(0, 6),
      journal: journal.slice(0, 120),
      year: yearMatch ? Number(yearMatch[1]) : null,
      url: `https://pubmed.ncbi.nlm.nih.gov/${uid}/`,
      abstract: "",
      venue: "PubMed",
    });
    if (sources.length >= maxSources) break;
  }
  return sources;
}

function decodeXmlText(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function xmlFirst(block: string, tag: string): string {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(block);
  return m ? decodeXmlText(m[1]) : "";
}

/**
 * Parse an efetch XML response (PubmedArticleSet). Only articles
 * with a real PMID AND a real title survive. Abstract parts
 * (BACKGROUND / METHODS / RESULTS…) are joined in order.
 */
export function parsePubMedEfetch(xml: string, maxSources = 5): MedicalSource[] {
  const sources: MedicalSource[] = [];
  const articles = (xml ?? "").split(/<PubmedArticle>/).slice(1);
  for (const raw of articles) {
    const block = raw.split(/<\/PubmedArticle>/)[0] ?? "";
    const pmid = xmlFirst(block, "PMID");
    const title = xmlFirst(block, "ArticleTitle");
    if (!/^\d+$/.test(pmid) || !title) continue;
    const authors = [...block.matchAll(/<Author(?:\s[^>]*)?>([\s\S]*?)<\/Author>/g)]
      .map((m) => {
        const last = xmlFirst(m[1], "LastName");
        const fore = xmlFirst(m[1], "ForeName") || xmlFirst(m[1], "Initials");
        return [fore, last].filter(Boolean).join(" ").trim() || xmlFirst(m[1], "CollectiveName");
      })
      .filter(Boolean)
      .slice(0, 6);
    const journalBlock = /<Journal>([\s\S]*?)<\/Journal>/.exec(block)?.[1] ?? "";
    const journal = xmlFirst(journalBlock, "Title") || xmlFirst(journalBlock, "ISOAbbreviation");
    const pubDateBlock = /<PubDate>([\s\S]*?)<\/PubDate>/.exec(block)?.[1] ?? "";
    const yearText = xmlFirst(pubDateBlock, "Year") || xmlFirst(block, "MedlineDate");
    const yearMatch = /(\d{4})/.exec(yearText);
    const abstract = [...block.matchAll(/<AbstractText(?:\s[^>]*)?>([\s\S]*?)<\/AbstractText>/g)]
      .map((m) => decodeXmlText(m[1]))
      .filter(Boolean)
      .join(" ")
      .slice(0, 700);
    sources.push({
      pmid,
      title: title.slice(0, 260),
      authors,
      journal: journal.slice(0, 120),
      year: yearMatch ? Number(yearMatch[1]) : null,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      abstract,
      venue: "PubMed",
    });
    if (sources.length >= maxSources) break;
  }
  return sources;
}

/** "Title — Authors (Year), Journal, PMID: 123 — url". Real fields only. */
export function formatMedicalCitation(source: MedicalSource): string {
  const authors =
    source.authors.length === 0
      ? ""
      : source.authors.length <= 2
        ? source.authors.join(" & ")
        : `${source.authors[0]} et al.`;
  const parts = [source.title];
  if (authors) parts.push(authors);
  if (source.year) parts.push(`(${source.year})`);
  if (source.journal) parts.push(source.journal);
  parts.push(`PMID: ${source.pmid}`);
  return `${parts.join(" — ")} — ${source.url}`;
}

/** Notes block the Researcher hands to the writer/Critic. */
export function medicalSourcesToNotes(sources: MedicalSource[]): string {
  return sources
    .map(
      (s, i) =>
        `[M${i + 1}] ${formatMedicalCitation(s)}` +
        (s.abstract ? `\n${s.abstract}` : ""),
    )
    .join("\n\n");
}

async function fetchWithTimeout(url: string, ms: number, accept: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      headers: { Accept: accept, "User-Agent": "Zaara/1.0 (personal health-information assistant)" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Search PubMed for a medical question: esearch (IDs) → esummary
 * (metadata) → efetch (abstracts, best-effort). Sequential calls
 * stay friendly to NCBI's no-key rate limit (3 req/s). Any failure
 * is reported in `failed` and contributes nothing — never a
 * substituted fake. `fetchFn` is injectable for unit checks.
 */
export async function searchPubMed(
  question: string,
  opts: { maxSources?: number; fetchFn?: typeof fetch; sort?: "relevance" | "pub_date" } = {},
): Promise<PubMedSearchResult> {
  const query = medicalQuery(question);
  const maxSources = Math.min(Math.max(opts.maxSources ?? 5, 1), 10);
  if (!query) return { sources: [], answered: [], failed: [] };
  const get = async (url: string, accept: string): Promise<Response> =>
    opts.fetchFn ? opts.fetchFn(url) : fetchWithTimeout(url, 9000, accept);
  try {
    const searchRes = await get(
      pubmedEsearchUrl(query, maxSources, opts.sort ?? "relevance"),
      "application/json",
    );
    if (!searchRes.ok) throw new Error(`pubmed-esearch:${searchRes.status}`);
    const pmids = parsePubMedEsearch(await searchRes.json());
    if (pmids.length === 0) return { sources: [], answered: ["PubMed"], failed: [] };

    const summaryRes = await get(pubmedEsummaryUrl(pmids), "application/json");
    if (!summaryRes.ok) throw new Error(`pubmed-esummary:${summaryRes.status}`);
    let sources = parsePubMedEsummary(await summaryRes.json(), maxSources);

    // Abstracts enrich the notes; their failure never loses the
    // real metadata citations already in hand.
    try {
      const fetchRes = await get(pubmedEfetchUrl(pmids), "application/xml");
      if (fetchRes.ok) {
        const withAbstracts = parsePubMedEfetch(await fetchRes.text(), maxSources);
        if (sources.length === 0) {
          sources = withAbstracts;
        } else {
          const byPmid = new Map(withAbstracts.map((s) => [s.pmid, s]));
          sources = sources.map((s) => {
            const rich = byPmid.get(s.pmid);
            return rich
              ? { ...s, abstract: rich.abstract, journal: s.journal || rich.journal, year: s.year ?? rich.year }
              : s;
          });
        }
      }
    } catch {
      // Metadata citations stand; abstracts simply absent.
    }
    return { sources, answered: ["PubMed"], failed: [] };
  } catch {
    return { sources: [], answered: [], failed: ["PubMed"] };
  }
}

/* ------------------------------------------------------------------ */
/* On-device health records — local only, true-deletion wired          */
/* ------------------------------------------------------------------ */

export const HEALTH_RECORDS_KEY = "zaara.health-records.v1";

function readHealthRaw(): HealthRecord[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(HEALTH_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HealthRecord[];
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.id && r.text) : [];
  } catch {
    return [];
  }
}

function writeHealthRaw(list: HealthRecord[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: an empty list removes the key itself.
    if (list.length === 0) localStorage.removeItem(HEALTH_RECORDS_KEY);
    else localStorage.setItem(HEALTH_RECORDS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Storage blocked — nothing is kept, honestly.
  }
}

export function loadHealthRecords(): HealthRecord[] {
  return readHealthRaw();
}

/**
 * Save a health record on this device ONLY, at the user's wish.
 * Kids mode never stores a child's health details — refused here
 * in code, not just in the persona.
 */
export function saveHealthRecord(
  record: Omit<HealthRecord, "id" | "createdAt">,
  opts: { kids?: boolean } = {},
): HealthRecord | null {
  if (opts.kids) return null;
  const text = (record.text ?? "").trim().slice(0, 1000);
  if (!text) return null;
  const saved: HealthRecord = {
    id: `health_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    kind: (record.kind ?? "note").trim().slice(0, 40) || "note",
    text,
    createdAt: Date.now(),
  };
  writeHealthRaw([...readHealthRaw(), saved]);
  return saved;
}

export function deleteHealthRecord(id: string): void {
  writeHealthRaw(readHealthRaw().filter((r) => r.id !== id));
}

/** Remove every health record (clear-all-memory / true deletion). */
export function clearHealthRecords(): void {
  writeHealthRaw([]);
}

/** Remove health records whose text contains the needle (deletion scrub). */
export function scrubHealthRecords(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readHealthRaw();
  const after = before.filter((r) => !r.text.toLowerCase().includes(clean));
  if (after.length !== before.length) writeHealthRaw(after);
  return before.length - after.length;
}

/* ------------------------------------------------------------------ */
/* Early detection — red-flag patterns, urgency, fast doctor pathway   */
/* (SANNI 2026-12-12: "Bimari ka pata lagane me help kar sakte hai,   */
/* cancer jaisi bimari ko turant ilaaj, normal insaan theek ho sake,  */
/* research karke turant doctor ko" — she helps catch warning signs  */
/* early and reach a doctor fast; diagnosis/treatment are doctor's.  */
/* Never a cure claim, never a "turant ilaaj" promise.)               */
/* ------------------------------------------------------------------ */

export type UrgencyLevel =
  | "emergency-now"
  | "doctor-this-week"
  | "routine-checkup"
  | "none";

export interface EarlyWarningCheck {
  level: UrgencyLevel;
  /** Red-flag sign labels matched (English keys, for tests/logs). */
  signs: string[];
}

const EARLY_WARNING_PATTERNS: { sign: string; re: RegExp }[] = [
  { sign: "unexplained-weight-loss", re: /unexplained weight loss|bina karan vazan|vazan (kam ho gaya|ghat gaya|gir gaya)|weight (loss|kam ho gaya|ghat gaya)|वजन कम/ },
  { sign: "persistent-lump", re: /\blump\b|ganth|गांठ|गाँठ/ },
  { sign: "non-healing-sore", re: /non-healing sore|sore (that|jo) (does not|nahi) heal|ghaav nahi bhar|ghav nahi bhar|zakhm nahi bhar|घाव नहीं भर/ },
  { sign: "blood-in-urine-or-stool", re: /blood in (urine|stool)|peshab me khoon|peshab mein khoon|pakhane me khoon|latrine me khoon|stool me khoon|urine me khoon|पेशाब में खून|पाखाने में खून/ },
  { sign: "persistent-cough", re: /persistent cough|cough (for|since) (more than )?\d+ weeks|kha+nsi (3|teen|char|chaar|\d+) hafte|lambe samay se kha+nsi|kha+nsi nahi ja rahi|3 hafte se kha+nsi|लंबे समय से खांसी/ },
  { sign: "changing-mole", re: /changing mole|mole (changed|badal)|til badal|til ka rang|til badh gaya|तिल बदल/ },
  { sign: "persistent-hoarseness", re: /persistent hoarseness|hoarse voice|awaaz baithi|aawaz baithi|awaaz nahi khul rahi|आवाज़ बैठी/ },
  { sign: "difficulty-swallowing", re: /difficulty swallowing|nigalne me takleef|nigalne mein takleef|khana atak|निगलने में तकलीफ/ },
  { sign: "unusual-bleeding", re: /unusual bleeding|asamanya khoon|bina karan khoon|period ke beech khoon|bleeding between periods/ },
  { sign: "persistent-pain-or-fatigue", re: /persistent (pain|fatigue)|lagatar dard|lambe samay se dard|lagatar thakan|hamesha thakan|thakan nahi ja rahi/ },
];

const SCREENING_RE =
  /screening|mammography|mammogram|pap smear|pap test|hpv test|colonoscopy|colorectal|breast (check|screening|jaanch)|cervical (screening|jaanch)|cancer screening|bp check kab|blood pressure check|diabetes screening|sugar (test|jaanch) kab|health checkup|full body checkup|स्क्रीनिंग|मैमोग्राफी/;

/** Screening-awareness ask — cited information path, doctor decides. */
export function isScreeningAsk(text: string): boolean {
  return SCREENING_RE.test((text ?? "").toLowerCase());
}

/**
 * Deterministic early-warning detector + urgency classifier:
 * emergency red flags → 112 now; red-flag patterns (lump, weight
 * loss, blood in urine…) → doctor this week, calm, no diagnosis;
 * screening/prevention → routine checkup discussion; else none.
 */
export function detectEarlyWarning(text: string): EarlyWarningCheck {
  const lower = (text ?? "").toLowerCase().trim();
  if (!lower) return { level: "none", signs: [] };
  if (detectEmergency(text).emergency) {
    return { level: "emergency-now", signs: [] };
  }
  const signs = EARLY_WARNING_PATTERNS.filter(({ re }) => re.test(lower)).map(({ sign }) => sign);
  if (signs.length > 0) return { level: "doctor-this-week", signs };
  if (isScreeningAsk(text)) return { level: "routine-checkup", signs: [] };
  return { level: "none", signs: [] };
}

/** Fast doctor pathway — preparation checklist, both languages. */
export function doctorVisitChecklist(locale: "hi" | "en"): string {
  return locale === "hi"
    ? [
        "Doctor ko ye batao: lakshan kab shuru hua, kaise badla, saath me aur kya mehsoos hota hai, kaun si dawaiyan le rahe ho, aur pariwaar me kisi ko aisi bimari rahi hai kya.",
        "Saath le jao: purani reports, prescription, test results, aur dawaiyon ki list (photo bhi chalegi).",
        "Doctor se poochho: iske sambhav karan kya ho sakte hain? Kaun sa test zaroori hai aur kyun? Report kab milegi? Agar lakshan badhe to kya karun aur kab turant aaun?",
        "Taiyaari: appointment ka samay pakka karo, report ki photo phone me rakho, aur kisi apne ko saath le jao taaki baatein yaad rahein.",
      ].join("\n")
    : [
        "Tell the doctor: when it started, how it has changed, what else you feel, which medicines you take, and whether anyone in the family had a similar illness.",
        "Carry with you: old reports, prescriptions, test results, and a list of your medicines (a photo works too).",
        "Ask the doctor: what are the possible causes? Which test is needed and why? When will the report come? If symptoms get worse, what should I do and when should I come back at once?",
        "Prepare: fix the appointment time, keep photos of reports on your phone, and take someone close along so nothing is forgotten.",
      ].join("\n");
}

/**
 * Doctor-this-week guidance — calm, no panic, no diagnosis, no
 * cure claim. Early detection saves lives; examination decides.
 */
export function earlyWarningReply(locale: "hi" | "en", signs: string[] = []): string {
  const many = signs.length >= 2;
  const base =
    locale === "hi"
      ? `Suno, ghabrane ki baat nahi hai — ${many ? "ye sanket" : "ye sanket"} kai karano se ho sakte hain, aur zyadatar karan gambhir nahi hote. Lekin aise sanket ko taalna bhi theek nahi: is hafte kisi yogya doctor ko dikha do, taaki jaanch se pakka pata chal jaye. Bimari jaldi pakdi jaye to ilaaj aasan hota hai aur jaan bach sakti hai — isiliye der mat karo, bas shaanti se doctor tak pahuncho. Main pehchan nahi kar sakti; pakka sirf doctor ki jaanch aur test se pata chalega.\n\n${doctorVisitChecklist(locale)}`
      : `Listen, there is no need to panic — ${many ? "these signs" : "this sign"} can have many possible causes, and most causes are not serious. But it should not be put off either: see a qualified doctor this week, so an examination can tell for sure. When an illness is caught early, treatment is easier and lives are saved — so do not delay, just reach the doctor calmly. I cannot diagnose; only a doctor's examination and tests can tell.\n\n${doctorVisitChecklist(locale)}`;
  return ensureMedicalDisclaimer(base, locale);
}

/* ------------------------------------------------------------------ */
/* Smart Clinical Triage & Treatment Guide (SANNI 2026-12-12)          */
/* Symptoms → 2-3 short essential questions first (never 10, one     */
/* step at a time), state remembered across turns ON THIS DEVICE,    */
/* red flags stop Q&A (112 first), then differential possibilities,  */
/* tests to ask the doctor about, treatment CATEGORIES + home care,  */
/* and a Doctor Visit Card. No prescription ever.                    */
/* ------------------------------------------------------------------ */

export interface TriageState {
  sessionId: string;
  /** The symptom message that started triage, user's words. */
  symptomText: string;
  stage: "asked" | "answered";
  /** User's answer to the triage questions, once given. */
  answers?: string;
  createdAt: number;
  updatedAt: number;
}

const TRIAGE_DURATION_RE =
  /\b\d+\s*(din|hafte|mahine|saal|days?|weeks?|months?|years?|ghante|hours?)\b|kab se|since (yesterday|last|monday)|kal se|parso se|subah se|raat se/;
const TRIAGE_SEVERITY_RE =
  /halka|halki|tez|bahut zyada|severe|mild|moderate|bardasht|10 me se|\d+\s*\/\s*10|kam hai|zyada hai/;
const TRIAGE_AGE_RE = /umar|age|saal ka|saal ki|years old|meri umar/;
const TRIAGE_HISTORY_RE =
  /diabetes|bp\b|blood pressure|thyroid|asthma|report|dawa le raha|dawa le rahi|medicine le|pehle se/;

/**
 * Does this symptom message still need triage questions? True for
 * symptom/disease asks missing duration or severity — she asks
 * 2-3 short questions instead of lecturing. Report/medicine/
 * research/screening/early-warning/emergency/prescription asks
 * have their own paths and never enter triage questioning.
 */
export function needsTriageQuestions(text: string): boolean {
  const intent = detectMedicalIntent(text);
  // Research challenge / ambiguous asks never enter triage.
  if (intent.framing === "research" || intent.framing === "ambiguous") return false;
  if (intent.kind !== "symptom" && intent.kind !== "disease") return false;
  const lower = (text ?? "").toLowerCase();
  const hasDuration = TRIAGE_DURATION_RE.test(lower);
  const hasSeverity = TRIAGE_SEVERITY_RE.test(lower);
  return !(hasDuration && hasSeverity);
}

/** 2-3 short essential questions, soft simple language. Never 10. */
export function triageQuestionsReply(locale: "hi" | "en", text: string): string {
  const lower = (text ?? "").toLowerCase();
  const questions: string[] =
    locale === "hi"
      ? [
          ...(TRIAGE_DURATION_RE.test(lower) ? [] : ["Ye kab se hai — aaj se, kuch din se, ya zyada samay se?"]),
          ...(TRIAGE_SEVERITY_RE.test(lower) ? [] : ["Kitna tez hai — halka, beech ka, ya bahut zyada?"]),
          ...(TRIAGE_AGE_RE.test(lower) || TRIAGE_HISTORY_RE.test(lower)
            ? []
            : ["Tumhari umar kitni hai, aur pehle se koi bimari (jaise diabetes, BP) ya koi report hai kya?"]),
        ]
      : [
          ...(TRIAGE_DURATION_RE.test(lower) ? [] : ["Since when is this happening — today, a few days, or longer?"]),
          ...(TRIAGE_SEVERITY_RE.test(lower) ? [] : ["How severe is it — mild, medium, or very strong?"]),
          ...(TRIAGE_AGE_RE.test(lower) || TRIAGE_HISTORY_RE.test(lower)
            ? []
            : ["What is your age, and do you have any existing condition (like diabetes, BP) or a recent report?"]),
        ];
  const picked = questions.slice(0, 3);
  const head =
    locale === "hi"
      ? "Suno, main tumhare saath hoon. Sahi samajhne ke liye bas ye chhote sawal bata do:"
      : "Listen, I am with you. To understand properly, just tell me these small things:";
  const tail =
    locale === "hi"
      ? "Jawab do, phir main sambhav karan, doctor se poochhne wale test, aur ghar par dekhbhal shaanti se samjhaungi. Agar takleef achanak bahut badh jaye, saans me dikkat ya seene me dard ho, to turant 112 par call karo."
      : "Answer these, then I will calmly explain possible causes, tests to ask the doctor about, and home care. If it suddenly gets much worse, or breathing is hard or there is chest pain, call 112 right away.";
  return ensureMedicalDisclaimer(
    `${head}\n${picked.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n${tail}`,
    locale,
  );
}

/**
 * Compact Doctor Visit Card — symptoms + timeline + questions to
 * show the doctor. Deterministic, from the user's own words only.
 */
export function buildDoctorVisitCard(
  locale: "hi" | "en",
  input: { symptoms: string; timeline?: string; questions?: string[] },
): string {
  const symptoms = (input.symptoms ?? "").trim().replace(/\s+/g, " ").slice(0, 220);
  const timeline = (input.timeline ?? "").trim().replace(/\s+/g, " ").slice(0, 220);
  const questions = (input.questions ?? []).filter(Boolean).slice(0, 5);
  const defaultQuestions =
    locale === "hi"
      ? [
          "Iske sambhav karan kya ho sakte hain?",
          "Kaun sa test/scan zaroori hai aur kyun?",
          "Ghar par kya savdhani rakhoon, aur kab turant wapas aaun?",
        ]
      : [
          "What are the possible causes?",
          "Which test/scan is needed and why?",
          "What precautions at home, and when should I come back at once?",
        ];
  const qs = questions.length ? questions : defaultQuestions;
  return locale === "hi"
    ? [
        "🩺 Doctor Visit Card (doctor ko dikhane ke liye)",
        `Lakshan: ${symptoms || "—"}`,
        ...(timeline ? [`Timeline / jawab: ${timeline}`] : []),
        "Doctor se sawal:",
        ...qs.map((q) => `- ${q}`),
        "Ilaaj sirf doctor ki jaanch ke baad shuru hoga.",
      ].join("\n")
    : [
        "🩺 Doctor Visit Card (to show the doctor)",
        `Symptoms: ${symptoms || "—"}`,
        ...(timeline ? [`Timeline / answers: ${timeline}`] : []),
        "Questions for the doctor:",
        ...qs.map((q) => `- ${q}`),
        "Treatment starts only after the doctor's examination.",
      ].join("\n");
}

/** Append the Doctor Visit Card once, before the disclaimer. */
export function ensureDoctorVisitCard(
  reply: string,
  locale: "hi" | "en",
  input: { symptoms: string; timeline?: string },
): string {
  const clean = (reply ?? "").trim();
  if (/Doctor Visit Card/i.test(clean)) return clean;
  const card = buildDoctorVisitCard(locale, input);
  return clean ? `${clean}\n\n${card}` : card;
}

/* Triage state on this device only — true deletion wired. */
export const TRIAGE_STATE_KEY = "zaara.triage.v1";

function readTriageRaw(): TriageState[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(TRIAGE_STATE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TriageState[];
    return Array.isArray(parsed) ? parsed.filter((t) => t && t.sessionId && t.symptomText) : [];
  } catch {
    return [];
  }
}

function writeTriageRaw(list: TriageState[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (list.length === 0) localStorage.removeItem(TRIAGE_STATE_KEY);
    else localStorage.setItem(TRIAGE_STATE_KEY, JSON.stringify(list.slice(-10)));
  } catch {
    // Storage blocked — triage simply does not persist.
  }
}

export function loadTriageState(sessionId: string): TriageState | null {
  return readTriageRaw().find((t) => t.sessionId === sessionId) ?? null;
}

export function saveTriageState(state: TriageState): void {
  const list = readTriageRaw().filter((t) => t.sessionId !== state.sessionId);
  list.push(state);
  writeTriageRaw(list);
}

export function clearTriageState(sessionId?: string): void {
  if (!sessionId) return writeTriageRaw([]);
  writeTriageRaw(readTriageRaw().filter((t) => t.sessionId !== sessionId));
}

/** Remove triage states containing the needle (deletion scrub). */
export function scrubTriageStates(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readTriageRaw();
  const after = before.filter(
    (t) => !`${t.symptomText} ${t.answers ?? ""}`.toLowerCase().includes(clean),
  );
  if (after.length !== before.length) writeTriageRaw(after);
  return before.length - after.length;
}
