/**
 * fal.ai intent detection — pure word lists, no network, no fal import,
 * so the chat UI (client) and the server can both use it.
 *
 * A fal generation needs TWO things: an attached photo AND words asking
 * to make something from it. "meri photo kaisi hai" (a question) never
 * triggers it; "meri is photo se video banao" does. When both an image
 * noun and a video noun appear, the VIDEO wins — the user asked for the
 * photo to become a video ("photo se video banao").
 */

export type FalKind = "image" | "video";

const VIDEO_NOUNS = [
  "video", "videos", "reel", "reels", "clip", "clips", "animation", "movie",
  "short", "shorts", "वीडियो", "विडियो", "रील",
];

const IMAGE_NOUNS = [
  "image", "images", "tasveer", "tasvir", "photo", "photos", "picture",
  "pictures", "pic", "pics", "painting", "sketch", "poster", "wallpaper",
  "drawing", "illustration", "फोटो", "तस्वीर", "इमेज", "चित्र", "पोस्टर",
];

const GEN_VERBS = [
  "banao", "bana", "banado", "bnao", "bnado", "create", "make", "draw",
  "generate", "dikhao", "dikhado", "badlo", "badal", "convert",
  "बनाओ", "बना", "दिखाओ", "बदलो",
];

/**
 * "meri is photo se video banao" → "video".
 * "meri photo se ek achhi image banao" → "image".
 * Anything else (questions, plain chat) → null.
 * The caller must ALSO check that a photo is attached — this function
 * only reads the words, never the attachment.
 */
export function detectFalIntent(text: string): FalKind | null {
  const lower = (text ?? "").toLowerCase();
  const tokens = lower.split(/[\s,!.?;:'"()]+/).filter(Boolean);
  const hasVerb =
    GEN_VERBS.some((v) => tokens.includes(v)) ||
    lower.includes("bana do") ||
    lower.includes("bana kar") ||
    lower.includes("bana ke") ||
    lower.includes("bana de") ||
    lower.includes("convert kar");
  if (!hasVerb) return null;
  if (VIDEO_NOUNS.some((n) => tokens.includes(n))) return "video";
  if (IMAGE_NOUNS.some((n) => tokens.includes(n))) return "image";
  return null;
}
