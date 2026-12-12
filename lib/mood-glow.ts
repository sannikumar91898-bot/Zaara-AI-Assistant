import { voiceDiagLog } from "@/lib/voice-diagnostics";
import type { AvatarState } from "@/lib/types";

/**
 * Mood glow + lip-sync pack — SANNI 2026-12-12.
 *
 * His spec, in his words: CSS Variables (--mood-color); extract
 * sentiment (happy, angry, sad) from the AI text response; change
 * the root CSS variable; smooth box-shadow / radial-gradient glow
 * behind the avatar (happy #FFD700 golden, angry #FF3B30 red).
 * "Gussa karta hun wo pura laal ho jaati ek real female jaysa" —
 * when he is angry she turns red, like a real person. And: "Har
 * mood ke liye ready rahe wo" — she must be ready for EVERY mood,
 * so the set is complete, not just happy/angry/sad.
 *
 * How it works, honestly:
 * - Sentiment is a fast on-device keyword/pattern classifier over
 *   Hindi / Hinglish / English / Devanagari text + emoji. No API
 *   call, no quota burn, no mind-reading — words only. Sources, in
 *   priority order: Live-call transcripts (her caption + his interim
 *   speech), classic-call caption/interim, then chat messages. There
 *   is NO camera mood detector in code (the vision model reads mood
 *   in conversation, but exposes no signal to the UI), so camera is
 *   not a source — transcript sentiment is. Noted, not faked.
 * - The mood travels as CSS variables (--mood-color / --mood-glow /
 *   --mood-core, plus the multi-colour palette --mood-c1..c4)
 *   registered with @property in globals.css, so a mood change MELTS
 *   over ~2s instead of snapping. Older browsers without @property
 *   flip instantly; nothing breaks. The halo itself is a slowly
 *   rotating conic gradient of the palette (components/MoodGlow.tsx
 *   MoodHalo + .mood-halo-* in globals.css) — multiple colours
 *   flowing together like living light, transform/opacity only.
 * - A mood passes like a real one: ~14s after the last sentiment
 *   signal she settles back to calm.
 * - Kids mode stays gentle: only happy/calm colours ever show,
 *   never angry red.
 * - Settings toggle "Mood glow", default ON. OFF = the old static
 *   teal orb, exactly as before.
 *
 * Lip-sync amplitude bus: the two real-audio playback paths (Gemini
 * Live streamed PCM, classic server-voice Web Audio) feed their
 * analyser RMS here. A single rAF loop writes --mouth-open on
 * <html> directly — zero React re-renders per frame. Browser TTS /
 * <audio> fallback have no analyser, so no amplitude arrives and
 * AvatarBox keeps its honest CSS speaking animation instead.
 */

export type MoodGlowState =
  | "happy"
  | "angry"
  | "sad"
  | "loving"
  | "surprised"
  | "tired"
  | "shy"
  | "thinking"
  | "calm";

export const MOOD_GLOW_STATES: MoodGlowState[] = [
  "happy",
  "angry",
  "sad",
  "loving",
  "surprised",
  "tired",
  "shy",
  "thinking",
  "calm",
];

export interface MoodGlowColors {
  /** Solid mood colour (--mood-color) — ring / shadow tint. */
  color: string;
  /** Halo centre, translucent (--mood-glow). */
  glow: string;
  /** Halo mid-stop, softer (--mood-core). */
  core: string;
  /**
   * Multi-colour palette (--mood-c1..c4) — SANNI 2026-12-12: "Har
   * rang uske pass control ek hee colour nhi multiple colours" +
   * "Animation jaysa". Not one flat colour: 4 colours of the mood
   * family flow together in a slowly rotating conic gradient behind
   * her, like living light. She controls the palette through her
   * mood; the animation never stops for a mood change — palettes
   * melt into each other over ~2s while the light keeps moving.
   */
  palette: [string, string, string, string];
}

