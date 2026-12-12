import { resolveMoodGlow, type MoodGlowState } from "@/lib/mood-glow";
import type { AssistantTone, AvatarState } from "@/lib/types";

/**
 * World scenes — SANNI 2026-12-12 13:30 IST: "Uske pss duniya ka
 * sabhi colour ho har image jo insaan ko pasand itna pyar khubsurat
 * ho" — she should have all the world's colours and every beloved
 * human image/scene, full of love and beauty: sunset sky, stars,
 * rose, rain, mountains, sea.
 *
 * So behind Zaara there is now a small recognisable world, drawn
 * with CSS/SVG only (components/MoodScene.tsx): no image downloads,
 * no external assets, zero cost, and it works on very slow mobile
 * data. She controls it entirely — the user presses nothing:
 *
 *   1. Conversation cue — if the words mention the sea, rain,
 *      roses, stars... that scene comes, like she heard and the
 *      world answered. Words only (Hindi / Hinglish / English /
 *      Devanagari + emoji), on-device, instant. Honest limit: this
 *      is keyword matching, not understanding; a cue fades after
 *      ~2 minutes (WORLD_CUE_FRESH_MS) so one mention cannot pin
 *      the world forever.
 *   2. Her mood — the same 9-mood sentiment that drives the
 *      multi-colour halo (lib/mood-glow.ts): loving/shy -> rose
 *      garden, sad -> gentle rain (starry night after dark),
 *      angry -> ember sunset, tired -> starry moon, surprised ->
 *      rainbow, thinking -> mountains. Camera is NOT a scene
 *      source — no mood signal exists in code for the UI, and none
 *      is faked here.
 *   3. Calm/happy — the world slowly rotates through scenes that
 *      suit the time of day and her tone (dawn in the morning,
 *      sea by day, sunset in the evening, stars at night), one
 *      slow crossfade every ~45s. Rotation pauses while the tab
 *      is hidden and never runs for reduced-motion users.
 *
 * Kids mode stays gentle: the rose garden (a loving scene) becomes
 * a rainbow, and mood input arrives already sanitised to
 * happy/calm by resolveMoodGlow — never angry, never sad.
 *
 * Settings -> Appearance -> "World scenes", default ON. OFF (or
 * the existing "Mood background" OFF) restores the previous
 * abstract mood scenes exactly; the mood-glow halo is untouched
 * either way. Her face/avatar photo never changes.
 */

export type WorldSceneId =
  | "sunset"
  | "stars"
  | "roses"
  | "rain"
  | "mountains"
  | "sea"
  | "rainbow"
  | "dawn";

export const WORLD_SCENE_IDS: WorldSceneId[] = [
  "sunset",
  "stars",
  "roses",
  "rain",
  "mountains",
  "sea",
  "rainbow",
  "dawn",
];

export interface WorldSceneMeta {
  /** English label (UI chrome is English; used in docs/tests). */
  label: string;
  /** Multi-colour family of the scene — never one flat colour. */
  palette: [string, string, string, string];
  /** Gentle enough for kids mode as-is. */
  kidsOk: boolean;
}

export const WORLD_SCENES: Record<WorldSceneId, WorldSceneMeta> = {
  sunset: {
    label: "Golden sunset",
    palette: ["#f59e0b", "#f97316", "#ec4899", "#7c3aed"],
    kidsOk: true,
  },
  stars: {
    label: "Starry universe",
    palette: ["#e0f2fe", "#93c5fd", "#a78bfa", "#2dd4bf"],
    kidsOk: true,
  },
  roses: {
    label: "Rose garden",
    palette: ["#fb7185", "#f43f5e", "#f9a8d4", "#86efac"],
    // A loving/romantic scene — kids mode shows a rainbow instead.
    kidsOk: false,
  },
  rain: {
    label: "Gentle rain",
    palette: ["#93c5fd", "#60a5fa", "#a5b4fc", "#cbd5e1"],
    kidsOk: true,
  },
  mountains: {
    label: "Mountains",
    palette: ["#a78bfa", "#818cf8", "#e2e8f0", "#f9a8d4"],
    kidsOk: true,
  },
  sea: {
    label: "Sea waves",
    palette: ["#2dd4bf", "#38bdf8", "#2563eb", "#fde68a"],
    kidsOk: true,
  },
  rainbow: {
    label: "Rainbow aurora",
    palette: ["#f87171", "#fbbf24", "#34d399", "#a78bfa"],
    kidsOk: true,
  },
  dawn: {
    label: "Dawn",
    palette: ["#fde68a", "#fda4af", "#f9a8d4", "#93c5fd"],
    kidsOk: true,
  },
};

/** Slow crossfade between scenes — a melt, never a cut. */
export const WORLD_SCENE_CROSSFADE_MS = 2400;

/** Calm-world rotation cadence (paused when hidden / reduced motion). */
export const WORLD_SCENE_ROTATE_MS = 45_000;

