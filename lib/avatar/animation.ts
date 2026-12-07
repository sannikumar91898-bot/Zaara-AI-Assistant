import type { AvatarState } from "@/lib/types";

/**
 * Animation settings for the avatar.
 * Speaking: gentle bob. Listening: soft pulsing ring. Thinking: slow tilt.
 * All motion is CSS-only and can be disabled in Settings.
 */
export const ANIMATION_CLASSES: Record<AvatarState, string> = {
  idle: "",
  speaking: "animate-avatar-bob",
  listening: "animate-avatar-listen",
  thinking: "animate-pulse",
};

export const ANIMATION_DURATIONS: Record<AvatarState, string> = {
  idle: "0s",
  speaking: "2.4s",
  listening: "1.6s",
  thinking: "1.8s",
};

export function animationClassFor(state: AvatarState, motionEnabled: boolean): string {
  if (!motionEnabled) return "";
  return ANIMATION_CLASSES[state];
}

/** Small bars shown under the avatar while she speaks (visual speaking cue). */
export const SPEAKING_BARS = 5;
