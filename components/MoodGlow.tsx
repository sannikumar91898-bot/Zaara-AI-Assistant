"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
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
 * --mood-core plus the multi-colour palette --mood-c1..c4, resolved
 * from sentiment + avatar state + kids guard. Pair with the
 * .mood-glow class (globals.css) so colour changes melt over ~2s.
 * Returns undefined when the toggle is OFF — the surface then
 * renders exactly as it did before this pack.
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
    "--mood-c1": colors.palette[0],
    "--mood-c2": colors.palette[1],
    "--mood-c3": colors.palette[2],
    "--mood-c4": colors.palette[3],
  } as CSSProperties;
}

/**
 * The multi-colour animated halo (SANNI 2026-12-12: "ek hee colour
 * nhi multiple colours", "Animation jaysa"). Two composited layers
 * behind the avatar, both transform/opacity only — no filter, no
 * layout, no paint thrash on a slow phone:
 * - .mood-halo-spin: a conic gradient of her 4-colour mood palette
 *   rotating slowly like living light, edge faded by a static mask.
 * - .mood-halo-core: the radial centre, brightening with her real
 *   voice amplitude (--mouth-open) while she speaks, calm otherwise.
 * The wrapper drifts/breathes on an irregular cycle. Animation
 * pauses while the tab is hidden; the call overlay unmounts the
 * halo when the call closes, so it costs nothing then.
 * Caller positions it (absolute + inset via className) and must set
 * the --mood-* variables on an ancestor (moodGlowVars + .mood-glow).
 */
export function MoodHalo({
  className = "",
  animated = true,
}: {
  className?: string;
  /** False = still multi-colour light (motion off in Settings). */
  animated?: boolean;
}) {
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState === "visible");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  const running = animated && tabVisible;
  return (
    <span
      aria-hidden
      className={`mood-halo pointer-events-none absolute ${running ? "mood-halo-drift" : ""} ${className}`}
    >
      <span className={`mood-halo-spin ${running ? "mood-halo-spin-run" : ""}`} />
      <span className="mood-halo-core" />
    </span>
  );
}
