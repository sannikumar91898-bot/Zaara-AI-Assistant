"use client";

import Image from "next/image";
import { AVATAR, expressionForState } from "@/lib/avatar/config";
import { expressionStyle } from "@/lib/avatar/expressions";
import { animationClassFor } from "@/lib/avatar/animation";
import { useLanguage } from "@/lib/i18n";
import type { AvatarState } from "@/lib/types";

interface AvatarBoxProps {
  state: AvatarState;
  motionEnabled?: boolean;
  size?: number;
  /** Hide the state line (and speaking bars) for a clean centered look. Defaults to true. */
  showState?: boolean;
}

/**
 * Zaara's face — always the SAME image. State changes only the
 * CSS treatment (expression + gentle motion), never the face itself.
 */
export default function AvatarBox({ state, motionEnabled = true, size = 192, showState = true }: AvatarBoxProps) {
  const { t } = useLanguage();
  const expression = expressionForState(state);
  const style = expressionStyle(expression);
  const animation = animationClassFor(state, motionEnabled);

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
    <div className="flex flex-col items-center gap-3">
      <div
        className={`relative overflow-hidden rounded-full ring-4 ${style.ring} ${style.rotation} ${animation} ${thinkingSway} transition-all duration-300`}
        style={{ width: size, height: size }}
      >
        <Image
          src={AVATAR.imageSrc}
          alt={t("avatar.alt")}
          width={size}
          height={size}
          priority
          className={`h-full w-full object-cover ${style.img}`}
        />
        {state === "listening" && (
          <span className="absolute inset-0 rounded-full animate-pulse-ring" aria-hidden />
        )}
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
