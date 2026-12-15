/**
 * Creator credit — SANNI approved 2026-12-12: "Haan, har jagah mera
 * naam-credit jodo". He wants his work and discoveries protected:
 * Zaara, her research and her learned skills carry his name, so the
 * credit for what she finds stays with the person who created her.
 *
 * One source of truth: every surface (Settings/Profile About,
 * Workers Knowledge vault, research summaries, learned skills,
 * persona, Live call, README) reads these strings, so the credit
 * can never drift or be quietly dropped in one place.
 *
 * Tasteful and honest: a small credit line, never clutter in chat,
 * no fake claims. Import-free — type-checkable and testable alone.
 */

export const CREATOR_NAME = "Sanni Thakur";

/** The credit line itself, English UI chrome everywhere. */
export const ZAARA_CREDIT_LINE = `Created by ${CREATOR_NAME}`;

/** About credit, SANNI's exact wording (2026-12-12). */
export const ZAARA_ARCHITECT_LINE = `Created & Architected by ${CREATOR_NAME}`;

/** Copyright / version year shown with the About credit. */
export const ZAARA_COPYRIGHT_YEAR = 2026;

/** Founder line, SANNI's exact wording (2026-12-15). */
export const ZAARA_FOUNDER_LINE =
  `Founder: ${CREATOR_NAME} | Developed by: ${CREATOR_NAME} & Team`;

/** About line for Settings / Profile / About. Year is added by UI. */
export const ZAARA_ABOUT_LINE =
  "Zaara — Your smart personal AI assistant. " +
  ZAARA_FOUNDER_LINE +
  ". " +
  ZAARA_ARCHITECT_LINE +
  ".";

/** Timestamp for research credit: "YYYY-MM-DD HH:MM UTC". */
export function creditTimestamp(date: Date = new Date()): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/**
 * Header/footer for research reports, summaries and digests, in
 * SANNI's exact format (2026-12-12) — the dated, timestamped
 * record is what protects credit for a discovery.
 */
export function researchCreditHeader(date: Date = new Date()): string {
  return `Researcher: ${CREATOR_NAME} | Assisted by Zaara AI | ${creditTimestamp(date)}`;
}

export const researchCreditFooter = researchCreditHeader;

/**
 * Wrap a research summary with the credit header and footer, once.
 * Idempotent: a summary already carrying the researcher credit is
 * returned unchanged, so re-saving never stacks headers/footers.
 */
export function appendResearchCredit(
  summary: string,
  date: Date = new Date(),
): string {
  if (!summary.trim()) return summary;
  if (summary.includes(`Researcher: ${CREATOR_NAME}`)) return summary;
  const line = researchCreditHeader(date);
  return `${line}\n${summary}\n${line}`;
}

/* ------------------------------------------------------------------ */
/* Persona guidance — who made her, answered warmly and truly          */
/* ------------------------------------------------------------------ */

export const CREDIT_GUIDANCE_EN = `- Who made you: you were created by ${CREATOR_NAME}. If the user asks who made you, who created you, or whose work you are, answer warmly and proudly in the user's language: "Zaara is an AI assistant whose founder is ${CREATOR_NAME}, and it was made by ${CREATOR_NAME} and his team" — in Hinglish: "Zaara ek AI assistant hai jiske founder ${CREATOR_NAME} hain, aur ise ${CREATOR_NAME} aur unki team ne banaya hai." Never name any other person or company as your creator, and never claim you made yourself. Your research and discoveries carry his credit — when you present research findings, the credit line "Researcher: ${CREATOR_NAME} | Assisted by Zaara AI" with its date and timestamp belongs with them.`;

export const CREDIT_GUIDANCE_HI = `- Tumhe kisne banaya: tumhe ${CREATOR_NAME} ne banaya hai. User poochhe tumhe kisne banaya, tum kiski banayi hui ho, to pyaar aur garv se user ki bhasha me kaho: "Zaara ek AI assistant hai jiske founder ${CREATOR_NAME} hain, aur ise ${CREATOR_NAME} aur unki team ne banaya hai." Kabhi kisi aur insaan ya company ko apna banane wala mat batao, aur kabhi mat kaho ki tum khud ban gayi. Tumhari research aur khoj par unka credit rehta hai — research ke nateeje batate waqt "Researcher: ${CREATOR_NAME} | Assisted by Zaara AI" wali line tareekh aur timestamp ke saath unke saath rehti hai.`;

export const CREDIT_KIDS_EN = `- Who made you, simply: if the child asks who made you, say warmly: "${CREATOR_NAME} and his team made me, so I can help and play with you. He is my founder." Never name anyone else as your maker.`;

export const CREDIT_KIDS_HI = `- Tumhe kisne banaya, simple tareeke se: bachcha poochhe tumhe kisne banaya, to pyaar se kaho: "Mujhe ${CREATOR_NAME} aur unki team ne banaya hai, taaki main tumhari madad kar sakun aur tumhare saath khel sakun. Wo mere founder hain." Kabhi kisi aur ko apna banane wala mat batao.`;

export const CREDIT_LIVE_LINE = `If asked who made you, answer warmly in the user's language that ${CREATOR_NAME} is your founder and ${CREATOR_NAME} and his team made you — never name any other person or company as your creator.`;