/**
 * One colour family per mood. SANNI's two anchors are exact:
 * happy #FFD700 golden, angry #FF3B30 red. The rest complete the
 * set he asked for ("har mood ke liye ready rahe wo"). Each mood
 * carries a 4-colour palette so the halo is always multi-colour.
 */
export const MOOD_GLOW_COLORS: Record<MoodGlowState, MoodGlowColors> = {
  happy: {
    color: "#FFD700",
    glow: "rgba(255, 215, 0, 0.55)",
    core: "rgba(255, 183, 71, 0.32)",
    // Golden + warm orange + soft pink + light yellow.
    palette: [
      "rgba(255, 215, 0, 0.55)",
      "rgba(255, 145, 0, 0.45)",
      "rgba(255, 150, 180, 0.40)",
      "rgba(255, 240, 170, 0.38)",
    ],
  },
  angry: {
    color: "#FF3B30",
    glow: "rgba(255, 59, 48, 0.55)",
    core: "rgba(249, 115, 22, 0.32)",
    // Red + deep crimson + ember orange + dark maroon.
    palette: [
      "rgba(255, 59, 48, 0.55)",
      "rgba(190, 18, 60, 0.48)",
      "rgba(249, 115, 22, 0.42)",
      "rgba(127, 29, 29, 0.40)",
    ],
  },
  sad: {
    color: "#5B8DEF",
    glow: "rgba(91, 141, 239, 0.50)",
    core: "rgba(96, 165, 250, 0.30)",
    // Soft blue + indigo + silver + deep blue.
    palette: [
      "rgba(91, 141, 239, 0.50)",
      "rgba(99, 102, 241, 0.42)",
      "rgba(203, 213, 225, 0.34)",
      "rgba(37, 99, 235, 0.40)",
    ],
  },
  loving: {
    color: "#FF6FA5",
    glow: "rgba(255, 111, 165, 0.55)",
    core: "rgba(244, 114, 182, 0.32)",
    // Warm pink + rose + violet + peach.
    palette: [
      "rgba(255, 111, 165, 0.55)",
      "rgba(244, 63, 94, 0.45)",
      "rgba(167, 139, 250, 0.40)",
      "rgba(255, 183, 140, 0.38)",
    ],
  },
  surprised: {
    color: "#FF8A3D",
    glow: "rgba(255, 138, 61, 0.55)",
    core: "rgba(251, 191, 36, 0.32)",
    // Bright orange + gold + coral pink + violet spark.
    palette: [
      "rgba(255, 138, 61, 0.55)",
      "rgba(251, 191, 36, 0.48)",
      "rgba(255, 120, 150, 0.42)",
      "rgba(167, 139, 250, 0.40)",
    ],
  },
  tired: {
    color: "#2DD4BF",
    glow: "rgba(45, 212, 191, 0.42)",
    core: "rgba(94, 234, 212, 0.24)",
    // Soft teal + gentle green + dusty blue + dim lavender.
    palette: [
      "rgba(45, 212, 191, 0.42)",
      "rgba(110, 231, 183, 0.34)",
      "rgba(125, 170, 220, 0.34)",
      "rgba(180, 170, 220, 0.30)",
    ],
  },
  shy: {
    color: "#FF8FA3",
    glow: "rgba(255, 143, 163, 0.55)",
    core: "rgba(255, 182, 193, 0.32)",
    // Rose pink + blush + peach + soft violet.
    palette: [
      "rgba(255, 143, 163, 0.55)",
      "rgba(255, 182, 193, 0.48)",
      "rgba(255, 200, 170, 0.40)",
      "rgba(196, 181, 253, 0.36)",
    ],
  },
  thinking: {
    color: "#A78BFA",
    glow: "rgba(167, 139, 250, 0.50)",
    core: "rgba(196, 181, 253, 0.30)",
    // Soft violet + indigo + sky + pink hint.
    palette: [
      "rgba(167, 139, 250, 0.50)",
      "rgba(129, 140, 248, 0.44)",
      "rgba(125, 211, 252, 0.36)",
      "rgba(249, 168, 212, 0.36)",
    ],
  },
  calm: {
    color: "#E56A8E",
    glow: "rgba(229, 106, 142, 0.50)",
    core: "rgba(167, 139, 250, 0.28)",
    // Warm pink-violet + rose + teal hint + soft gold hint.
    palette: [
      "rgba(229, 106, 142, 0.50)",
      "rgba(244, 114, 182, 0.42)",
      "rgba(45, 212, 191, 0.30)",
      "rgba(251, 211, 141, 0.32)",
    ],
  },
};

