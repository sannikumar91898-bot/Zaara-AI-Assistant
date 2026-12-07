/**
 * Avatar config — ONE face, everywhere.
 * The image file never changes. Outfits may change later; the face never does.
 */
import type { AvatarExpression, AvatarState } from "@/lib/types";

export const AVATAR = {
  /** The single source image for Zaara's face. */
  imageSrc: "/avatar/zaara-face.webp",
  alt: "Zaara",
  /** Brand description of the face (for alt text / docs). */
  description: "Young adult woman, anime style, long black hair, pink shirt, warm smile.",
  /** Motion is gentle by default and can be turned off in Settings. */
  defaultMotion: true,
} as const;

export const AVATAR_STATE_LABEL_KEY: Record<AvatarState, string> = {
  idle: "avatar.idle",
  listening: "avatar.listening",
  thinking: "avatar.thinking",
  speaking: "avatar.speaking",
};

export function expressionForState(state: AvatarState): AvatarExpression {
  switch (state) {
    case "speaking":
      return "happy";
    case "listening":
      return "listening";
    case "thinking":
      return "thinking";
    default:
      return "neutral";
  }
}
