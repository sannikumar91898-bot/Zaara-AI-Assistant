/**
 * Voice — V1 uses only the browser's free voice:
 * SpeechRecognition to listen, speechSynthesis to speak.
 * No paid voice service, and never a clone of a real person's voice.
 *
 * Friendly error messages live here as Hindi/English pairs, keyed by
 * locale — the locale JSON files belong to another worker's area.
 * Suggested locale keys for the next pass:
 *   voice.notSupported, voice.noMic, voice.permissionDenied,
 *   voice.noSpeech, voice.network, voice.aborted, voice.unknown
 */
import type { Locale } from "@/lib/types";
import { clamp } from "@/lib/utils";

export const VOICE_LANG: Record<Locale, string> = {
  hi: "hi-IN",
  en: "en-IN",
};

export type VoiceErrorCode =
  | "not-supported"
  | "no-mic"
  | "permission-denied"
  | "no-speech"
  | "network"
  | "aborted"
  | "unknown";

/** Friendly, calm messages — no blame, no fear, just the next step. */
export const VOICE_MESSAGES: Record<Locale, Record<VoiceErrorCode, string>> = {
  hi: {
    "not-supported":
      "Is browser me bolkar baat karna abhi nahi chalta. Chrome ya Edge me kholkar dobara koshish karein.",
    "no-mic":
      "Mic nahi mila. Mic jodkar ya phone ka mic chalu karke dobara koshish karein.",
    "permission-denied":
      "Mic ki permission nahi mili. Browser ki settings me mic ki permission dekar dobara koshish karein.",
    "no-speech":
      "Kuch sunai nahi diya. Thoda paas se, saaf awaaz me dobara boliye.",
    network:
      "Awaaz pehchanne ke liye internet chahiye. Connection check karke dobara koshish karein.",
    aborted: "Sunna rok diya gaya.",
    unknown: "Awaaz samajhne me dikkat aayi. Dobara koshish karein.",
  },
  en: {
    "not-supported":
      "Voice input does not work in this browser yet. Please try again in Chrome or Edge.",
    "no-mic":
      "No microphone found. Connect a mic or turn on your phone's mic and try again.",
    "permission-denied":
      "Microphone permission was not given. Allow mic access in your browser settings and try again.",
    "no-speech":
      "I could not hear anything. Please speak again, clearly and a little closer.",
    network:
      "Voice recognition needs the internet. Please check your connection and try again.",
    aborted: "Listening was stopped.",
    unknown: "Something went wrong while listening. Please try again.",
  },
};

export function voiceMessage(code: VoiceErrorCode, locale: Locale): string {
  return VOICE_MESSAGES[locale]?.[code] ?? VOICE_MESSAGES.en[code];
}

/** Translate a SpeechRecognition error name into a friendly error code. */
export function mapRecognitionError(error: string): VoiceErrorCode {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "permission-denied";
    case "audio-capture":
      return "no-mic";
    case "no-speech":
      return "no-speech";
    case "network":
      return "network";
    case "aborted":
      return "aborted";
    default:
      return "unknown";
  }
}

export function speechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

export function speechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

type RecognitionResultItem = { transcript: string };
type RecognitionResult = ArrayLike<RecognitionResultItem> & { isFinal: boolean };

type RecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function createRecognition(locale: Locale): RecognitionInstance | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, new () => RecognitionInstance>;
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = VOICE_LANG[locale];
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  return rec;
}

export interface ListeningCallbacks {
  /** A finished phrase. Interim (in-progress) text goes to onInterim. */
  onResult?: (transcript: string) => void;
  onInterim?: (transcript: string) => void;
  onError?: (code: VoiceErrorCode) => void;
  onEnd?: () => void;
}

export interface ListeningHandle {
  stop: () => void;
}

/**
 * Start listening and manage the recognition lifecycle.
 * Returns null when recognition is unavailable or cannot start.
 * The caller must keep the handle and call stop() to end listening early.
 */
export function startListening(locale: Locale, callbacks: ListeningCallbacks): ListeningHandle | null {
  const rec = createRecognition(locale);
  if (!rec) {
    callbacks.onError?.("not-supported");
    return null;
  }

  rec.onresult = (event) => {
    const result = event.results[event.results.length - 1];
    const transcript = result?.[0]?.transcript?.trim() ?? "";
    if (!transcript) return;
    if (result.isFinal) callbacks.onResult?.(transcript);
    else callbacks.onInterim?.(transcript);
  };
  rec.onerror = (event) => callbacks.onError?.(mapRecognitionError(event.error));
  rec.onend = () => callbacks.onEnd?.();

  try {
    rec.start();
  } catch {
    callbacks.onError?.("unknown");
    return null;
  }
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Already ended — nothing to stop.
        }
      }
    },
  };
}

