/**
 * Voice — ElevenLabs first (Rachel for English, Meher for Hindi),
 * browser voice as fallback:
 * SpeechRecognition to listen, Rachel's audio (via /api/voice) to speak
 * when the server key ELEVENLABS_API_KEY is set, otherwise the browser's
 * free speechSynthesis. No voice is ever cloned — Rachel is ElevenLabs'
 * public library voice, and the browser fallback uses system voices only.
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
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  pa: "pa-IN",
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
  bn: {
    "not-supported":
      "Ei browser-e bolkar kotha bola ekhono cholena. Chrome ba Edge-e khule abar chesta korun.",
    "no-mic":
      "Mic pelam na. Mic lagiye ba phone-er mic chalu kore abar chesta korun.",
    "permission-denied":
      "Mic-er permission pelam na. Browser-er settings-e mic-er permission diye abar chesta korun.",
    "no-speech":
      "Kichu shona jayni. Ektu kach theke, sposto kore abar bolun.",
    network:
      "Awaaz chenar jonno internet lage. Connection dekhe abar chesta korun.",
    aborted: "Shona bondho kora holo.",
    unknown: "Awaaz bujhte osubidha holo. Abar chesta korun.",
  },
  ta: {
    "not-supported":
      "Indha browser-il kural vaayil pesuvathu innum velai seiyadhu. Chrome alladhu Edge-il thirandhu meendum muyarchikkavum.",
    "no-mic":
      "Mic kidaikkavillai. Mic-ai inaiththu alladhu phone mic-ai iyakki meendum muyarchikkavum.",
    "permission-denied":
      "Mic anumadhi kidaikkavillai. Browser amaippugalil mic anumadhiyai koduththu meendum muyarchikkavum.",
    "no-speech":
      "Edhuvum ketkavillai. Konjam arugil irundhu, thelivaaga meendum sollungal.",
    network:
      "Kuralai adayaalam kaanba internet thevai. Inaippai saripaarththu meendum muyarchikkavum.",
    aborted: "Ketpadhu niruththappattadhu.",
    unknown: "Kuralai purindhukollvadhil sikkal. Meendum muyarchikkavum.",
  },
  te: {
    "not-supported":
      "Ee browser-lo voice input inka panicheyadhu. Chrome leda Edge-lo terichi malli prayatninchandi.",
    "no-mic":
      "Mic dorakaledu. Mic connect chesi leda phone mic on chesi malli prayatninchandi.",
    "permission-denied":
      "Mic permission ivvaledu. Browser settings-lo mic permission ichi malli prayatninchandi.",
    "no-speech":
      "Emi vinipinchaledu. Konchem daggaraga, spashtanga malli cheppandi.",
    network:
      "Voice gurthinchaalante internet kavali. Connection chusi malli prayatninchandi.",
    aborted: "Vinadam aapabadindi.",
    unknown: "Voice ardham chesukovadamlo ibbandi ayindi. Malli prayatninchandi.",
  },
  mr: {
    "not-supported":
      "Ya browser-madhye bolun bolne ajun chalat nahi. Chrome kinva Edge madhye ughadun punha prayatna kara.",
    "no-mic":
      "Mic sapadla nahi. Mic jodun kinva phone-cha mic chalu karun punha prayatna kara.",
    "permission-denied":
      "Mic-chi parvangi milali nahi. Browser-chya settings-madhye mic-chi parvangi deun punha prayatna kara.",
    "no-speech":
      "Kahi aikayla aale nahi. Thode jawalun, spasht aavazat punha bola.",
    network:
      "Aavaz olakhnyasathi internet lagte. Connection tapasun punha prayatna kara.",
    aborted: "Aikne thambavle.",
    unknown: "Aavaz samajnyat adchan aali. Punha prayatna kara.",
  },
  gu: {
    "not-supported":
      "Aa browser-ma boline vaat karvi have chaltu nathi. Chrome ke Edge-ma kholine fari prayas karo.",
    "no-mic":
      "Mic malyu nathi. Mic jodine ke phone-nu mic chalu karine fari prayas karo.",
    "permission-denied":
      "Mic-ni parvangi mali nathi. Browser settings-ma mic-ni parvangi aapine fari prayas karo.",
    "no-speech":
      "Kai sambhalayu nahi. Thoda najikthi, spasht avaje fari bolo.",
    network:
      "Avaaz olakhva mate internet joiye. Connection tapasine fari prayas karo.",
    aborted: "Sambhalvanu bandh karyu.",
    unknown: "Avaaz samajvama taklif thai. Fari prayas karo.",
  },
  pa: {
    "not-supported":
      "Is browser vich bol ke gall karni ajey nahi chaldi. Chrome jaan Edge vich khol ke dobara koshish karo.",
    "no-mic":
      "Mic nahi mileya. Mic lagaa ke jaan phone da mic chalu kar ke dobara koshish karo.",
    "permission-denied":
      "Mic di ijazat nahi mili. Browser settings vich mic di ijazat de ke dobara koshish karo.",
    "no-speech":
      "Kujh sunai nahi ditta. Thoda nerreyon, saaf avaaz vich dobara bolo.",
    network:
      "Avaaz pehchanan layi internet chahida hai. Connection check kar ke dobara koshish karo.",
    aborted: "Sunna rok ditta gaya.",
    unknown: "Avaaz samajhan vich mushkil aayi. Dobara koshish karo.",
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

/**
 * Display name of the ElevenLabs voice that will actually speak a
 * reply in this language — voice domain, not UI chrome (the row shows
 * the voice that speaks, so the name follows the reply language).
 * Meher for Hindi (replaced Samisha 2026-12-08), Rachel otherwise —
 * same choice as /api/voice. Settings used to show the stale
 * "Samisha" name; that was wrong.
 */
