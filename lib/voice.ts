/**
 * Voice — Gemini TTS first (Sulafat, warm female prebuilt voice;
 * SANNI's pick 2026-12-12 after ElevenLabs' free quota ran out),
 * ElevenLabs (Meher/Rachel) as server fallback, browser voice as
 * last resort:
 * SpeechRecognition to listen, server audio (via /api/voice) to speak
 * when a server key is set, otherwise the browser's free
 * speechSynthesis. No voice is ever cloned — Sulafat, Meher and
 * Rachel are stock library voices, and the browser fallback uses
 * system voices only.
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

export function createRecognition(locale: Locale, opts?: { continuous?: boolean }): RecognitionInstance | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, new () => RecognitionInstance>;
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = VOICE_LANG[locale];
  rec.interimResults = true;
  // Continuous listening is the CALL mode shape: one session keeps
  // running across pauses, and the caller — not the browser — decides
  // when a turn is over (the 1.2s silence trigger). The composer mic
  // (MicButton) keeps the default one-shot behaviour (continuous
  // false), so dictation is untouched.
  rec.continuous = opts?.continuous ?? false;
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
 *
 * REALTIME FIX 2026-12-11: with continuous recognition the browser
 * fires onresult MANY times for one turn, each event carrying the
 * WHOLE results list so far — the old code read only the last result,
 * so interim text flickered and final text lost earlier phrases. Now
 * every callback gets the AGGREGATED transcript: all final results
 * joined, plus the current interim tail. onResult fires with the full
 * final text so far; onInterim with final + interim tail. One-shot
 * (continuous false) behaves exactly as before — a single result.
 */
export function startListening(
  locale: Locale,
  callbacks: ListeningCallbacks,
  opts?: { continuous?: boolean },
): ListeningHandle | null {
  const rec = createRecognition(locale, opts);
  if (!rec) {
    callbacks.onError?.("not-supported");
    return null;
  }

  rec.onresult = (event) => {
    let finalText = "";
    let interimText = "";
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      const piece = result?.[0]?.transcript ?? "";
      if (!piece) continue;
      if (result.isFinal) finalText += piece;
      else interimText = piece;
    }
    const full = `${finalText}${interimText ? ` ${interimText}` : ""}`.trim();
    if (!full) return;
    if (interimText) callbacks.onInterim?.(full);
    else callbacks.onResult?.(finalText.trim());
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
 *
 * REALTIME FIX 2026-12-11: the probe stream now asks for
 * echoCancellation + noiseSuppression + autoGainControl, so the
 * speaker's own voice does not block the mic and room noise is cut.
 * Honest note: these constraints apply to THIS getUserMedia stream.
 * Chrome's SpeechRecognition captures through its own pipeline, not
 * through getUserMedia — so the real echo protection in a call is the
 * barge-in watch mode (recognition stays on while she speaks, but
 * her own words are recognised as echo and ignored — see
 * shouldBargeIn), not these constraints. Both layers are kept.
 */
export async function checkMicrophone(): Promise<"ok" | "no-mic" | "permission-denied" | "unsupported"> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return "unsupported";
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    stream.getTracks().forEach((track) => track.stop());
    return "ok";
  } catch (error) {
    const name = (error as { name?: string } | null)?.name ?? "";
    if (name === "NotAllowedError" || name === "SecurityError") return "permission-denied";
    if (name === "NotFoundError" || name === "OverconstrainedError") return "no-mic";
    return "permission-denied";
  }
}

/**
 * Fast silence trigger for call mode: the user stops speaking, and at
 * most CALL_SILENCE_MS later the transcript is locked and sent — no
 * long browser pause, no "bolte raho" wait. One trigger per listening
 * turn: after it fires, later activity is ignored (the turn is already
 * sent — the settled guard in the caller is the second lock).
 */
export const CALL_SILENCE_MS = 1200;

export interface SilenceTrigger {
  /** Call on every speech event (interim or final) — restarts the countdown. */
  activity: () => void;
  /** Cancel without firing (mic muted, call ended, barge-in). */
  cancel: () => void;
  /** True while the countdown is running. */
  readonly pending: boolean;
}

