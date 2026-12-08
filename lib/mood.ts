import type { AssistantTone, ChatMessage } from "@/lib/types";

/**
 * The mood a background scene shows. The base comes from Zaara's
 * Personality & Tone in Settings (warm / playful / calm); "angry" is a
 * temporary override while her own words are upset — it passes like a
 * real mood does, the moment her next reply is warm again.
 */
export type SceneMood = AssistantTone | "angry";

/** Words in Zaara's own reply that mean she is upset / sulking / angry. */
const ANGRY_TOKENS = [
  "naraz", "narazgi", "gussa", "gusse", "gussaa", "huh", "upset", "angry", "annoyed",
  "sulking", "sulk", "ignore",
];

/** Phrases in Zaara's own reply that mean she is upset / sulking / angry. */
const ANGRY_PHRASES = [
  "tang mat karo", "tang mat", "baat mat karo", "mujhse baat mat", "baat nahi karni",
  "chup raho", "jao yahan se", "mujhe akela chhod", "leave me alone",
  "don't talk to me", "dont talk to me", "mad at you", "mujhse naraz",
];

/** True when Zaara's reply sounds upset, sulking, or angry. */
export function moodFromReply(text: string): "angry" | null {
  const lower = text.toLowerCase();
  const tokens = lower.split(/[\s,!.?;:'"()]+/).filter(Boolean);
  if (ANGRY_TOKENS.some((w) => tokens.includes(w))) return "angry";
  if (ANGRY_PHRASES.some((p) => lower.includes(p))) return "angry";
  return null;
}

/**
 * The scene mood for the chat/call background. Only her latest reply
 * decides the angry override — older messages do not keep her angry.
 */
export function sceneMood(messages: ChatMessage[], tone: AssistantTone): SceneMood {
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  if (lastAssistant && moodFromReply(lastAssistant.text) === "angry") return "angry";
  return tone;
}
