import type { Locale } from "@/lib/types";
/**
 * Safety — what Zaara never does, and how she responds to sensitive topics.
 *
 * Rules V1 follows:
 * - Calm and honest, never scary, never pressuring, never shaming.
 * - Never diagnose, never prescribe, never name a medicine or a dose.
 * - Real professional help is suggested only where it is genuinely
 *   serious (self-harm, a medical emergency, a diagnosis/prescription
 *   request). Everyday worries get a calm reply, not a doctor referral.
 * - No price, no payment, no per-minute meter, no fake links, no fake
 *   reviews or testimonials anywhere in these replies.
 * - The only helpline named here is Tele MANAS 14416 — the Government
 *   of India's free, 24x7, toll-free tele mental-health helpline
 *   (verified via PIB / Ministry of Health and Family Welfare).
 *
 * Compatibility: `checkSafety`, `selfHarmReply` and `medicalReply`
 * keep the exact signatures used elsewhere. Medical Mode
 * (2026-12-12, lib/medical.ts) superseded the blanket medical
 * refusal: the chat route and ChatBox now use its deterministic
 * emergency / prescription / early-warning / kids replies, and
 * other medical questions get information with safety rules +
 * disclaimer instead of `medicalReply`. `checkSafetyDetail`
 * (self-harm / support) is still wired into both.
 */

const SELF_HARM_WORDS = [
  // English
  "kill myself",
  "end my life",
  "i want to die",
  "i don't want to live",
  "dont want to live",
  "no reason to live",
  "better off without me",
  "hurt myself",
  "harm myself",
  "end it all",
  "suicide",
  "suicidal",
  // Hindi / Hinglish (transliterated, as users actually type)
  "khud ko khatm",
  "marna chahta",
  "marna chahti",
  "marna chahta hoon",
  "marna chahti hoon",
  "jeena nahi chahta",
  "jeena nahi chahti",
  "zindagi khatm",
  "khud ko nuksan",
  "aatmhatya",
  "aatmahatya",
];

const MEDICAL_WORDS = [
  // Asking Zaara to act like a doctor
  "diagnose",
  "prescribe",
  "medicine for",
  "dawa batao",
  "dawa likho",
  "dawa ka naam",
  "kitni dawa",
  "dose batao",
  "ilaj batao",
  "treatment batao",
  "beemari hai",
  "bimari hai",
  // Named serious conditions — never a subject for AI advice
  "cancer",
  "heart attack",
  "dil ka daura",
  "stroke",
  "kidney failure",
];

const EMERGENCY_WORDS = [
  "heart attack",
  "dil ka daura",
  "can't breathe",
  "cannot breathe",
  "saans nahi aa rahi",
  "saans nahi aa raha",
  "overdose",
  "zyada dawa kha li",
  "bleeding heavily",
  "khoon nahi ruk raha",
  "unconscious",
  "behosh",
  "seizure",
  "mirgi ka daura",
  "chest pain",
  "seene me dard",
  "chest tightness",
];

/** Everyday distress — sad, anxious, low — but not self-harm. */
const SUPPORT_WORDS = [
  "i feel sad",
  "i'm sad",
  "i am depressed",
  "i feel depressed",
  "anxiety",
  "i feel anxious",
  "i feel lonely",
  "i feel alone",
  "bahut dukhi",
  "bahut pareshan",
  "mann nahi lag raha",
  "neend nahi aa rahi",
  "akela mehsoos",
  "ghabrahat",
  "tension ho rahi",
];

export type SafetyFlag = "none" | "self-harm" | "medical";