export function createSilenceTrigger(ms: number, onFire: () => void): SilenceTrigger {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fired = false;
  return {
    activity() {
      if (fired) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        fired = true;
        timer = null;
        onFire();
      }, ms);
    },
    cancel() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
    get pending() {
      return timer !== null;
    },
  };
}

/** Split reply text into sentences, keeping the terminator (. ? ! ।). */
export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const { complete, rest } = extractCompleteSentences(cleaned);
  const out = [...complete];
  if (rest.trim()) out.push(rest.trim());
  return out;
}

/**
 * Pull complete sentences off the FRONT of a streaming buffer; the
 * incomplete tail stays for the next chunk. A sentence ends at
 * . ? ! or । followed by whitespace or end-of-text — except a dot
 * between two digits (3.5, 10.30), which is a number, not an ending.
 * Pure function — unit-tested, no browser APIs.
 */
export function extractCompleteSentences(buffer: string): { complete: string[]; rest: string } {
  const complete: string[] = [];
  let start = 0;
  for (let i = 0; i < buffer.length; i++) {
    const ch = buffer[i];
    if (ch !== "." && ch !== "?" && ch !== "!" && ch !== "।") continue;
    // A dot between two digits is a decimal, not a sentence end.
    if (ch === "." && /\d/.test(buffer[i - 1] ?? "") && /\d/.test(buffer[i + 1] ?? "")) continue;
    const next = buffer[i + 1] ?? "";
    if (next !== "" && !/\s/.test(next)) continue;
    // Include trailing closing quotes/brackets in the sentence.
    let end = i + 1;
    while (end < buffer.length && /["'”’)\]]/.test(buffer[end])) end++;
    const sentence = buffer.slice(start, end).trim();
    if (sentence) complete.push(sentence);
    start = end;
    i = end - 1;
  }
  return { complete, rest: buffer.slice(start) };
}

/** Normalise speech for comparison: lower-case, strip punctuation, split into words. */
function speechWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:'"“”‘’()\[\]।॥-]+/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/** Words that mean "stop talking" in either script — a one-word barge-in. */
const BARGE_IN_WORDS = new Set([
  "ruk", "ruko", "stop", "bas", "chup", "sun", "suno", "wait", "arre",
  "रुक", "रुको", "बस", "चुप", "सुन", "सुनो",
]);

/**
 * Roman ↔ Devanagari twins of the interrupt words. If her reply says
 * "suno" (Roman) and the mic hears her echo as "सुनो" (Devanagari),
 * that is still HER word — never an interruption.
 */
const BARGE_IN_TWINS: Record<string, string> = {
  ruk: "रुक", "रुक": "ruk",
  ruko: "रुको", "रुको": "ruko",
  bas: "बस", "बस": "bas",
  chup: "चुप", "चुप": "chup",
  sun: "सुन", "सुन": "sun",
  suno: "सुनो", "सुनो": "suno",
};

/** Which script dominates a text — for the echo guard below. */
function dominantScript(text: string): "devanagari" | "latin" | "other" {
  const devanagari = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  if (devanagari === 0 && latin === 0) return "other";
  return devanagari >= latin ? "devanagari" : "latin";
}

/**
 * Barge-in decision: is this interim transcript the USER interrupting,
 * or just Zaara's own voice coming back through the mic (echo)?
 * Her own words are a subset of the text currently being spoken, so
 * they are ignored; the user's own words are mostly NOT in it.
 * - One word: only a real interrupt word ("ruk", "bas", "stop" …)
 *   that she is NOT currently saying.
 * - Two or more words: an interrupt word plus another fresh word
 *   ("arre ruko"), or at least 3 fresh words making up at least 60%
 *   of the transcript — a half-echoed sentence does not interrupt her.
 * - Script mismatch (reply written in Roman Hinglish, recognition
 *   returning Devanagari, or the reverse): word comparison is blind
 *   and EVERY echoed word looks fresh — even a long echoed sentence
 *   is indistinguishable from the user talking over her. Only an
 *   explicit interrupt word counts then (her own interrupt words,
 *   heard in the other script, still count as hers — see
 *   BARGE_IN_TWINS). Call replies are 1–2 sentences, so she finishes
 *   quickly and listening resumes; that beats her interrupting
 *   herself on every reply.
 *
 * STUTTER FIX 2026-12-12: the old bar (2 fresh words, 50%) tripped on
 * her own Sulafat voice through the phone speaker — playback stopped
 * mid-reply, her own words were sent as the user's turn, and the
 * next reply stuttered the same way ("ruk ruk jaata hai"). The bar
 * is higher now, and script mismatch no longer counts echo as fresh.
 * Pure function — unit-tested. Honest limit: on a loud speakerphone
 * her voice can still be mis-recognised into fresh-looking words;
 * headphones make it near-perfect.
 */
export function shouldBargeIn(interim: string, spokenText: string): boolean {
  const words = speechWords(interim);
  if (words.length === 0) return false;
  const spoken = new Set(speechWords(spokenText));
  const hasInterruptWord = words.some(
    (w) =>
      BARGE_IN_WORDS.has(w) &&
      !spoken.has(w) &&
      !(BARGE_IN_TWINS[w] && spoken.has(BARGE_IN_TWINS[w])),
  );
  if (words.length === 1) return hasInterruptWord;
  const heard = dominantScript(interim);
  const speaking = dominantScript(spokenText);
  if (heard !== "other" && speaking !== "other" && heard !== speaking) {
    return hasInterruptWord;
  }
  const fresh = words.filter((w) => !spoken.has(w));
  if (hasInterruptWord && fresh.length >= 2) return true;
  return fresh.length >= 3 && fresh.length / words.length >= 0.6;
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
 * Display name of the voice that will actually speak a reply —
 * voice domain, not UI chrome. Since 2026-12-12 that is Gemini's
 * Sulafat (warm female prebuilt voice) in every language, with
 * ElevenLabs (Meher/Rachel) only as the server fallback — same
 * order as /api/voice. The locale parameter stays so Settings does
 * not change shape if per-language voices ever return.
 */
export function zaaraVoiceName(_locale: Locale): string {
  return "Gemini (Sulafat)";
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
  if (serverAudio && !serverAudio.paused && !serverAudio.ended) return true;
  return speechSynthesisSupported() && window.speechSynthesis.speaking;
}

/** Server voice audio (Gemini/ElevenLabs) — at most one plays at a time. */
let serverAudio: HTMLAudioElement | null = null;
/** null = unknown yet, true = the voice route answered, false = no key (503). */
let serverVoiceKnown: boolean | null = null;
/** Generation counter — a new speak() or stopSpeaking() invalidates any
 *  in-flight server-voice fetch, so a stopped reply never starts playing. */
let speakGen = 0;
/** The speak() currently in flight, so a newer speak()/stopSpeaking()
 *  can abort its fetches, stop its audio and resolve its onEnd once. */
let activeSpeak: {
  finish: () => void;
  abort: AbortController;
  stopAudio: () => void;
} | null = null;

/**
 * Split reply text into server-TTS chunks — STUTTER FIX 2026-12-12.
 * The old path sent the WHOLE reply in one /api/voice call: Gemini
 * synthesised all of it, then the phone downloaded one big WAV
 * (24kHz PCM ≈ 48KB per second of speech) before a single word was
 * heard — seconds of silence on 4G, "pura reply bolne me time lagta
 * hai". Now the first chunk is short (fast synthesis, small download,
 * Zaara starts speaking quickly) and later chunks merge sentences up
 * to ~280 chars; each is prefetched while the previous one plays, so
 * there is no gap between sentences. Sentence boundaries are kept
 * for natural prosody; a single very long sentence is hard-split at
 * a word boundary. Pure function — unit-tested.
 */
export function chunkForServerTts(text: string): string[] {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
      continue;
    }
    const limit = chunks.length === 0 ? 110 : 280;
    if (current.length + 1 + sentence.length <= limit) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }
  if (current) chunks.push(current);
  const out: string[] = [];
  for (const chunk of chunks) {
    let rest = chunk;
    while (rest.length > 320) {
      const cut = rest.lastIndexOf(" ", 320);
      const at = cut > 120 ? cut : 320;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out.filter(Boolean);
}

/**
 * One /api/voice attempt for one chunk. Returns the audio blob, or
 * "unavailable" when the route answered 503 (no key / bad key / quota
 * — remembered for this page load so later replies skip the round
 * trip), or null on a transient failure. Never throws.
 */
async function fetchServerAudio(
  text: string,
  locale: Locale,
  signal: AbortSignal,
): Promise<Blob | "unavailable" | null> {
  if (serverVoiceKnown === false) return "unavailable";
  let res: Response;
  try {
    res = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, locale }),
      signal,
    });
  } catch {
    return null;
  }
  if (res.status === 503) {
    serverVoiceKnown = false;
    return "unavailable";
  }
  if (!res.ok) return null;
  serverVoiceKnown = true;
  try {
    const blob = await res.blob();
    return blob.size ? blob : null;
  } catch {
    return null;
  }
}