export function elevenVoiceName(locale: Locale): string {
  return locale === "hi" ? "ElevenLabs (Meher)" : "ElevenLabs (Rachel)";
}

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
  if (elevenAudio && !elevenAudio.paused && !elevenAudio.ended) return true;
  return speechSynthesisSupported() && window.speechSynthesis.speaking;
}

/** Rachel (ElevenLabs) audio — at most one plays at a time. */
let elevenAudio: HTMLAudioElement | null = null;
/** onEnd waiting on the Rachel audio, if one is playing. */
let elevenOnEnd: (() => void) | null = null;
/** null = unknown yet, true = the voice route answered, false = no key (503). */
let elevenKnown: boolean | null = null;
/** Generation counter — a new speak() or stopSpeaking() invalidates any
 *  in-flight Rachel fetch, so a stopped reply never starts playing. */
let speakGen = 0;

function stopElevenAudio(): void {
  if (elevenAudio) {
    elevenAudio.pause();
    elevenAudio.src = "";
    elevenAudio = null;
  }
  // Mirror browser speech: stopping still resolves the pending onEnd once.
  const cb = elevenOnEnd;
  elevenOnEnd = null;
  cb?.();
}

/**
 * Try Rachel (ElevenLabs) for this reply. Returns true when the attempt is
 * resolved without a fallback (audio playing, or played-and-ended, or
 * failed after onEnd fired); false means "fall back to the browser voice"
 * (nothing played and onEnd has NOT fired). onEnd fires exactly once.
 */
async function speakViaElevenLabs(
  text: string,
  locale: Locale,
  rate: number,
  gen: number,
  onEnd?: () => void,
): Promise<boolean> {
  if (elevenKnown === false) return false;
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return false;
  let res: Response;
  try {
    res = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleaned.slice(0, 2000), locale }),
    });
  } catch {
    return false;
  }
  if (gen !== speakGen) return false;
  if (res.status === 503) {
    // No key on the server — remember it for this page load, so every
    // reply does not waste a round trip. (A redeploy + reload retries.)
    elevenKnown = false;
    return false;
  }
  if (!res.ok) return false;
  elevenKnown = true;
  let blob: Blob;
  try {
    blob = await res.blob();
  } catch {
    return false;
  }
  if (gen !== speakGen || !blob.size) return false;
  const audio = new Audio(URL.createObjectURL(blob));
  // The Settings speed slider still controls the pace, as with the browser voice.
  audio.playbackRate = clamp(rate * ZAARA_VOICE_RATE, 0.5, 1.5);
  elevenAudio = audio;
  elevenOnEnd = onEnd ?? null;
  let done = false;
  const finishOnce = () => {
    if (done) return;
    done = true;
    URL.revokeObjectURL(audio.src);
    if (elevenAudio === audio) elevenAudio = null;
    if (elevenOnEnd === onEnd) elevenOnEnd = null;
    onEnd?.();
  };
  audio.onended = finishOnce;
  audio.onerror = finishOnce;
  try {
    await audio.play();
  } catch {
    // Play was blocked — resolve here so the caller does NOT fall back
    // to the browser voice and speak the same reply twice.
    finishOnce();
    return true;
  }
  return true;
}

/**
 * Speak only the given reply text, in the user's language.
 * Rachel (ElevenLabs) is tried first; any failure falls back to the
 * browser voice, and if neither can speak, onEnd still fires once so the
 * call loop never stalls in the "speaking" phase. Returns true when some
 * voice path may speak, false only when nothing can. A new speak() (or
 * stopSpeaking) always wins over anything already speaking.
 */
export function speak(text: string, locale: Locale, rate = 1, onEnd?: () => void): boolean {
  if (!text.trim()) return false;
  speakGen += 1;
  const gen = speakGen;
  stopElevenAudio();
  void speakViaElevenLabs(text, locale, rate, gen, onEnd).then((handled) => {
    if (gen !== speakGen) return;
    if (handled) return;
    const ok = speakViaBrowser(text, locale, rate, onEnd);
    if (!ok) onEnd?.();
  });
  return speechSynthesisSupported() || elevenKnown !== false;
}

export function stopSpeaking(): void {
  speakGen += 1;
  stopElevenAudio();
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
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
 * Browser-voice fallback (speechSynthesis) — the original speak path.
 * Same behaviour as before: chunks, female-preferred system voice,
 * slightly higher pitch. Returns false when speech is unavailable.
 */
function speakViaBrowser(text: string, locale: Locale, rate = 1, onEnd?: () => void): boolean {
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
