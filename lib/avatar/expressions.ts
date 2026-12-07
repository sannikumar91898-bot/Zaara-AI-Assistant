import type { AvatarExpression } from "@/lib/types";

/**
 * Expressions are CSS treatments of the SAME face image — no extra images.
 * Happy: a little brighter and warmer. Thinking: slightly tilted, softer.
 * Listening: a gentle glow ring. Neutral: the plain face.
 */
export const EXPRESSION_STYLES: Record<AvatarExpression, { img: string; ring: string }> = {
  happy: {
    img: "brightness-[1.04] saturate-[1.08]",
    ring: "ring-blush-300",
  },
  thinking: {
    img: "brightness-[0.99] saturate-[0.95]",
    ring: "ring-zaara-200",
  },
  listening: {
    img: "brightness-[1.02]",
    ring: "ring-zaara-300",
  },
  neutral: {
    img: "",
    ring: "ring-zaara-100",
  },
};

export const EXPRESSION_ROTATION: Record<AvatarExpression, string> = {
  happy: "rotate-0",
  thinking: "-rotate-2",
  listening: "rotate-0",
  neutral: "rotate-0",
};

export function expressionStyle(expression: AvatarExpression): {
  img: string;
  ring: string;
  rotation: string;
} {
  const style = EXPRESSION_STYLES[expression];
  return { img: style.img, ring: style.ring, rotation: EXPRESSION_ROTATION[expression] };
}