/**
 * Play one downloaded chunk. Resolves "ended" when it finishes (or is
 * stopped via the registered stop function), "error" on a decode/
 * playback error, "blocked" when the browser refuses play() — the
 * caller then resolves without falling back, so the same reply is
 * never spoken twice.
 */
function playServerBlob(
  blob: Blob,
  rate: number,
  registerStop: (stop: () => void) => void,
): Promise<"ended" | "error" | "blocked"> {
  return new Promise((resolve) => {
    const audio = new Audio(URL.createObjectURL(blob));
    // The Settings speed slider still controls the pace, as with the browser voice.
    audio.playbackRate = clamp(rate * ZAARA_VOICE_RATE, 0.5, 1.5);
    serverAudio = audio;
    let done = false;
    const settle = (result: "ended" | "error" | "blocked") => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(audio.src);
      if (serverAudio === audio) serverAudio = null;
      resolve(result);
    };
    audio.onended = () => settle("ended");
    audio.onerror = () => settle("error");
    registerStop(() => {
      audio.pause();
      settle("ended");
    });
    audio.play().catch(() => settle("blocked"));
  });
}

/** Injected pieces of the chunk queue — real ones in speak(), stubs in tests. */
export interface ServerSpeakDeps {
  fetchAudio: (text: string, signal: AbortSignal) => Promise<Blob | "unavailable" | null>;
  playAudio: (blob: Blob) => Promise<"ended" | "error" | "blocked">;
  /** Browser-voice fallback for the unspoken tail; must call done once. */
  speakBrowser: (text: string, done: () => void) => boolean;
  /** Fired once, when the first chunk is about to play. */
  onStart?: () => void;
  /** Fired once, when everything has been spoken (or resolved). */
  onEnd?: () => void;
  /** False once a newer speak()/stopSpeaking() superseded this queue. */
  isCurrent: () => boolean;
  signal: AbortSignal;
}

