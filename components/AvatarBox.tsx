"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AVATAR, expressionForState } from "@/lib/avatar/config";
import { expressionStyle } from "@/lib/avatar/expressions";
import { animationClassFor, orbGlowClassFor } from "@/lib/avatar/animation";
import { moodGlowVars, useMoodGlow, useMoodGlowEnabled, useVoiceAmplitudeActive } from "@/components/MoodGlow";
import { useLanguage } from "@/lib/i18n";
import type { AvatarState } from "@/lib/types";

interface AvatarBoxProps {
  state: AvatarState;
  motionEnabled?: boolean;
  size?: number;
  /** Hide the state line (and speaking bars) for a clean centered look. Defaults to true. */
  showState?: boolean;
  /**
   * Fluid mode: the circle fills its parent (which must set the size,
   * e.g. an aspect-square box) instead of using the fixed `size` px.
   * Used by the call overlay, where Zaara is the hero of the screen.
   */
  fluid?: boolean;
  /** Kids mode: mood glow stays gentle (happy/calm only, never red). */
  kids?: boolean;
}

/**
 * Zaara's face — always the SAME image. State changes only the
 * CSS treatment (expression + gentle motion), never the face itself.
 *
 * MOOD GLOW 2026-12-12 (SANNI): the halo behind her carries her
 * feeling as light — golden when happy, red when he is angry
 * ("wo pura laal ho jaati"), soft blue when sad, and the full set
 * (lib/mood-glow.ts). Colours melt over ~2s via --mood-color.
 * Settings "Mood glow" OFF restores the old static teal orb exactly.
 * Lip-sync: while real playback amplitude arrives (Live / server
 * voice analysers) her mouth overlay follows --mouth-open; on
 * browser-TTS fallback the CSS speaking animation runs instead.
 */