/** Colours per mood palette — always multiple, never one flat colour. */
export const MOOD_GLOW_PALETTE_SIZE = 4;

/** Colour melt duration — slow enough to feel, never a snap. */
export const MOOD_GLOW_TRANSITION_MS = 2000;

/** A mood passes: settle back to calm after this long with no signal. */
export const MOOD_GLOW_DECAY_MS = 14_000;

/* ------------------------------------------------------------------ */
/* Sentiment classifier — words only, on-device, instant.              */
/* ------------------------------------------------------------------ */

interface MoodPattern {
  /** Whole-word tokens (roman script, lowercased). */
  tokens?: string[];
  /** Substring phrases (roman + Devanagari). */
  phrases?: string[];
  /** Emoji that carry the mood on their own. */
  emoji?: string[];
}

/**
 * Patterns per mood. Both directions count: HIS words ("main gussa
 * hun", angry words at her) and HER words ("gussa mat karo na",
 * "mujhse naraz ho?") both turn her red — that is the whole point:
 * she reacts like a person. Devanagari included because transcripts
 * and chat arrive in whichever script the user speaks/types.
 */
const MOOD_PATTERNS: Record<Exclude<MoodGlowState, "calm" | "thinking">, MoodPattern> = {
  angry: {
    tokens: [
      "gussa", "gusse", "gussaa", "naraz", "narazgi", "angry", "annoyed", "upset",
      "sulking", "sulk", "huh", "bakwaas", "bakwas", "bewakoof", "pagal", "chup",
      "hate", "frustrated", "irritated", "furious",
    ],
    phrases: [
      "tang mat karo", "tang mat", "baat mat karo", "mujhse baat mat", "baat nahi karni",
      "chup raho", "jao yahan se", "mujhe akela chhod", "leave me alone",
      "don't talk to me", "dont talk to me", "mad at you", "mujhse naraz",
      "gussa mat karo", "gussa kyun", "itna gussa", "bahut gussa", "gussa aa raha",
      "gussa ho", "naraz ho", "naraz hun", "naraz hu",
      "गुस्सा", "नाराज़", "नाराज", "चुप रहो", "बात मत करो", "बकवास",
    ],
    emoji: ["😡", "😠", "🤬", "😤"],
  },
  sad: {
    tokens: [
      "udaas", "udas", "sad", "dukh", "dukhi", "rona", "roya", "royi", "aansu",
      "depressed", "lonely", "akela", "akeli", "hurt", "dard", "tension", "pareshan",
      "worried", "anxious", "cry", "crying", "tears", "heartbroken", "miss",
    ],
    phrases: [
      "dil toot", "man nahi lag", "mann nahi lag", "bahut dukh", "rona aa raha",
      "rona aa gaya", "akela lag", "akeli lag", "miss kar raha", "miss kar rahi",
      "miss you", "udaas hun", "udaas hu", "udaas ho", "dil udaas", "man udaas",
      "उदास", "दुख", "रोना", "अकेला", "अकेली", "परेशान", "आंसू", "दर्द",
    ],
    emoji: ["😢", "😭", "💔", "🥺", "😔", "😞"],
  },
  shy: {
    tokens: ["sharma", "sharm", "shy", "blush", "blushing", "sharmili", "sharmila"],
    phrases: [
      "sharma gayi", "sharma gaya", "sharma rahi", "sharma raha", "sharam aa rahi",
      "sharam aa gayi", "laal ho gayi", "laal ho gaya", "gaal laal",
      "शर्मा", "शर्म", "लाल हो गई",
    ],
    emoji: ["🙈", "☺️", "😳"],
  },
  surprised: {
    tokens: ["wow", "arre", "arey", "omg", "amazing", "incredible", "shocking", "surprise", "surprised"],
    phrases: [
      "kya baat hai", "sach me", "sach mein", "really?", "no way", " yakeen nahi",
      "yakeen nahi ho raha", "hairan", "chaunk", "itna bada", "kamaal hai", "kamaal kar diya",
      "वाह", "सच में", "हैरान", "कमाल",
    ],
    emoji: ["😲", "😮", "🤯", "😱", "🎉"],
  },
  loving: {
    tokens: ["pyaar", "pyar", "love", "loving", "mohabbat", "ishq", "dil", "jaan", "sweetheart", "darling"],
    phrases: [
      "i love you", "love you", "pyaar karta", "pyaar karti", "bahut pyaar",
      "dil se", "mere dil", "tum meri jaan", "meri jaan", "kitni pyaari", "kitna pyaara",
      "प्यार", "मोहब्बत", "मेरी जान", "दिल से",
    ],
    emoji: ["🥰", "😍", "❤️", "💖", "💕", "🫶"],
  },
  happy: {
    tokens: [
      "khush", "khushi", "happy", "hasi", "hasa", "hansi", "maza", "mazaa", "badhiya",
      "shandar", "zabardast", "great", "awesome", "wonderful", "fantastic", "joy",
      "haha", "hahaha", "hehe", "lol", "smile", "muskurahat", "khil",
    ],
    phrases: [
      "bahut khush", "khush hun", "khush hu", "khush ho", "maza aa gaya", "maza aa raha",
      "bahut badhiya", "dil khush", "hasne laga", "hasne lagi", "hasi aa gayi", "hasi aa rahi",
      "खुश", "खुशी", "मज़ा", "मजा आ गया", "बढ़िया", "हंसी", "हँसी",
    ],
    emoji: ["😂", "🤣", "😄", "😊", "😀", "🌝", "🙏"],
  },
  tired: {
    tokens: ["thak", "thaka", "thaki", "thakan", "tired", "neend", "sleepy", "exhausted", "sone"],
    phrases: [
      "thak gaya", "thak gayi", "bahut thak", "neend aa rahi", "neend aa gayi",
      "sona hai", "so jata hun", "so jati hun", "aaram karna", "rest karna",
      "थक गया", "थक गई", "नींद आ रही", "सोना है", "आराम",
    ],
    emoji: ["😴", "🥱", "😪"],
  },
};

