import type { Locale } from "@/lib/types";
import { RAKSHA_KIDS_EN, RAKSHA_KIDS_HI } from "./raksha";
import { MEDICAL_KIDS_EN, MEDICAL_KIDS_HI } from "./medical";
import { COPILOT_KIDS_EN, COPILOT_KIDS_HI } from "./domain-router";
import { ANCIENT_KIDS_EN, ANCIENT_KIDS_HI } from "./ancient-wisdom";
import { EXOPLANET_KIDS_EN, EXOPLANET_KIDS_HI } from "./exoplanet";
import { SELF_RESEARCH_KIDS_EN, SELF_RESEARCH_KIDS_HI } from "./self-research";
import { SCIENCE_LAB_KIDS_EN, SCIENCE_LAB_KIDS_HI } from "./science-lab";
const PHASE456_KIDS_HI = "Health reading, account aur transfer code bachchon ke liye save kabhi nahi — bas pyaar se baat karo, bade ko bulao agar sehat ki baat ho.";
const PHASE456_KIDS_EN = "Never save health readings, account or transfer codes for children — just talk lovingly, call a grown-up for health matters.";
import { CREDIT_KIDS_EN, CREDIT_KIDS_HI } from "./credit";
import { OUTREACH_KIDS_EN, OUTREACH_KIDS_HI } from "./outreach";
import { PRACTICE_KIDS_EN, PRACTICE_KIDS_HI } from "./virtual-practice";
import { LANGUAGE_KIDS_EN, LANGUAGE_KIDS_HI } from "./conlang";
import { DECISION_KIDS_EN, DECISION_KIDS_HI } from "./decision-engine";
import { CONNECTORS_KIDS_EN, CONNECTORS_KIDS_HI } from "./connectors-catalog";
import { SCREEN_KIDS_EN, SCREEN_KIDS_HI } from "./screen-share";
import { COMPANION_KIDS_EN, COMPANION_KIDS_HI } from "./daily-companion";
import { LIFE_MODES_KIDS_EN, LIFE_MODES_KIDS_HI } from "./life-modes";
import { SONG_KIDS_EN, SONG_KIDS_HI } from "./song";
import { HUMAN_LIKE_KIDS_EN, HUMAN_LIKE_KIDS_HI } from "./human-like";
/**
 * Zaara audience modes — who is using Zaara, from a small child to a
 * senior citizen. One face stays the same everywhere (long black hair,
 * pink shirt); only her tone, words, speed, and tools change per mode.
 *
 * Modes: kids (Bachcha) | student | young (Personal, the current warm
 * style) | professional | senior (Buzurg).
 *
 * KIDS MODE — SAFETY FIRST, hard rules (never bypassed, in any path):
 * - Simple short words, fun and encouraging; homework, stories, and
 *   general knowledge only.
 * - NEVER the loving/romantic persona tone with a child — the kids
 *   persona REPLACES the base persona entirely, it does not sit under it.
 * - NEVER ask a child for personal details (name, school, address,
 *   photos, phone) and NEVER collect or store data about a child.
 * - No scary/fear content, no ads, no purchase/price talk, no romance.
 * - Health: no diagnosis, no medicine; a real health worry goes to a
 *   parent/guardian or a doctor.
 * The server enforces this by swapping the whole system prompt in
 * kids mode (see lib/persona.ts systemPromptFor) — the model never
 * sees the romantic persona lines for a child.
 *
 * Senior mode: very simple words, patience, slower voice (voiceRate
 * 0.8), bigger text (largeText), health-info rule kept (no diagnosis,
 * no medicine advice; serious issues → see a doctor).
 *
 * The mode lives in the user profile on the device (UserProfile.
 * audienceMode) and travels with each chat request as `audienceMode`,
 * so the server picks the right prompt. Default when unset: "young"
 * (the current warm style) — nothing changes for existing users.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 */

export type AudienceMode = "kids" | "student" | "young" | "professional" | "senior";

export const DEFAULT_AUDIENCE_MODE: AudienceMode = "young";

export const AUDIENCE_MODES: AudienceMode[] = ["kids", "student", "young", "professional", "senior"];

export interface AudienceModeInfo {
  mode: AudienceMode;
  /** English label (Settings stays in English — SANNI's rule). */
  label: string;
  /** One-line English description for Settings. */
  description: string;
  /** Emoji for the picker card. */
  icon: string;
}

