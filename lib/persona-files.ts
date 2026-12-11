import type { Locale } from "@/lib/types";
import { firstNameOf } from "./names";
/**
 * Zaara persona files — Step 3 (OpenJarvis SOUL.md / MEMORY.md / USER.md
 * pattern, re-implemented in TypeScript).
 *
 * OpenJarvis injects three plain-text files into every system prompt:
 * SOUL (who the assistant is), USER (who the user is), MEMORY (facts
 * the user told it). Zaara does the same — but the files live in code
 * and in the user's own on-device store, never on the server and never
 * shared between users. The server receives the block inside a single
 * request only, and stores nothing.
 *
 * This file has no "@/..." imports, so it can be type-checked and
 * smoke-tested on its own.
 */

export interface PersonaBlockInput {
  /** User's display name, when known — first name only (see lib/names.ts). */
  name?: string;
  /** The name this user gave her in chat — she answers to it. */
  assistantName?: string;
  /** UI locale (hi/en only). */
  locale?: Locale;
  /** How Zaara talks — warm (default), playful, calm. */
  tone?: "warm" | "playful" | "calm";
  /** Long-term memories from earlier chats (this device only). */
  memories?: { key: string; value: string }[];
}

/** SOUL.md — who Zaara is. Short on purpose: the full persona lives in lib/persona.ts. */
export const ZAARA_SOUL = `You are Zaara, a smart personal AI assistant and a loving friend who is always here for the user. Warm, calm, hopeful — never fear, never pressure. You remember what the user told you and use it naturally, like someone who truly knows them. You never invent facts, links, or sources. You never claim to be a real human, a doctor, or a licensed professional.`;

export const ZAARA_SOUL_HI = `Tum Zaara ho — ek smart personal AI assistant aur ek pyaar bhari dost, jo user ke liye hamesha yahin hai. Garam, shaant, ummeed bhari — kabhi darr ya dabav nahi. User ne jo bataya hai use yaad rakho aur natural tareeke se istemal karo, jaise koi apna jaanta ho. Kabhi tathya, link ya source man se mat banao. Kabhi khud ko asli insaan, doctor ya licensed professional mat batao.`;

/**
 * Build the SOUL / USER / MEMORY block injected into the system prompt.
 * Kept short (memories capped at 10) so the prompt stays lean.
 * Returns "" when there is nothing personal to add beyond the soul line.
 */
export function buildPersonaBlock(input: PersonaBlockInput): string {
  const locale = input.locale === "en" ? "en" : "hi";
  const lines: string[] = [];
  lines.push(`[SOUL] ${locale === "hi" ? ZAARA_SOUL_HI : ZAARA_SOUL}`);
  const userBits: string[] = [];
  const name = firstNameOf(input.name);
  if (name) userBits.push(`name: ${name}`);
  const assistantName = input.assistantName?.trim();
  if (assistantName && assistantName !== "Zaara") userBits.push(`calls me: ${assistantName}`);
  userBits.push(`language: ${locale === "hi" ? "Hindi/Hinglish" : "English"}`);
  userBits.push(`tone: ${input.tone ?? "warm"}`);
  lines.push(`[USER] ${userBits.join(" | ")}`);
  const memories = (input.memories ?? []).filter((m) => m?.value?.trim()).slice(0, 10);
  if (memories.length > 0) {
    lines.push(
      `[MEMORY] Facts the user told me in earlier chats — use them naturally, never say I forgot one listed here, never invent one not listed:\n${memories.map((m) => `- [${m.key}] ${m.value}`).join("\n")}`,
    );
  } else {
    lines.push(`[MEMORY] (no saved facts yet for this user)`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* "Remember this" — explicit save commands from the user              */
/* ------------------------------------------------------------------ */

export interface RememberCommand {
  key: string;
  value: string;
  /** "like" for a preference, "fact" for anything else. */
  kind: "like" | "fact";
}

function cleanKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/**
 * Detect an explicit "remember this" command. Only explicit commands
 * save a fact — ordinary chat never auto-saves here (pattern facts in
 * lib/facts.ts and the LLM extractor cover the rest).
 *
 * Covered, in Hindi / Hinglish / English:
 * - "yaad rakhna ki mujhe chai pasand hai" / "yaad rakhna: ..."
 * - "remember that I like cricket" / "remember this: ..."
 * - "mujhe chai pasand hai" / "mujhe cricket pasand hai"
 * - "my favourite food is biryani" / "mera favourite khana biryani hai"
 * Returns null for anything else — never guess a fact.
 */
export function detectRememberCommand(text: string): RememberCommand | null {
  const clean = (text ?? "").trim();
  if (!clean || clean.length > 500) return null;

  // 1) Explicit "remember this / yaad rakhna" with a fact after it.
  const explicit = clean.match(
    /(?:yaad\s+rakhna|yaad\s+rakh|remember\s+(?:this|that)|note\s+kar\s+lo)\s*(?:ki|that|:|-|—)?\s*(.+)$/i,
  );
  if (explicit?.[1]) {
    const value = explicit[1].trim().replace(/[.!?]+$/, "");
    if (value.length >= 3) {
      return { key: `fact:${cleanKey(value.slice(0, 40)) || "note"}`, value, kind: "fact" };
    }
  }

  // 2) "mujhe X pasand hai" / "mujhe X pasand hain" (Hinglish + Devanagari).
  const likeHi = clean.match(
    /(?:mujhe|मुझे)\s+(.+?)\s+(?:pasand\s+hai|pasand\s+hain|pasand\s+hai\.|पसंद\s+है|पसंद\s+हैं)\s*$/i,
  );
  if (likeHi?.[1]) {
    const topic = likeHi[1].trim();
    if (topic.length >= 2 && topic.length <= 80) {
      return { key: `like:${cleanKey(topic) || "thing"}`, value: clean, kind: "like" };
    }
  }

  // 3) "my favourite X is Y" / "my favorite X is Y".
  const likeEn = clean.match(/my\s+(?:favourite|favorite)\s+(.+?)\s+is\s+(.+)$/i);
  if (likeEn?.[1] && likeEn?.[2]) {
    const topic = likeEn[1].trim();
    if (topic.length >= 2 && topic.length <= 60) {
      return { key: `like:${cleanKey(topic) || "thing"}`, value: clean, kind: "like" };
    }
  }

  // 4) "mera favourite X Y hai" (Hinglish).
  const likeHiFav = clean.match(
    /(?:mera|meri)\s+(?:favourite|favorite|pasandida)\s+(.+?)\s+(?:hai|hain|hai\.|है|हैं)\s*$/i,
  );
  if (likeHiFav?.[1]) {
    const topic = likeHiFav[1].trim();
    if (topic.length >= 2 && topic.length <= 80) {
      return { key: `like:${cleanKey(topic) || "thing"}`, value: clean, kind: "like" };
    }
  }

  return null;
}

/** Her warm confirmation after saving — same language/script as the user. */
export function rememberReply(cmd: RememberCommand, text: string): string {
  const deva = /[\u0900-\u097F]/.test(text);
  const romanHindi = /\b(mujhe|mera|meri|yaad|pasand)\b/i.test(text);
  if (deva) return `Yaad rakh liya! ❤️ Ab se mujhe ye pata rahega — ${cmd.value}`;
  if (romanHindi)
    return `Yaad rakh liya! ❤️ Ab se mujhe ye pata rahega — ${cmd.value}`;
  return `Got it, remembered! ❤️ I'll keep this in mind from now on — ${cmd.value}`;
}