/**
 * Tie-break order when several moods match equally. Strong feelings
 * win over soft ones: if he is angry AND laughing in one breath,
 * she reacts to the anger first — like a person would.
 */
const MOOD_PRIORITY: MoodGlowState[] = [
  "angry",
  "sad",
  "shy",
  "surprised",
  "loving",
  "happy",
  "tired",
];

export interface SentimentHit {
  mood: MoodGlowState;
  score: number;
}

/**
 * Classify one piece of text (his words or hers). Returns null when
 * nothing emotional is said — neutral text never forces a colour.
 * Pure function, unit-tested.
 */
export function classifySentiment(text: string): SentimentHit | null {
  if (!text || text.trim().length === 0) return null;
  const lower = ` ${text.toLowerCase()} `;
  const tokens = new Set(lower.split(/[\s,!.?;:'"()।]+/).filter(Boolean));
  let best: SentimentHit | null = null;
  for (const mood of MOOD_PRIORITY) {
    const pattern = MOOD_PATTERNS[mood as keyof typeof MOOD_PATTERNS];
    let score = 0;
    for (const token of pattern.tokens ?? []) {
      if (tokens.has(token)) score += 1;
    }
    for (const phrase of pattern.phrases ?? []) {
      if (lower.includes(phrase)) score += 2;
    }
    for (const emoji of pattern.emoji ?? []) {
      if (text.includes(emoji)) score += 2;
    }
    // Repeated exclamation reads as excitement when nothing stronger hit.
    if (mood === "surprised" && /!{2,}/.test(text)) score += 1;
    if (score > 0 && (best === null || score > best.score)) {
      best = { mood, score };
    }
  }
  return best;
}

/**
 * Kids mode stays gentle — happy/calm colours only, never angry
 * red, never sad blue. Pure function, unit-tested.
 */
export function sanitizeMoodForKids(mood: MoodGlowState): MoodGlowState {
  if (mood === "happy" || mood === "calm") return mood;
  if (mood === "shy" || mood === "surprised" || mood === "loving") return "happy";
  return "calm";
}

/**
 * The colour she actually shows: a live sentiment mood wins; with
 * no sentiment, thinking/listening shows soft violet; otherwise
 * calm. Kids sanitising applies last, over everything.
 */
export function resolveMoodGlow(
  sentiment: MoodGlowState,
  avatarState: AvatarState,
  kids: boolean,
): MoodGlowState {
  let mood = sentiment;
  if (mood === "calm" && (avatarState === "thinking" || avatarState === "listening")) {
    mood = "thinking";
  }
  return kids ? sanitizeMoodForKids(mood) : mood;
}

/* ------------------------------------------------------------------ */
/* Toggle — Settings "Mood glow", default ON (same pattern as the    */
/* Live-call toggle in lib/gemini-live-core.ts).                       */
/* ------------------------------------------------------------------ */

export const MOOD_GLOW_KEY = "zaara.moodGlow.v1";

let enabledCache: boolean | null = null;
const enabledListeners = new Set<(on: boolean) => void>();

export function moodGlowEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  if (typeof window === "undefined") return true;
  try {
    enabledCache = window.localStorage.getItem(MOOD_GLOW_KEY) !== "0";
  } catch {
    enabledCache = true;
  }
  return enabledCache;
}

export function setMoodGlowEnabled(on: boolean): void {
  enabledCache = on;
  try {
    window.localStorage.setItem(MOOD_GLOW_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked — the toggle still works for this page load.
  }
  for (const listener of enabledListeners) listener(on);
}

export function onMoodGlowToggle(listener: (on: boolean) => void): () => void {
  enabledListeners.add(listener);
  return () => enabledListeners.delete(listener);
}

/* ------------------------------------------------------------------ */
/* Mood store — one current mood for the whole app.                    */
/* ------------------------------------------------------------------ */

let currentMood: MoodGlowState = "calm";
let decayTimer: ReturnType<typeof setTimeout> | null = null;
const moodListeners = new Set<() => void>();

export function currentMoodGlow(): MoodGlowState {
  return currentMood;
}

export function onMoodGlowChange(listener: () => void): () => void {
  moodListeners.add(listener);
  return () => moodListeners.delete(listener);
}

function emitMood(): void {
  for (const listener of moodListeners) listener();
}

/**
 * Set her mood from a sentiment source ("live-caption", "live-user",
 * "call-caption", "call-user", "chat-zaara", "chat-user", "decay",
 * "reset"). Logs the change to voice diagnostics when enabled —
 * state + source only, never the words themselves.
 */
export function setMoodGlow(mood: MoodGlowState, source: string): void {
  if (decayTimer) {
    clearTimeout(decayTimer);
    decayTimer = null;
  }
  if (mood !== currentMood) {
    voiceDiagLog(`mood glow ${currentMood} -> ${mood} (${source})`);
    currentMood = mood;
    emitMood();
  }
  if (mood !== "calm" && typeof window !== "undefined") {
    decayTimer = setTimeout(() => {
      decayTimer = null;
      setMoodGlow("calm", "decay");
    }, MOOD_GLOW_DECAY_MS);
  }
}

/**
 * Feed one piece of text into the glow. Neutral text changes
 * nothing — she keeps her current mood until it decays.
 */
export function feedMoodSentiment(text: string, source: string): void {
  if (!moodGlowEnabled()) return;
  const hit = classifySentiment(text);
  if (hit) setMoodGlow(hit.mood, source);
}

/** Back to calm at once (call ended, chat cleared). */
export function resetMoodGlow(): void {
  setMoodGlow("calm", "reset");
}

/* ------------------------------------------------------------------ */
/* Voice amplitude bus — real lip-sync without React re-renders.       */
/* ------------------------------------------------------------------ */

let amplitude = 0;
let amplitudeAt = 0;
let amplitudeActive = false;
let rafId: number | null = null;
const amplitudeListeners = new Set<() => void>();

/** True while real playback amplitude is arriving (analyser paths). */
export function voiceAmplitudeActive(): boolean {
  return amplitudeActive;
}

export function onVoiceAmplitudeChange(listener: () => void): () => void {
  amplitudeListeners.add(listener);
  return () => amplitudeListeners.delete(listener);
}

function setAmplitudeActive(on: boolean): void {
  if (amplitudeActive === on) return;
  amplitudeActive = on;
  for (const listener of amplitudeListeners) listener();
}

/**
 * Playback paths call this with RMS amplitude 0..1 (~20×/s). The
 * rAF loop smooths it into --mouth-open on <html>; when samples
 * stop for >350ms the mouth settles shut and the CSS speaking
 * animation takes over again (browser-TTS fallback stays honest).
 */
export function setVoiceAmplitude(value: number): void {
  if (typeof window === "undefined") return;
  amplitude = Math.min(1, Math.max(0, value));
  amplitudeAt = Date.now();
  setAmplitudeActive(true);
  if (rafId !== null) return;
  let shown = 0;
  let written = -1;
  let lastTickAt = 0;
  const tick = (frameAt: number) => {
    // PERF round 2: ~30fps is plenty for lips; writing a CSS var
    // on <html> every frame invalidates style document-wide and
    // competes with tap handling on a slow phone.
    if (frameAt - lastTickAt < 33) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    lastTickAt = frameAt;
    const stale = Date.now() - amplitudeAt > 350;
    const target = stale ? 0 : amplitude;
    // Fast attack, softer release — like a real mouth.
    shown += (target - shown) * (target > shown ? 0.55 : 0.28);
    if (Math.abs(shown - written) > 0.01) {
      written = shown;
      document.documentElement.style.setProperty("--mouth-open", shown.toFixed(3));
    }
    if (stale && shown < 0.01) {
      document.documentElement.style.setProperty("--mouth-open", "0");
      rafId = null;
      setAmplitudeActive(false);
      return;
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

/** RMS amplitude of one analyser frame, normalised to 0..1. */
const analyserBuffers = new WeakMap<AnalyserNode, Uint8Array>();

export function analyserRms(analyser: AnalyserNode): number {
  // PERF round 2: reuse the sample buffer (was alloc per 50ms tick).
  let data = analyserBuffers.get(analyser);
  if (!data || data.length !== analyser.fftSize) {
    data = new Uint8Array(analyser.fftSize);
    analyserBuffers.set(analyser, data);
  }
  analyser.getByteTimeDomainData(data);
  let sum = 0;
  for (const sample of data) {
    const centred = (sample - 128) / 128;
    sum += centred * centred;
  }
  const rms = Math.sqrt(sum / data.length);
  // Speech RMS sits ~0.05–0.35; stretch it so quiet words still move her lips.
  return Math.min(1, rms * 3.2);
}