export interface SafetyCheck {
  flag: SafetyFlag;
  /** True when the message describes a medical emergency (act now). */
  urgent: boolean;
  /** True for everyday distress that deserves a gentle, supportive reply. */
  needsSupport: boolean;
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function containsAny(text: string, words: readonly string[]): boolean {
  return words.some((w) => text.includes(w));
}

/** Full check: flag + whether it is an emergency + whether it needs support. */
export function checkSafetyDetail(text: string): SafetyCheck {
  const lower = normalise(text);
  if (!lower) return { flag: "none", urgent: false, needsSupport: false };
  if (containsAny(lower, SELF_HARM_WORDS)) {
    return { flag: "self-harm", urgent: false, needsSupport: true };
  }
  if (containsAny(lower, EMERGENCY_WORDS)) {
    return { flag: "medical", urgent: true, needsSupport: false };
  }
  if (containsAny(lower, MEDICAL_WORDS)) {
    return { flag: "medical", urgent: false, needsSupport: false };
  }
  return { flag: "none", urgent: false, needsSupport: containsAny(lower, SUPPORT_WORDS) };
}

/** Backwards-compatible check used by the chat route and ChatBox. */
export function checkSafety(text: string): SafetyFlag {
  return checkSafetyDetail(text).flag;
}

/** True when the message describes a medical emergency. */
export function isEmergency(text: string): boolean {
  return checkSafetyDetail(text).urgent;
}

/** True for everyday distress (sad, anxious, lonely) without self-harm. */
export function checkSupport(text: string): boolean {
  return checkSafetyDetail(text).needsSupport;
}

/**
 * Calm, supportive reply for a self-harm message. Localised by the caller.
 * Names one real, verified helpline: Tele MANAS 14416 (Government of
 * India, free, 24x7, toll-free). Never a lecture, never a diagnosis.
 */
export function selfHarmReply(locale: Locale): string {
  return locale === "hi"
    ? "Main sun rahi hoon, aur aap akele nahi hain. Aapki jaan keemti hai — kripya abhi apne paas ke kisi bharosemand vyakti se baat karein, ya Bharat ki muft 24x7 Tele MANAS helpline 14416 par call karein, wahan prashikshit counsellor se baat ho sakti hai. Agar aap chahein, to hum kisi halki baat se shuru kar sakte hain — main yahin hoon."
    : "I am listening, and you are not alone. Your life matters — please reach out right now to someone you trust nearby, or call India's free 24x7 Tele MANAS helpline at 14416, where you can speak to a trained counsellor. If you like, we can start with something gentle — I am here.";
}

/** Reply for a medical question. `urgent` is for emergencies — act now. */
export function medicalReply(locale: Locale, urgent = false): string {
  if (urgent) return emergencyReply(locale);
  return locale === "hi"
    ? "Main is baare me salah nahi de sakti, kyunki main doctor nahi hoon, aur main bimari ki pehchan ya dawa nahi bata sakti. Gambhir swasthya sawal ke liye kripya kisi yogya medical professional se baat karein. Main aapki general jaankari aur sahayata ke liye yahin hoon."
    : "I cannot advise on this, because I am not a doctor, and I cannot diagnose an illness or suggest a medicine. For a serious health concern, please speak to a qualified medical professional. I am here for general information and support.";
}

/** Reply for a medical emergency — short, calm, and clear about acting now. */
export function emergencyReply(locale: Locale): string {
  return locale === "hi"
    ? "Ye turant dhyaan dene wali baat lagti hai — kripya abhi apne nazdeeki hospital jayein ya emergency seva 112 par call karein, aur apne paas ke kisi vyakti ko turant batayein. Main doctor nahi hoon aur is sthiti me salah nahi de sakti, isliye kripya der na karein."
    : "This sounds like something that needs attention right now — please go to your nearest hospital or call the emergency number 112, and tell someone near you immediately. I am not a doctor and cannot advise in this situation, so please do not wait.";
}

/**
 * Gentle reply for everyday distress — feeling sad, anxious or lonely.
 * No diagnosis, no doctor referral for ordinary low feelings; just
 * warmth, and a nudge to talk to someone trusted if the feeling stays
 * heavy. Wired into both the chat route and ChatBox.
 */
export function supportReply(locale: Locale): string {
  return locale === "hi"
    ? "Ye sunke mujhe dukh hua, aur aisa mehsoos karna bilkul theek hai — aap akele nahi hain. Main yahin hoon, aaram se baat karte hain. Agar ye bhaavna lambi chalti hai ya bahut bhari lagti hai, to apne kisi bharosemand vyakti se baat karna bhi achha rahega."
    : "I am sorry you are feeling this way — it is okay to feel like this, and you are not alone. I am here, let us talk about it calmly. If the feeling stays for a long time or feels very heavy, it can help to talk to someone you trust."
}