/**
 * Check the microphone before listening, so "no mic" and "permission
 * denied" get their own friendly message instead of a generic failure.
 * The stream is closed immediately — nothing is recorded or uploaded.
 */
export async function checkMicrophone(): Promise<"ok" | "no-mic" | "permission-denied" | "unsupported"> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return "unsupported";
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return "ok";
  } catch (error) {
    const name = (error as { name?: string } | null)?.name ?? "";
    if (name === "NotAllowedError" || name === "SecurityError") return "permission-denied";
    if (name === "NotFoundError" || name === "OverconstrainedError") return "no-mic";
    return "permission-denied";
  }
}

/** Names that usually belong to a clear female system voice. No voice is ever cloned. */
const FEMALE_VOICE_HINT =
  /female|zira|samantha|aria|jenny|natasha|kalpana|heera|swara|lekha|google हिन्दी|google us english|microsoft .*female/i;

/**
 * Zaara speaks a touch slower than the nominal rate — soft, warm and
 * unhurried, like the reel feel. Applied on top of the user's Settings
 * speed, so the slider still controls the overall pace.
 */
export const ZAARA_VOICE_RATE = 0.95;

/** Pick the best available system voice for the language (no downloads). */
export function pickVoice(locale: Locale): SpeechSynthesisVoice | null {
  if (!speechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  const lang = VOICE_LANG[locale];
  const exact = voices.filter((v) => v.lang === lang);
  const sameFamily = voices.filter((v) => v.lang.startsWith(`${locale}-`) || v.lang.startsWith(locale));
  return (
    exact.find((v) => FEMALE_VOICE_HINT.test(v.name)) ??
    exact.find((v) => v.localService) ??
    exact[0] ??
    sameFamily.find((v) => FEMALE_VOICE_HINT.test(v.name)) ??
    sameFamily[0] ??
    null
  );
}

/** Voices the browser offers for this locale — for Settings, later. */
export function listVoices(locale: Locale): SpeechSynthesisVoice[] {
  if (!speechSynthesisSupported()) return [];
  const prefix = `${locale}-`;
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang === VOICE_LANG[locale] || v.lang.startsWith(prefix));
}

/** Warm up the browser's voice list (Chrome loads it asynchronously). */
export function warmUpVoices(): void {
  if (!speechSynthesisSupported()) return;
  window.speechSynthesis.getVoices();
}

export function isSpeaking(): boolean {
  return speechSynthesisSupported() && window.speechSynthesis.speaking;
}

/** Split a long reply into speakable chunks — long utterances stall in Chrome. */
function splitForSpeech(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?।]+[.!?।]?/g) ?? [cleaned];
  const chunks: string[] = [];
  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    if (piece.length <= 220) {
      chunks.push(piece);
    } else {
      for (let i = 0; i < piece.length; i += 220) {
        chunks.push(piece.slice(i, i + 220).trim());
      }
    }
  }
  return chunks;
}

/**
 * Speak only the given reply text, in the user's language.
 * Cancels anything already speaking first, so a new reply (or new user
 * input, via stopSpeaking) always wins. Returns false if speech is
 * unavailable or the text is empty. onEnd fires exactly once, when the
 * last chunk finishes or if speaking fails.
 */
export function speak(text: string, locale: Locale, rate = 1, onEnd?: () => void): boolean {
  if (!speechSynthesisSupported() || !text.trim()) return false;
  const chunks = splitForSpeech(text);
  if (chunks.length === 0) return false;

  window.speechSynthesis.cancel();
  const voice = pickVoice(locale);
  const safeRate = clamp(clamp(rate, 0.5, 1.5) * ZAARA_VOICE_RATE, 0.5, 1.5);
  let index = 0;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    onEnd?.();
  };

  const speakNext = () => {
    if (index >= chunks.length) {
      finish();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    index += 1;
    utterance.lang = VOICE_LANG[locale];
    utterance.rate = safeRate;
    // Slightly higher pitch so the voice suits her — soft, feminine.
    utterance.pitch = 1.15;
    if (voice) utterance.voice = voice;
    utterance.onend = speakNext;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
  return true;
}

export function stopSpeaking(): void {
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
}