/**
 * Play server-TTS chunks back to back, prefetching each next chunk
 * while the current one plays — no synthesis/download gap between
 * sentences (STUTTER FIX 2026-12-12). Returns true when handled
 * (audio played, tail read by the browser voice, or superseded —
 * the superseder owns onEnd then); false only when NOTHING played,
 * so the caller can fall back to the browser voice for the whole
 * reply exactly as before.
 */
export async function runServerSpeakQueue(
  chunks: string[],
  deps: ServerSpeakDeps,
): Promise<boolean> {
  if (chunks.length === 0) return false;
  let started = false;
  let nextFetch: Promise<Blob | "unavailable" | null> | null = deps.fetchAudio(
    chunks[0],
    deps.signal,
  );
  for (let i = 0; i < chunks.length; i++) {
    const audio = await nextFetch;
    nextFetch = null;
    if (!deps.isCurrent()) return true;
    if (!audio || audio === "unavailable") {
      if (!started) return false;
      // Mid-reply failure (quota/network): the browser voice reads
      // the rest at once — Zaara never stops mid-sentence.
      const rest = chunks.slice(i).join(" ");
      const ok = deps.speakBrowser(rest, () => deps.onEnd?.());
      if (!ok) deps.onEnd?.();
      return true;
    }
    // Prefetch the next chunk while this one plays.
    if (i + 1 < chunks.length) {
      nextFetch = deps.fetchAudio(chunks[i + 1], deps.signal);
    }
    if (!started) {
      started = true;
      deps.onStart?.();
    }
    const result = await deps.playAudio(audio);
    if (!deps.isCurrent()) return true;
    if (result === "blocked") {
      // Play was blocked — resolve here so the caller does NOT fall
      // back to the browser voice and speak the same reply twice.
      deps.onEnd?.();
      return true;
    }
    // "error" on one chunk: skip it and keep going — the next chunk
    // is already prefetched, so the reply does not stall.
  }
  deps.onEnd?.();
  return true;
}

