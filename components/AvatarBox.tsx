"use client";

import Image from "next/image";
import { AVATAR, expressionForState } from "@/lib/avatar/config";
import { expressionStyle } from "@/lib/avatar/expressions";
import { animationClassFor, orbGlowClassFor } from "@/lib/avatar/animation";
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
}

/**
 * Zaara's face — always the SAME image. State changes only the
 * CSS treatment (expression + gentle motion), never the face itself.
 */
export default function AvatarBox({
  state,
  motionEnabled = true,
  size = 192,
  showState = true,
  fluid = false,
}: AvatarBoxProps) {
  const { t } = useLanguage();
  const expression = expressionForState(state);
  const style = expressionStyle(expression);
  const animation = animationClassFor(state, motionEnabled);
  const orbGlow = orbGlowClassFor(state, motionEnabled);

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

  return (
    <div className={`flex flex-col items-center gap-3 ${fluid ? "h-full w-full" : ""}`}>
      <div className={`relative ${fluid ? "h-full w-full" : ""}`}>
        {/* Orb glow — soft teal/blue halo around the face, NOVA-style.
            A separate element behind the circle, so it never fights the
            face animations. The gradient stays BRIGHT at the radius just
            outside the photo (the old one faded to transparent there, so
            only a faint blurred tail showed and the halo looked black).
            Static and soft when motion is off. */}
        <span
          aria-hidden
          className={`absolute rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.9)_0%,rgba(59,130,246,0.6)_40%,rgba(45,212,191,0.3)_65%,transparent_85%)] blur-md ${
            fluid ? "-inset-8" : "-inset-6"
          } ${orbGlow || "opacity-70"}`}
        />
        <div
          className={`relative overflow-hidden rounded-full ring-4 ${style.ring} ${style.rotation} ${animation} ${thinkingSway} transition-all duration-300 ${
            fluid ? "h-full w-full" : ""
          }`}
          style={fluid ? undefined : { width: size, height: size }}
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
              photo needed, face never changes. Lids shut briefly every
              4.5s; the mouth only shows and moves while she speaks. */}
          {motionEnabled && (
            <>
              <span
                aria-hidden
                className="pointer-events-none absolute rounded-[50%] border-b-2 border-[#2a1d1a] bg-[#f9dfd2] animate-avatar-blink"
                style={{ left: "34.3%", top: "38%", width: "11%", height: "5%", transformOrigin: "top center" }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute rounded-[50%] border-b-2 border-[#2a1d1a] bg-[#f9dfd2] animate-avatar-blink"
                style={{ left: "53.6%", top: "37.5%", width: "11%", height: "5%", transformOrigin: "top center" }}
              />
            </>
          )}
          {motionEnabled && state === "speaking" && (
            <span
              aria-hidden
              className="pointer-events-none absolute rounded-[40%_40%_60%_60%] border border-[#e0968c] bg-[#a8424b] animate-avatar-lipsync"
              style={{ left: "45.8%", top: "54.7%", width: "7.5%", height: "2.8%", transformOrigin: "center" }}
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