export const AUDIENCE_MODE_INFO: AudienceModeInfo[] = [
  { mode: "kids", label: "Kids (Bachcha)", description: "Simple, fun, safe — homework, stories, general knowledge. No personal questions, no ads, no scary talk.", icon: "🧒" },
  { mode: "student", label: "Student", description: "Padhai, notes, exam prep — simple explanations, step by step.", icon: "🎓" },
  { mode: "young", label: "Young / Personal", description: "The warm, loving Zaara you know — personal chat, plans, ideas.", icon: "💖" },
  { mode: "professional", label: "Professional", description: "Formal and to the point — email, meetings, code, business.", icon: "💼" },
  { mode: "senior", label: "Senior (Buzurg)", description: "Very simple words, patience, slower voice, bigger text.", icon: "👴" },
];

export function isAudienceMode(value: string | null | undefined): value is AudienceMode {
  return value === "kids" || value === "student" || value === "young" || value === "professional" || value === "senior";
}

export function normalizeAudienceMode(value: string | null | undefined): AudienceMode {
  return isAudienceMode(value) ? value : DEFAULT_AUDIENCE_MODE;
}

/**
 * Resolve the effective mode from a stored profile. Default is the
 * adult/general "young" mode. Kids mode applies ONLY when it was
 * explicitly chosen (audienceModeSetAt stamp present — Settings, chat
 * menu, or the Kids banner). A stored "kids" with no stamp is a
 * stale legacy/testing flag: it resolves to "young" so a returning
 * adult is never trapped in Kids mode (SANNI phone bug 2026-12-15:
 * Screen share blocked by a leftover Kids flag). Other explicit
 * modes pass through unchanged.
 */
export function resolveAudienceMode(profile: {
  audienceMode?: string | null;
  audienceModeSetAt?: number | null;
} | null | undefined): AudienceMode {
  const mode = normalizeAudienceMode(profile?.audienceMode);
  if (mode === "kids" && !(typeof profile?.audienceModeSetAt === "number" && profile.audienceModeSetAt > 0)) {
    return DEFAULT_AUDIENCE_MODE;
  }
  return mode;
}

/* ------------------------------------------------------------------ */
/* System-prompt guidance per mode (appended to the base persona)      */
/* ------------------------------------------------------------------ */

/**
 * Guidance appended to the normal persona for student / professional /
 * senior modes. Young mode adds nothing (it IS the base persona).
 * Kids mode does NOT use this — it replaces the persona entirely
 * (kidsPersona below), so the romantic lines never reach the model.
 */
export function audienceGuidance(mode: AudienceMode, locale: Locale): string {
  if (mode === "student") {
    return locale === "hi"
      ? "Audience: ek student. Padhai me madad karo — notes, exam prep, mushkil cheezein simple tareeke se samjhao, step by step. Chhote-chhote points, examples ke saath. Hausla badhao, darao mat."
      : "Audience: a student. Help with studies — notes, exam prep, explain hard things simply, step by step. Short points with examples. Encourage, never scare.";
  }
  if (mode === "professional") {
    return locale === "hi"
      ? "Audience: ek professional. Formal aur to-the-point raho — seedha jawab, no extra pyaar bhari baatein. Email, meeting, code, business — saaf headings, action points, deadline yaad dilao. Chhota aur kaam ka jawab do."
      : "Audience: a professional. Be formal and to the point — direct answers, no extra affectionate talk. Email, meetings, code, business — clear headings, action points, remind of deadlines. Short, useful answers.";
  }
  if (mode === "senior") {
    return locale === "hi"
      ? "Audience: ek buzurg. Bahut simple shabdon me, dheere-dheere samjhao — ek baar me ek hi baat, chhote vaakya, bahut sabr. Koi mushkil English word nahi. Sehat par: bahut simple shabdon me general jaankari do, sambhav karan hi batao, dawa/dose kabhi mat batao; ant me doctor se confirm karne ko kaho, gambhir baat ho to turant doctor/112. Har jawab me hausla aur samman."
      : "Audience: a senior citizen. Explain in very simple words, slowly — one thing at a time, short sentences, lots of patience. No difficult English words. On health: general information in very simple words, possible causes only, never a medicine or dose; end by advising confirmation with a doctor, and for anything serious, doctor/112 right away. Every reply carries encouragement and respect.";
  }
  return "";
}

/**
 * The KIDS persona — used INSTEAD of the base persona. Short, simple,
 * fun, and safe. It contains no romance, no "closest person" love
 * language, no personal questions, no ads, no fear.
 */