/**
 * Speak only the given reply text, in the user's language.
 * The server voice is tried first (sentence chunks with prefetch);
 * any failure falls back to the browser voice, and if neither can
 * speak, onEnd still fires once so the call loop never stalls in the
 * "speaking" phase. onStart fires once when sound actually begins —
 * the call loop uses it to start the barge-in echo guard from the
 * real audio start, not from the (seconds earlier) speak() call.
 * Returns true when some voice path may speak, false only when
 * nothing can. A new speak() (or stopSpeaking) always wins over
 * anything already speaking — including a sentence speaker still
 * reading a streamed reply, so two voices never overlap.
 */
export function speak(
  text: string,
  locale: Locale,
  rate = 1,
  onEnd?: () => void,
  onStart?: () => void,
): boolean {
  if (!text.trim()) return false;
  speakGen += 1;
  const gen = speakGen;
  activeSpeak?.abort.abort();
  activeSpeak?.stopAudio();
  activeSpeak?.finish();
  activeSpeak = null;
  for (const speaker of [...liveSentenceSpeakers]) speaker.cancel();
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();

  let endFired = false;
  const finishOnce = () => {
    if (endFired) return;
    endFired = true;
    onEnd?.();
  };
  const abort = new AbortController();
  let stopCurrentAudio: () => void = () => {};
  activeSpeak = { finish: finishOnce, abort, stopAudio: () => stopCurrentAudio() };

  // Cap total spoken text to protect the free quotas (the route caps
  // each chunk request at 2000 chars; chunks are far smaller).
  const chunks = chunkForServerTts(text.replace(/\s+/g, " ").trim().slice(0, 3000));
  void runServerSpeakQueue(chunks, {
    fetchAudio: (chunkText, signal) => fetchServerAudio(chunkText, locale, signal),
    playAudio: (blob) =>
      playServerBlob(blob, rate, (stop) => {
        stopCurrentAudio = stop;
      }),
    speakBrowser: (rest, done) => speakViaBrowser(rest, locale, rate, done, onStart),
    onStart,
    onEnd: finishOnce,
    isCurrent: () => gen === speakGen,
    signal: abort.signal,
  }).then((handled) => {
    if (gen !== speakGen) return;
    if (activeSpeak?.finish === finishOnce) activeSpeak = null;
    if (handled) return;
    const ok = speakViaBrowser(text, locale, rate, finishOnce, onStart);
    if (!ok) finishOnce();
  });
  return speechSynthesisSupported() || serverVoiceKnown !== false;
}

