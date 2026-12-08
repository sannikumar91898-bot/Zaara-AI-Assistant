"use client";

import AvatarBox from "@/components/AvatarBox";
import { useLanguage } from "@/lib/i18n";
import { assistantDisplayName } from "@/lib/persona";
import type { AvatarState } from "@/lib/types";

/**
 * Zaara's "stage" at the top of the chat — she stays present while you
 * talk, like a video call. Same face image as everywhere else, only CSS
 * motion. Sticky, so she never scrolls away mid-conversation.
 *
 * States reuse the avatar.* locale keys: "Zaara yahin hai",
 * "Zaara soch rahi hai", "Zaara bol rahi hai", "Zaara sun rahi hai".
 */
export default function AvatarStage({
  state,
  motionEnabled = true,
  assistantName,
}: {
  state: AvatarState;
  motionEnabled?: boolean;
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
    <div className="sticky top-[122px] z-10 -mx-4 bg-transparent px-4 py-2.5">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
        <AvatarBox state={state} motionEnabled={motionEnabled} size={88} showState={false} />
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