/** A conversation cue holds its scene for about two minutes. */
export const WORLD_CUE_FRESH_MS = 120_000;

export function cueIsFresh(cueAt: number | undefined, now: number): boolean {
  return typeof cueAt === "number" && cueAt > 0 && now - cueAt < WORLD_CUE_FRESH_MS;
}

/* ------------------------------------------------------------------ */
/* Conversation cues — words only, on-device, instant.                 */
/* ------------------------------------------------------------------ */

interface CuePattern {
  tokens?: string[];
  phrases?: string[];
  emoji?: string[];
}

const CUE_PATTERNS: Record<WorldSceneId, CuePattern> = {
  sunset: {
    tokens: ["sunset", "suryast", "dhalta"],
    phrases: [
      "suraj doob", "suraj dhal", "doobta suraj", "shaam ka aasmaan",
      "sunset sky", "golden sky", "सूर्यास्त", "डूबता सूरज", "सूरज डूब",
    ],
    emoji: ["🌇", "🌆"],
  },
  stars: {
    tokens: ["taare", "tare", "stars", "star", "chand", "chaand", "moon", "universe", "brahmand", "aasmaan", "aasman", "sky", "galaxy"],
    phrases: [
      "taaron bhara", "taron bhara", "chandni raat", "starry night",
      "तारे", "चाँद", "चांद", "आसमान", "ब्रह्मांड",
    ],
    emoji: ["⭐", "🌙", "✨", "🌌", "🌠"],
  },
  roses: {
    tokens: ["gulab", "rose", "roses", "phool", "flower", "flowers", "garden", "bagicha", "bageecha"],
    phrases: ["gulab ka phool", "phoolon ka", "rose garden", "गुलाब", "फूल", "बगीचा"],
    emoji: ["🌹", "🌸", "🌺", "💐"],
  },
  rain: {
    tokens: ["barish", "baarish", "rain", "raining", "barsaat", "rimjhim"],
    phrases: ["barish ho rahi", "baarish ho rahi", "rain ho rahi", "बारिश", "बरसात", "रिमझिम"],
    emoji: ["🌧️", "🌦️", "☔"],
  },
  mountains: {
    tokens: ["pahad", "pahaad", "mountain", "mountains", "himalaya", "parvat", "waadi", "vadi", "valley"],
    phrases: ["pahadon me", "pahadon mein", "पहाड़", "पर्वत", "हिमालय", "वादी"],
    emoji: ["⛰️", "🏔️"],
  },
  sea: {
    tokens: ["samundar", "samandar", "sea", "ocean", "beach", "sagar", "lehar", "lehren", "waves"],
    phrases: ["samundar kinare", "sea shore", "समुद्र", "समुंदर", "सागर", "लहर"],
    emoji: ["🌊", "🏖️", "🐚"],
  },
  rainbow: {
    tokens: ["indradhanush", "rainbow", "aurora"],
    phrases: ["sat rang", "saat rang", "इंद्रधनुष", "सात रंग"],
    emoji: ["🌈"],
  },
  dawn: {
    tokens: ["subah", "savera", "dawn", "sunrise", "bhor"],
    phrases: ["suraj ug", "ugta suraj", "subah ki roshni", "सुबह", "सवेरा", "सूर्योदय", "उगता सूरज"],
    emoji: ["🌅", "🌄"],
  },
};

/**
 * The scene the words ask for, or null. Highest score wins; ties
 * break by WORLD_SCENE_IDS order so the result is deterministic.
 * Pure function, unit-tested.
 */
