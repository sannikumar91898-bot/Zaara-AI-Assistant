"use client";

import { memo } from "react";
import AvatarBox from "@/components/AvatarBox";
import { useLanguage } from "@/lib/i18n";
import { assistantDisplayName } from "@/lib/persona";
import type { AvatarState } from "@/lib/types";

/**
 * Zaara's "stage" at the top of the chat — she stays present while you
 * talk, like a video call. Same face image as everywhere else, only CSS
 * motion.
 *
 * FIX (live failure 2026-12-10): this used to be `sticky top-[122px]`
 * with a TRANSPARENT background — while scrolling, message text slid
 * underneath the ~100px avatar and the avatar covered the words
 * ("Seedhe shabdon me kahein..." line was hidden). It is now STATIC
 * in the normal flow (it scrolls away with the chat, like every other
 * row), with a solid black background and a small 48px face, so it
 * can NEVER overlap message text — phone or desktop.
 *
 * States reuse the avatar.* locale keys: "Zaara yahin hai",
 * "Zaara soch rahi hai", "Zaara bol rahi hai", "Zaara sun rahi hai".
 */
function AvatarStage({
  state,
  motionEnabled = true,
  assistantName,
  kids = false,
}: {
  state: AvatarState;
  motionEnabled?: boolean;
  /** Kids mode: mood glow stays gentle (happy/calm only, never red). */
  kids?: boolean;
  /** The name this user gave her in chat — defaults to her real name, "Zaara". */
  assistantName?: string;
}) {
  const { t } = useLanguage();
  const name = assistantDisplayName(assistantName);
  const stateKey =
    state === "speaking"
      ? "avatar.speaking"
      : state === "listening"
        ? "avatar.listening"
        : state === "thinking"
          ? "avatar.thinking"
          : "avatar.idle";
  const status = name === "Zaara" ? t(stateKey) : t(stateKey).replace("Zaara", name);

  return (
    <div className="border-b border-white/10 bg-black px-4 py-2.5">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
        <AvatarBox state={state} motionEnabled={motionEnabled} size={48} showState={false} kids={kids} />
        <div className="min-w-0">
          <p className="text-base font-semibold text-[#ececec]">{name}</p>
          <p className="truncate text-sm text-[#b4b4b4]" aria-live="polite">
            {status}
          </p>
          {state === "speaking" && (
            <div className="mt-1.5 flex items-end gap-1" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-blush-400 animate-avatar-bob"
                  style={{ height: `${8 + ((i * 7) % 12)}px`, animationDelay: `${i * 0.12}s` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// PERF 2026-12-12: header/avatar skip re-render on typing.
export default memo(AvatarStage);
