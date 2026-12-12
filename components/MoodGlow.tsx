"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import {
  MOOD_GLOW_COLORS,
  currentMoodGlow,
  moodGlowEnabled,
  onMoodGlowChange,
  onMoodGlowToggle,
  onVoiceAmplitudeChange,
  resolveMoodGlow,
  voiceAmplitudeActive,
  type MoodGlowState,
} from "@/lib/mood-glow";
import type { AvatarState } from "@/lib/types";

/**
 * React bindings for the mood glow (lib/mood-glow.ts). The mood
 * itself changes a few times a minute at most, so subscribing is
 * cheap; per-frame lip-sync amplitude never touches React — it
 * travels as the --mouth-open CSS variable written by a rAF loop.
 */

/** Her current sentiment mood (before kids/state resolution). */
export function useMoodGlow(): MoodGlowState {
  return useSyncExternalStore(onMoodGlowChange, currentMoodGlow, () => "calm" as MoodGlowState);
}

/** Settings "Mood glow" toggle, live. Default ON. */
export function useMoodGlowEnabled(): boolean {
  return useSyncExternalStore(
    (listener) => onMoodGlowToggle(() => listener()),
    moodGlowEnabled,
    () => true,
  );
}

/** True while real playback amplitude drives her lips (analyser paths). */
export function useVoiceAmplitudeActive(): boolean {
  return useSyncExternalStore(onVoiceAmplitudeChange, voiceAmplitudeActive, () => false);
}

/**
 * CSS variables for one avatar surface: --mood-color / --mood-glow /
 * --mood-core resolved from sentiment + avatar state + kids guard.
 * Pair with the .mood-glow class (globals.css) so colour changes
 * melt over ~2s. Returns undefined when the toggle is OFF — the
 * surface then renders exactly as it did before this pack.
 */
export function moodGlowVars(
  sentiment: MoodGlowState,
  avatarState: AvatarState,
  kids: boolean,
  enabled: boolean,
): CSSProperties | undefined {
  if (!enabled) return undefined;
  const colors = MOOD_GLOW_COLORS[resolveMoodGlow(sentiment, avatarState, kids)];
  return {
    "--mood-color": colors.color,
    "--mood-glow": colors.glow,
    "--mood-core": colors.core,
  } as CSSProperties;
}
