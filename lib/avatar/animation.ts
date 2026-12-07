import { clamp } from "@/lib/utils";
import type { AvatarState } from "@/lib/types";

/**
 * Animation settings for the avatar.
 * Idle: a slow, clearly visible breathing bob (7px), so she feels alive
 * even when quiet — the old 3px bob was too small for a human eye to see.
 * Speaking: a bigger bob (8px) plus a teal glow. Listening: soft pulsing
 * ring. Thinking: slow tilt. All motion is CSS-only and can be disabled
 * in Settings.
 */
export const ANIMATION_CLASSES: Record<AvatarState, string> = {
  idle: "animate-avatar-breathe",
  // Speaking: fast talking rhythm + teal glow. A still photo cannot open
  // its mouth — this rhythmic bounce is what makes her look like she is
  // talking. Real lip-sync needs a video avatar (later work).
  speaking: "animate-avatar-talk animate-avatar-glow",
  listening: "animate-avatar-listen",
  thinking: "animate-pulse",
};

export const ANIMATION_DURATIONS: Record<AvatarState, string> = {
  idle: "4.5s",
  speaking: "2.4s",
  listening: "1.6s",
  thinking: "1.8s",
};

export function animationClassFor(state: AvatarState, motionEnabled: boolean): string {
  if (!motionEnabled) return "";
  return ANIMATION_CLASSES[state];
}

/**
 * Orb glow around the face (NOVA-style): a soft teal/blue halo behind
 * the avatar circle. Speaking pulses fast and bright; listening and idle
 * breathe slowly; thinking stays dim. The glow is a separate element
 * from the avatar circle, so it never fights the face animations.
 */
export const ORB_GLOW_CLASSES: Record<AvatarState, string> = {
  idle: "animate-orb-breathe",
  speaking: "animate-orb-pulse",
  listening: "animate-orb-breathe",
  thinking: "animate-orb-breathe",
};

export function orbGlowClassFor(state: AvatarState, motionEnabled: boolean): string {
  if (!motionEnabled) return "";
  return ORB_GLOW_CLASSES[state];
}

/** Small bars shown under the avatar while she speaks (visual speaking cue). */
export const SPEAKING_BARS = 5;

/**
 * How long the visual "bol rahi hai" state shows after a reply arrives
 * in normal (typed) chat — roughly the time it takes to read the reply
 * aloud. This does NOT depend on browser TTS succeeding: the old code
 * only showed "speaking" while speechSynthesis was running, so on a
 * device with no voice the state never appeared at all.
 */
export function speakingVisualMs(reply: string): number {
  return clamp(Math.round(reply.length * 70), 3500, 15000);
}
