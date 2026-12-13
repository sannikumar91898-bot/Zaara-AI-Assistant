/**
 * fal.ai intent detection — pure word lists, no network, no fal import,
 * so the chat UI (client) and the server can both use it.
 *
 * A fal generation needs TWO things: an attached photo AND words asking
 * to make something from it. "meri photo kaisi hai" (a question) never
 * triggers it; "meri is photo se video banao" does. When both an image
 * noun and a video noun appear, the VIDEO wins — the user asked for the
 * photo to become a video ("photo se video banao").
 *
 * LIVE FIX 2026-12-10 (video trigger bug): SANNI uploaded his photo and
 * asked for a video, but Zaara answered in text that she cannot make
 * videos — the fal route never fired. Two causes, both fixed here:
 * 1. The verb list missed common forms — "banane", "banake", "banana",
 *    "banaunga", "chahiye", "kar do" — so "is photo se video banane"
 *    matched nothing. All of them now count as make-words.
 * 2. A bare video noun with no verb at all ("is photo ka video") also
 *    missed. With a photo attached, a video word alone now means
 *    "make a video" — unless the words are clearly a question about a
 *    video that already exists ("ye video kaisa hai" stays a question).
 * Guard: content-pack requests ("aaj ka Reel pack banao", "Shorts pack
 * banao") contain the word "pack" and must NEVER trigger fal — they go
 * to the content-pack branch, not to image/video generation.
 */

import { detectNasaCommand } from "./nasa-intent";

export type FalKind = "image" | "video";

const VIDEO_NOUNS = [
  "video", "videos", "reel", "reels", "clip", "clips", "animation", "movie",
  "short", "shorts", "motion", "vdo",
  "वीडियो", "विडियो", "रील",
  // LIVE FIX 2026-12-11 (round 3): SANNI asks for an "avatar" from his
  // photo — "avatar banao" / "mera avatar banao" / "is photo ka avatar
  // banao". An avatar here is an animated video of the person, so it
  // routes to the image-to-video endpoint, never to a still image.
  // Before this, "avatar banao" matched NO noun and fell through to a
  // plain text reply (the photo just got described by vision), and
  // "is photo ka avatar banao" wrongly became a still image.
  "avatar", "avatars", "avataar", "avtaar", "अवतार",
  "animate", "animated", "एनिमेट",
];

const IMAGE_NOUNS = [
  "image", "images", "tasveer", "tasvir", "photo", "photos", "picture",
  "pictures", "pic", "pics", "painting", "sketch", "poster", "wallpaper",
  "drawing", "illustration", "फोटो", "तस्वीर", "इमेज", "चित्र", "पोस्टर",
];

const GEN_VERBS = [
  "banao", "bana", "banado", "bnao", "bnado", "create", "make", "draw",
  "generate", "dikhao", "dikhado", "badlo", "badal", "convert",
  // LIVE FIX: verb forms SANNI actually uses — "video banane",
  // "video banake do", "mujhe video chahiye", "video banaunga".
  "banane", "banake", "banana", "banaunga", "banaungi", "banayenge",
  "banega", "banegi", "chahiye", "chahie", "karna", "karne", "bna",
  "बनाओ", "बना", "दिखाओ", "बदलो", "बनाने", "बनाकर", "चाहिए",
];

const GEN_PHRASES = [
  "bana do", "bana kar", "bana ke", "bana de", "convert kar",
  "kar do", "kar de", "banane ka", "banane ke", "video bana",
  "bana ke do", "bna do", "bna de",
];

/**
 * Direct orders — "banao", "bana do", "make". These ALWAYS win, even
 * when the text also has a question word. Soft forms ("banega",
 * "chahiye", "banane") are wants, not orders: a question word next
 * to them ("kaisa banega batao") means the user is asking, not
 * telling — so no generation happens and no fal.ai credit is spent.
 */
const IMPERATIVE_VERBS = [
  "banao", "banado", "bnao", "bnado", "create", "make", "draw", "generate",
  "dikhao", "dikhado", "badlo", "badal", "convert",
  "बनाओ", "दिखाओ", "बदलो",
];

