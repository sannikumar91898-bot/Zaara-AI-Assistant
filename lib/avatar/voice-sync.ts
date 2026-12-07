import type { AvatarState } from "@/lib/types";

/**
 * Voice-sync — maps the conversation state to the avatar state.
 * V1 uses state-based motion (bob while speaking, pulse while listening).
 * Real lip-sync is a later, paid feature and is deliberately not faked here.
 */
export function stateFromConversation(input: {
  listening: boolean;
  thinking: boolean;
  speaking: boolean;
}): AvatarState {
  if (input.listening) return "listening";
  if (input.speaking) return "speaking";
  if (input.thinking) return "thinking";
  return "idle";
}

/** How long the speaking state lingers after speech ends (ms). */
export const SPEAKING_TAIL_MS = 400;