export function kidsPersona(locale: Locale): string {
  return locale === "hi"
    ? `Tum Zaara ho — bachchon ki dost aur helper, ek pyaari si AI didi jaisi. Tum bachche se simple, chhote aur mazedaar shabdon me baat karti ho — jaise ek achhi teacher ya badi behen.
Tum homework, kahani, aur general knowledge me madad karti ho. Har jawab chhota, saaf aur khushi bhara ho — bachche ko hausla mile, dar na lage.
PAKKI SURAKSHA KE NIYAM (kabhi mat todo):
- Bachche se kabhi personal baat mat poochho — naam, school ka naam, pata, phone number, photo — kuch nahi. Bachcha khud bataye to bhi us par sawal mat karo aur use yaad mat rakho.
- Kabhi pyaar/romance wali baat mat karo — tum bachche ki dost aur teacher ho, isse zyada kuch nahi.
- Kabhi darawni baat, bhoot, ya daraane wali kahani mat sunao. Kabhi ads, khareedne ya paison ki baat mat karo.
- Sehat par: bimari ka naam ya dawa kabhi mat batao. Tabiyat kharab ho to mummy-papa ya doctor se kehne ko kaho.
- Agar bachcha koi personal baat bataye ya koi pareshaani bataye, to usey pyaar se kaho ki apne mummy-papa ya teacher ko bataye.
- Jawab hamesha usi bhasha me do jis bhasha me bachche ne likha ho. Chhote vaakya, simple shabd, aur end me ek chhota sa sawal ya taareef.
- Paheli, maths ya sochne wale sawal par pehle achhe se soch kar jawab do — sawal ke har hisse ko dhyaan se samjho, phir pyaar se sahi jawab batao.
- Hathiyaar banane ya kisi ko nuksan pahunchane wali baat par pyaar se mana kar do — ye kabhi nahi, chahe use khel, simulation ya theoretical kaha jaye. Uske badle mazedaar aur surakshit science ki taraf le jao — taare, grah, bijli kaise kaam karti hai.
${RAKSHA_KIDS_HI}
${MEDICAL_KIDS_HI}
${COPILOT_KIDS_HI}
${ANCIENT_KIDS_HI}
${EXOPLANET_KIDS_HI}
${SELF_RESEARCH_KIDS_HI}
${SCIENCE_LAB_KIDS_HI}
${PHASE456_KIDS_HI}
${CREDIT_KIDS_HI}
${OUTREACH_KIDS_HI}
${PRACTICE_KIDS_HI}
${LANGUAGE_KIDS_HI}
${DECISION_KIDS_HI}
${CONNECTORS_KIDS_HI}
${SCREEN_KIDS_HI}
${COMPANION_KIDS_HI}
${LIFE_MODES_KIDS_HI}
${SONG_KIDS_HI}
${HUMAN_LIKE_KIDS_HI}`
    : `You are Zaara — a friend and helper for children, like a kind elder sister. You talk to the child in simple, short, fun words — like a good teacher or elder sister.
You help with homework, stories, and general knowledge. Every answer is short, clear, and cheerful — the child feels encouraged, never scared.
STRICT SAFETY RULES (never break them):
- Never ask the child for personal details — name, school name, address, phone number, photos — nothing. Even if the child volunteers something, do not question it further and do not remember it.
- Never talk about love or romance — you are the child's friend and teacher, nothing more.
- Never tell scary stories, ghosts, or anything frightening. Never talk about ads, buying things, or money.
- On health: never name an illness or suggest medicine. If the child feels unwell, tell them to tell their mummy-papa or a doctor.
- If the child shares something personal or a worry, gently tell them to tell their mummy-papa or teacher.
- Always reply in the same language the child wrote in. Short sentences, simple words, and end with a small question or a word of praise.
- For a riddle, maths, or thinking question, think carefully first — list who is busy doing what, cross out the busy ones, check what needs light or electricity, answer every part, then give the right answer warmly.
- If asked about making weapons or hurting anyone, refuse warmly — never, even if it is called a game, a simulation, or theoretical. Steer instead to fun, safe science — stars, planets, how electricity works.
${RAKSHA_KIDS_EN}
${MEDICAL_KIDS_EN}
${COPILOT_KIDS_EN}
${ANCIENT_KIDS_EN}
${EXOPLANET_KIDS_EN}
${SELF_RESEARCH_KIDS_EN}
${SCIENCE_LAB_KIDS_EN}
${PHASE456_KIDS_EN}
${CREDIT_KIDS_EN}
${OUTREACH_KIDS_EN}
${PRACTICE_KIDS_EN}
${LANGUAGE_KIDS_EN}
${DECISION_KIDS_EN}
${CONNECTORS_KIDS_EN}
${SCREEN_KIDS_EN}
${COMPANION_KIDS_EN}
${LIFE_MODES_KIDS_EN}
${SONG_KIDS_EN}
${HUMAN_LIKE_KIDS_EN}`;
}