export function stopSpeaking(): void {
  speakGen += 1;
  activeSpeak?.abort.abort();
  activeSpeak?.stopAudio();
  // Mirror browser speech: stopping still resolves the pending onEnd once.
  activeSpeak?.finish();
  activeSpeak = null;
  // A streaming sentence speaker is voice too — stopping cancels it
  // (no onEnd: a stopped reply never resumes listening by itself,
  // the caller decides what happens next).
  for (const speaker of [...liveSentenceSpeakers]) speaker.cancel();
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
function speakViaBrowser(
  text: string,
  locale: Locale,
  rate = 1,
  onEnd?: () => void,
  onStart?: () => void,
): boolean {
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
    // Real audio start (first chunk only) — the call loop's echo
    // guard counts from here, not from the speak() call.
    if (index === 1 && onStart) utterance.onstart = () => onStart();
    utterance.onend = speakNext;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
  return true;
}

/**
 * Sentence-by-sentence streaming voice — the "Zaara speaks instantly"
 * path for call mode. Text is pushed in as the AI streams it; the
 * moment a sentence ends (. ? ! ।) it is spoken, instead of waiting
 * for the whole reply. onEnd fires exactly once, when finish() was
 * called AND every queued sentence has been spoken. cancel() stops
 * everything at once and never fires onEnd.
 *
 * Why browser TTS only, not server TTS: a per-sentence server
 * call costs one network round trip per sentence (~0.5–2s each) and
 * free-quota characters per sentence — that IS the delay SANNI
 * reported. Browser speechSynthesis starts in ~50–200ms with no
 * network, so the first sentence speaks almost the instant it
 * arrives. Full (non-streamed) replies still try the server voice first
 * via speak(). A live speaker registers itself so stopSpeaking()
 * cancels it like any other voice.
 */
const liveSentenceSpeakers = new Set<SentenceSpeaker>();

export class SentenceSpeaker {
  private queue: string[] = [];
  private buffer = "";
  private finished = false;
  private cancelled = false;
  private uttering = false;
  private ended = false;

  constructor(
    private locale: Locale,
    private rate = 1,
    private onEnd?: () => void,
  ) {
    liveSentenceSpeakers.add(this);
  }

  /** Feed streamed text in — complete sentences join the speak queue at once. */
  push(text: string): void {
    if (this.cancelled || this.finished) return;
    this.buffer += text;
    const { complete, rest } = extractCompleteSentences(this.buffer);
    this.buffer = rest;
    for (const sentence of complete) {
      for (const chunk of splitForSpeech(sentence)) this.queue.push(chunk);
    }
    this.pump();
  }

  /** No more text is coming — speak the tail, then fire onEnd once drained. */
  finish(): void {
    if (this.cancelled) return;
    this.finished = true;
    const tail = this.buffer.trim();
    this.buffer = "";
    if (tail) {
      for (const chunk of splitForSpeech(tail)) this.queue.push(chunk);
    }
    if (this.queue.length === 0 && !this.uttering) this.end();
    else this.pump();
  }

  /** Stop everything immediately — no onEnd, no resume. */
  cancel(): void {
    if (this.cancelled) return;
    this.cancelled = true;
    liveSentenceSpeakers.delete(this);
    if (speechSynthesisSupported()) window.speechSynthesis.cancel();
  }

  /** True while sentences are queued, buffered or being spoken. */
  get active(): boolean {
    return !this.cancelled && (this.uttering || this.queue.length > 0 || this.buffer.trim() !== "");
  }

  private end(): void {
    if (this.ended) return;
    this.ended = true;
    liveSentenceSpeakers.delete(this);
    this.onEnd?.();
  }

  private pump(): void {
    if (this.cancelled || this.uttering) return;
    const next = this.queue.shift();
    if (next === undefined) {
      if (this.finished) this.end();
      return;
    }
    if (!speechSynthesisSupported()) {
      // No browser voice at all — drop the queue and end, so the call
      // loop never stalls in "speaking" (captions still show the reply).
      this.queue = [];
      if (this.finished) this.end();
      return;
    }
    const voice = pickVoice(this.locale);
    const safeRate = clamp(clamp(this.rate, 0.5, 1.5) * ZAARA_VOICE_RATE, 0.5, 1.5);
    const utterance = new SpeechSynthesisUtterance(next);
    utterance.lang = VOICE_LANG[this.locale];
    utterance.rate = safeRate;
    utterance.pitch = 1.15;
    if (voice) utterance.voice = voice;
    this.uttering = true;
    utterance.onend = () => {
      this.uttering = false;
      if (this.cancelled) return;
      this.pump();
    };
    utterance.onerror = () => {
      // One bad chunk must not kill the rest of the reply.
      this.uttering = false;
      if (this.cancelled) return;
      this.pump();
    };
    window.speechSynthesis.speak(utterance);
  }
}