export default function AvatarBox({
  state,
  motionEnabled = true,
  size = 192,
  showState = true,
  fluid = false,
  kids = false,
}: AvatarBoxProps) {
  const { t } = useLanguage();
  const expression = expressionForState(state);
  const style = expressionStyle(expression);
  const animation = animationClassFor(state, motionEnabled);
  const orbGlow = orbGlowClassFor(state, motionEnabled);
  const mood = useMoodGlow();
  const moodGlowOn = useMoodGlowEnabled();
  const amplitudeLive = useVoiceAmplitudeActive();
  const glowVars = moodGlowVars(mood, state, kids, moodGlowOn);

  const stateKey =
    state === "speaking"
      ? "avatar.speaking"
      : state === "listening"
        ? "avatar.listening"
        : state === "thinking"
          ? "avatar.thinking"
          : "avatar.idle";

  // Thinking gets a slow, gentle sway on top of the tilt — CSS only,
  // same face, and fully off when motion is disabled in Settings.
  const thinkingSway = state === "thinking" && motionEnabled ? "avatar-think" : "";

  // Irregular blinking — a fixed 4.5s metronome reads as a machine;
  // a person blinks every ~2.4–5.8s, sometimes twice. Pauses while
  // the tab is hidden and under prefers-reduced-motion.
  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    if (!motionEnabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (cancelled) return;
      timer = setTimeout(
        () => {
          if (cancelled) return;
          if (document.visibilityState === "visible") {
            setBlinking(true);
            setTimeout(() => {
              if (!cancelled) setBlinking(false);
            }, 140);
            // Occasional double-blink, like a real person.
            if (Math.random() < 0.18) {
              setTimeout(() => {
                if (cancelled) return;
                setBlinking(true);
                setTimeout(() => {
                  if (!cancelled) setBlinking(false);
                }, 140);
              }, 320);
            }
          }
          schedule();
        },
        2400 + Math.random() * 3400,
      );
    };
    schedule();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [motionEnabled]);

  const lidStyle = (left: string, top: string) => ({
    left,
    top,
    width: "11%",
    height: "5%",
    transformOrigin: "top center",
    transform: blinking ? "scaleY(1)" : "scaleY(0)",
    transition: "transform 90ms ease-in-out",
  });

  return (
    <div className={`flex flex-col items-center gap-3 ${fluid ? "h-full w-full" : ""}`}>
      <div
        className={`relative ${fluid ? "h-full w-full" : ""} ${glowVars ? "mood-glow" : ""}`}
        style={glowVars}
      >
        {/* Halo behind the face. Mood glow ON: radial gradient in her
            current mood colour (--mood-glow centre, --mood-core mid),
            breathing slowly, melting between moods over ~2s. OFF: the
            old static teal/blue orb, unchanged. A separate element
            behind the circle, so it never fights the face animations. */}
        {glowVars ? (
          <span
            aria-hidden
            className={`absolute rounded-full blur-md ${fluid ? "-inset-8" : "-inset-6"} ${
              motionEnabled ? "animate-mood-glow-breathe" : "opacity-80"
            }`}
            style={{
              background:
                "radial-gradient(circle, var(--mood-glow) 0%, var(--mood-core) 45%, transparent 72%)",
            }}
          />
        ) : (
          <span
            aria-hidden
            className={`absolute rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.9)_0%,rgba(59,130,246,0.6)_40%,rgba(45,212,191,0.3)_65%,transparent_85%)] blur-md ${
              fluid ? "-inset-8" : "-inset-6"
            } ${orbGlow || "opacity-70"}`}
          />
        )}
        <div
          className={`relative overflow-hidden rounded-full ring-4 ${style.ring} ${style.rotation} ${animation} ${thinkingSway} transition-all duration-300 ${
            fluid ? "h-full w-full" : ""
          }`}
          style={{
            ...(fluid ? {} : { width: size, height: size }),
            // Mood light spills onto the ring edge — box-shadow in
            // her mood colour, melting with the halo.
            ...(glowVars
              ? { boxShadow: "0 0 34px 4px var(--mood-glow), 0 0 90px 18px var(--mood-core)" }
              : {}),
          }}
        >
          <Image
            src={AVATAR.imageSrc}
            alt={t("avatar.alt")}
            width={fluid ? 720 : size}
            height={fluid ? 720 : size}
            priority
            className={`h-full w-full object-cover ${style.img}`}
          />
          {state === "listening" && (
            <span className="absolute inset-0 rounded-full animate-pulse-ring" aria-hidden />
          )}
          {/* Blinking eyelids + lip-sync mouth — free CSS overlays placed
              exactly over her real eyes and mouth (measured on the photo:
              eyes ~40%/59% x, ~40% y; mouth ~49.5% x, ~56% y). No second
              photo needed, face never changes. Lids shut at irregular
              human intervals; the mouth follows real voice amplitude
              when an analyser path is playing, else the CSS speaking
              animation. */}
          {motionEnabled && (
            <>
              <span
                aria-hidden
                className="pointer-events-none absolute rounded-[50%] border-b-2 border-[#2a1d1a] bg-[#f9dfd2]"
                style={lidStyle("34.3%", "38%")}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute rounded-[50%] border-b-2 border-[#2a1d1a] bg-[#f9dfd2]"
                style={lidStyle("53.6%", "37.5%")}
              />
            </>
          )}
          {motionEnabled && state === "speaking" && (
            <span
              aria-hidden
              className={`pointer-events-none absolute rounded-[40%_40%_60%_60%] border border-[#e0968c] bg-[#a8424b] ${
                amplitudeLive ? "" : "animate-avatar-lipsync"
              }`}
              style={{
                left: "45.8%",
                top: "54.7%",
                width: "7.5%",
                height: "2.8%",
                transformOrigin: "center",
                ...(amplitudeLive
                  ? {
                      transform:
                        "scaleY(calc(0.15 + var(--mouth-open, 0) * 1.15)) scaleX(calc(0.92 + var(--mouth-open, 0) * 0.14))",
                    }
                  : {}),
              }}
            />
          )}
        </div>
      </div>
      {showState && (
        <p className="text-sm font-medium text-zaara-700" aria-live="polite">
          {t(stateKey)}
        </p>
      )}
      {showState && state === "speaking" && (
        <div className="flex items-end gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="w-1.5 rounded-full bg-blush-400 animate-avatar-bob"
              style={{ height: `${10 + ((i * 7) % 14)}px`, animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