const IMPERATIVE_PHRASES = ["bana do", "bana de", "bna do", "bna de", "kar do", "kar de"];

/** Words that make the text a question about something, not a request to make it. */
const QUESTION_WORDS = [
  "kaisi", "kaisa", "kaise", "kya", "batao", "bataiye", "kab", "kyun", "kyu",
  "kaun", "kahan", "lagta", "lagti",
  "कैसी", "कैसा", "कैसे", "क्या", "बताओ", "बताइए", "कब", "क्यों", "कौन",
  "कहाँ", "लगता", "लगती",
];

/**
 * "meri is photo se video banao" → "video".
 * "is photo se video banane" → "video" (verb form, LIVE FIX).
 * "is photo ka video" → "video" (bare video noun + attached photo).
 * "avatar banao" / "mera avatar banao" / "is photo ka avatar banao"
 *   → "video" (LIVE FIX 2026-12-11 round 3: an avatar from your photo
 *   is an animated video, so it routes to image-to-video, never to a
 *   still image and never to a plain text reply).
 * "meri photo se ek achhi image banao" → "image".
 * "aaj ka Reel pack banao" → null (content pack, never fal).
 * "meri photo kaisi hai" → null (a question, not a request).
 * "ye video kaisa hai" → null (question about an existing video).
 * Anything else (questions, plain chat) → null.
 * The caller must ALSO check that a photo is attached — this function
 * only reads the words, never the attachment.
 */
export function detectFalIntent(text: string): FalKind | null {
  // ROUTING FIX 2026-12-13: NASA intent wins over fal/video.
  // "aaj ki NASA photo dikhao" is APOD, not "make media from my
  // photo" — never ask for an upload, never spend fal credit.
  if (detectNasaCommand(text ?? "")) return null;
  const lower = (text ?? "").toLowerCase();
  const tokens = lower.split(/[\s,!.?;:'"()]+/).filter(Boolean);
  // Content packs are a different feature — "Reel pack banao" must go
  // to the content-pack branch, never to image/video generation.
  if (tokens.includes("pack")) return null;
  const hasVideoNoun = VIDEO_NOUNS.some((n) => tokens.includes(n));
  const hasImageNoun = IMAGE_NOUNS.some((n) => tokens.includes(n));
  if (!hasVideoNoun && !hasImageNoun) return null;
  const isQuestion = QUESTION_WORDS.some((q) => tokens.includes(q));
  const hasImperative =
    IMPERATIVE_VERBS.some((v) => tokens.includes(v)) ||
    IMPERATIVE_PHRASES.some((p) => lower.includes(p));
  const hasVerb =
    GEN_VERBS.some((v) => tokens.includes(v)) ||
    GEN_PHRASES.some((p) => lower.includes(p));
  if (hasVerb) {
    // A question vetoes soft verb forms ("kaisa banega batao" asks,
    // it does not order) — but a direct order ("banao", "bana do")
    // always wins, question word or not.
    if (isQuestion && !hasImperative) return null;
    if (hasVideoNoun) return "video";
    return "image";
  }
  // No make-word: a bare video noun only fires when the photo is named
  // too ("is photo ka video") and it is not a question. "video upload
  // karo youtube par" has no photo word, so it stays a publish
  // request, never a generation.
  if (hasVideoNoun && hasImageNoun && !isQuestion) return "video";
  return null;
}

/**
 * Does the text name a photo at all ("meri is photo se video banao")?
 * Used for the cross-chat fallback: a user pointing at a photo they
 * sent before — in a different chat — still means THEIR photo, so the
 * last saved photo may be used. A bare "video banao" names no photo,
 * so it never triggers that fallback (it asks for the photo instead).
 */
export function mentionsPhoto(text: string): boolean {
  const tokens = (text ?? "").toLowerCase().split(/[\s,!.?;:'"()]+/).filter(Boolean);
  return IMAGE_NOUNS.some((n) => tokens.includes(n));
}