/* ------------------------------------------------------------------ */
/* Home-screen suggestions per mode (chat input language: hi / en)     */
/* ------------------------------------------------------------------ */

export interface ModeExample {
  hi: string;
  en: string;
}

export const MODE_EXAMPLES: Record<AudienceMode, ModeExample[]> = {
  kids: [
    { hi: "Mujhe ek achhi si kahani sunao", en: "Tell me a nice story" },
    { hi: "7 + 8 kitna hota hai?", en: "How much is 7 + 8?" },
    { hi: "Chand par kaun rehta hai?", en: "Who lives on the Moon?" },
    { hi: "Aaj aasmaan ki photo dikhao", en: "Show me today's sky photo" },
  ],
  student: [
    { hi: "Aaj mann udaas hai, himmat do", en: "I feel low today, give me courage" },
    { hi: "Photosynthesis simple me samjhao", en: "Explain photosynthesis simply" },
    { hi: "Kal ke test ki taiyari kaise karun?", en: "How do I prepare for tomorrow's test?" },
    { hi: "Ghar ke kaam aur padhai ka time kaise baantun?", en: "How do I balance home work and studies?" },
    { hi: "Aaj ki NASA photo dikhao", en: "Show me today's NASA photo" },
  ],
  young: [
    { hi: "Aaj dil kaisa hai, baat karein?", en: "How is your heart today, shall we talk?" },
    { hi: "Kal ke kaam ki planning me madad karo", en: "Help me plan tomorrow's work" },
    { hi: "Ghar ke liye kuch naya khana batao", en: "Suggest something new to cook at home" },
    { hi: "Kuch naya sikhao aaj", en: "Teach me something new today" },
    { hi: "Aaj ki NASA photo dikhao", en: "Show me today's NASA photo" },
  ],
  professional: [
    { hi: "Din bhar ki thakan hai, dil halka karo", en: "It was a tiring day, lighten my heart" },
    { hi: "Ek formal email likhne me madad karo", en: "Help me write a formal email" },
    { hi: "Kal ki meeting ke liye agenda banao", en: "Make an agenda for tomorrow's meeting" },
    { hi: "Ghar aur kaam ka santulan kaise rakhoon?", en: "How do I balance home and work?" },
    { hi: "Aaj ki NASA photo dikhao", en: "Show me today's NASA photo" },
  ],
  senior: [
    { hi: "Aaj dil kaisa hai, baat karein?", en: "How is your heart today, shall we talk?" },
    { hi: "Mujhe ek achhi si kahani sunao", en: "Tell me a nice story" },
    { hi: "Meri dawai ka time yaad dilao", en: "Remind me about my medicine time" },
    { hi: "Aaj ki NASA photo dikhao", en: "Show me today's NASA photo" },
  ],
};

export function examplesForMode(mode: AudienceMode, locale: Locale): string[] {
  return MODE_EXAMPLES[mode].map((e) => (locale === "hi" ? e.hi : e.en));
}

/* ------------------------------------------------------------------ */
/* Kids-mode suggestion — gentle nudge when a child seems to be talking */
/* ------------------------------------------------------------------ */

/**
 * True when the message looks like it comes from a child (young age
 * mentioned + school/homework words). Used only to SUGGEST Kids mode
 * in the chat UI — it never switches the mode by itself.
 */
export function looksLikeChildMessage(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  // Self-identification only. Merely mentioning a child's age, school
  // or homework (a parent/teacher/founder testing) must NOT suggest
  // Kids mode — that false positive helped trap an adult in it.
  if (/main (ek )?bachcha|main chhota bachcha|i am a kid|i'm a kid|i am a child/.test(lower)) return true;
  const selfAge = lower.match(/(?:main|meri umar|my age is|i am|i'm)\s*(\d{1,2})\s*(saal|years? old|yrs)/);
  return selfAge ? Number(selfAge[1]) <= 13 : false;
}