export function sceneCueFromText(text: string): WorldSceneId | null {
  if (!text || text.trim().length === 0) return null;
  const lower = ` ${text.toLowerCase()} `;
  const tokens = new Set(lower.split(/[\s,!.?;:'"()।]+/).filter(Boolean));
  let best: WorldSceneId | null = null;
  let bestScore = 0;
  for (const id of WORLD_SCENE_IDS) {
    const pattern = CUE_PATTERNS[id];
    let score = 0;
    for (const token of pattern.tokens ?? []) if (tokens.has(token)) score += 1;
    for (const phrase of pattern.phrases ?? []) if (lower.includes(phrase)) score += 2;
    for (const emoji of pattern.emoji ?? []) if (text.includes(emoji)) score += 2;
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

/** Kids mode: gentle scenes only — roses become a rainbow. */
export function sanitizeSceneForKids(scene: WorldSceneId): WorldSceneId {
  return WORLD_SCENES[scene].kidsOk ? scene : "rainbow";
}

export type DayPart = "morning" | "afternoon" | "evening" | "night";

/** Same boundaries as lib/mood-bg.ts timeOfDay. */
export function dayPart(hour: number): DayPart {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

/**
 * Calm/happy rotation pool: scenes that suit the time of day,
 * biased by her tone. Deterministic order; rotationIndex walks it.
 */
export function calmScenePool(hour: number, tone: AssistantTone, kids: boolean): WorldSceneId[] {
  const part = dayPart(hour);
  let pool: WorldSceneId[];
  if (part === "morning") pool = ["dawn", "rainbow", "mountains", "sea", "roses"];
  else if (part === "afternoon") pool = ["sea", "mountains", "rainbow", "roses", "dawn"];
  else if (part === "evening") pool = ["sunset", "roses", "sea", "stars", "rainbow"];
  else pool = ["stars", "sea", "mountains", "roses", "sunset"];
  if (tone === "playful") {
    // Lively first: rainbow/aurora leads wherever the day allows it.
    pool = ["rainbow", ...pool.filter((s) => s !== "rainbow")];
  } else if (tone === "warm" && part !== "night") {
    // Warm first: sunset/dawn/roses lead.
    const warmFirst: WorldSceneId = part === "morning" ? "dawn" : "sunset";
    pool = [warmFirst, ...pool.filter((s) => s !== warmFirst)];
  }
  return kids ? pool.filter((s) => WORLD_SCENES[s].kidsOk) : pool;
}

export interface WorldSceneInput {
  /** Resolved 9-mood state (already kids-sanitised by the caller). */
  mood: MoodGlowState;
  tone: AssistantTone;
  /** Local hour 0-23. */
  hour: number;
  /** Latest conversation text (his or hers), for scene cues. */
  cueText?: string;
  /** When that text arrived (ms epoch); stale cues are ignored. */
  cueAt?: number;
  /** Now (ms epoch) — injected so selection is deterministic. */
  now: number;
  /** Calm-world rotation step (0, 1, 2, ...). */
  rotationIndex?: number;
  kids: boolean;
}

/**
 * Which scene she shows. Priority: fresh conversation cue > her
 * mood > calm rotation by time of day + tone. Pure and
 * deterministic — same input, same scene. Unit-tested.
 */
export function selectWorldScene(input: WorldSceneInput): WorldSceneId {
  const { mood, tone, hour, kids } = input;
  const finish = (scene: WorldSceneId) => (kids ? sanitizeSceneForKids(scene) : scene);

  if (input.cueText && cueIsFresh(input.cueAt, input.now)) {
    const cue = sceneCueFromText(input.cueText);
    if (cue) return finish(cue);
  }

  const part = dayPart(hour);
  switch (mood) {
    case "loving":
    case "shy":
      return finish("roses");
    case "sad":
      return finish(part === "night" ? "stars" : "rain");
    case "angry":
      // Ember sunset, never a frightening storm — beauty, not fear.
      return finish("sunset");
    case "tired":
      return finish(part === "morning" ? "dawn" : "stars");
    case "surprised":
      return finish(part === "night" ? "stars" : "rainbow");
    case "thinking":
      return finish(part === "night" ? "stars" : "mountains");
    case "happy":
    case "calm":
    default: {
      const pool = calmScenePool(hour, tone, kids);
      const step = Math.max(0, Math.floor(input.rotationIndex ?? 0));
      return pool[step % pool.length];
    }
  }
}

/**
 * The mood the scene should follow. Same resolution as her halo
 * (kids-sanitised), with one difference: merely listening must not
 * flip the world to mountains every turn — only real thinking
 * does. An upset latest reply ("angry" scene mood) wins, matching
 * the previous abstract scene behaviour.
 */
export function sceneMoodFromGlow(
  sentiment: MoodGlowState,
  avatarState: AvatarState,
  sceneAngry: boolean,
  kids: boolean,
): MoodGlowState {
  if (sceneAngry && !kids) return "angry";
  const resolved = resolveMoodGlow(sentiment, avatarState, kids);
  if (resolved === "thinking" && avatarState === "listening") return "calm";
  return resolved;
}

/* ------------------------------------------------------------------ */
/* Toggle — Settings "World scenes", default ON (same pattern as     */
/* the "Mood glow" toggle in lib/mood-glow.ts).                        */
/* ------------------------------------------------------------------ */

export const WORLD_SCENES_KEY = "zaara.worldScenes.v1";

let enabledCache: boolean | null = null;
const enabledListeners = new Set<(on: boolean) => void>();

export function worldScenesEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  if (typeof window === "undefined") return true;
  try {
    enabledCache = window.localStorage.getItem(WORLD_SCENES_KEY) !== "0";
  } catch {
    enabledCache = true;
  }
  return enabledCache;
}

export function setWorldScenesEnabled(on: boolean): void {
  enabledCache = on;
  try {
    window.localStorage.setItem(WORLD_SCENES_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked — the toggle still works for this page load.
  }
  for (const listener of enabledListeners) listener(on);
}

export function onWorldScenesToggle(listener: (on: boolean) => void): () => void {
  enabledListeners.add(listener);
  return () => enabledListeners.delete(listener);
}
