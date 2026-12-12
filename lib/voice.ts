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
import { voiceDiagBeginReply, voiceDiagLog } from "@/lib/voice-diagnostics";
import { analyserRms, setVoiceAmplitude } from "@/lib/mood-glow";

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

/**
 * HARD interrupt words — alone they stop her at once ("ruk!").
 * ROUND-2 FIX 2026-12-12: "arre", "sun", "suno" and "wait" were
 * removed from this list. Zaara herself says "arre/suno" constantly
 * in her warm persona, and a one-word interim echo of "arre" (or a
 * mishearing that lands on it) interrupted her mid-reply — part of
 * the remaining ruk-ruk after round 1. Soft words now only count
 * with another fresh word beside them ("arre ruko" still works via
 * "ruko"; "arre suno na" via the fresh-word rule).
 */
const BARGE_IN_HARD_WORDS = new Set([
  "ruk", "ruko", "stop", "bas", "chup",
  "रुक", "रुको", "बस", "चुप", "स्टॉप",
]);

/** SOFT interrupt words — count only with another fresh word. */
const BARGE_IN_SOFT_WORDS = new Set([
  "sun", "suno", "wait", "arre",
  "सुन", "सुनो", "अरे", "वेट",
]);

/**
 * Roman ↔ Devanagari twins of the interrupt words. If her reply says
 * "suno" (Roman) and the mic hears her echo as "सुनो" (Devanagari),
 * that is still HER word — never an interruption. ROUND-2 FIX:
 * "arre/अरे", "stop/स्टॉप" and "wait/वेट" twins were MISSING — an
 * echoed "अरे" looked like a fresh interrupt word even when her
 * Roman reply contained "arre". All pairs are listed now.
 */
const BARGE_IN_TWINS: Record<string, string> = {
  ruk: "रुक", "रुक": "ruk",
  ruko: "रुको", "रुको": "ruko",
  bas: "बस", "बस": "bas",
  chup: "चुप", "चुप": "chup",
  sun: "सुन", "सुन": "sun",
  suno: "सुनो", "सुनो": "suno",
  arre: "अरे", "अरे": "arre",
  stop: "स्टॉप", "स्टॉप": "stop",
  wait: "वेट", "वेट": "wait",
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
  // Spoken words plus their other-script twins — her echo in either
  // script is still her words, never fresh.
  const spoken = new Set<string>();
  for (const w of speechWords(spokenText)) {
    spoken.add(w);
    if (BARGE_IN_TWINS[w]) spoken.add(BARGE_IN_TWINS[w]);
  }
  const isFreshInterrupt = (set: Set<string>) =>
    words.some((w) => set.has(w) && !spoken.has(w));
  const hasHardWord = isFreshInterrupt(BARGE_IN_HARD_WORDS);
  const hasSoftWord = isFreshInterrupt(BARGE_IN_SOFT_WORDS);
  // One word: only a HARD interrupt ("ruk", "bas", "stop") counts.
  // A lone echoed/misheard "arre" or "suno" never stops her.
  if (words.length === 1) return hasHardWord;
  const heard = dominantScript(interim);
  const speaking = dominantScript(spokenText);
  if (heard !== "other" && speaking !== "other" && heard !== speaking) {
    // Script mismatch: only a hard interrupt word counts — soft
    // words are exactly what her echo produces.
    return hasHardWord;
  }
  const fresh = words.filter((w) => !spoken.has(w));
  // A hard word she is NOT saying, with anything beside it, is an
  // interrupt ("arre ruko" — "arre" may be her echo, "ruko" is not).
  if (hasHardWord && words.length >= 2) return true;
  if (hasSoftWord && fresh.length >= 2) return true;
  return fresh.length >= 3 && fresh.length / words.length >= 0.6;
}

/** Names that usually belong to a clear female system voice. No voice is ever cloned. */
const FEMALE_VOICE_HINT =
  /female|zira|samantha|aria|jenny|natasha|kalpana|heera|swara|lekha|google हिन्दी|google us english|microsoft .*female/i;

/**
 * Zaara speaks slower than the nominal rate — soft, warm and
 * unhurried, like someone close talking from the heart (SANNI's tone
 * spec 2026-12-12: TTS rate 0.85–0.92 for calm, settled delivery).
 * Applied on top of the user's Settings speed, so at the default
 * slider position (1.0×) her effective rate is 0.90, and the slider
 * still controls the overall pace from there. Saved slider positions
 * are kept as-is; only this built-in softness factor changed
 * (0.95 -> 0.90). Gemini Live speed is model-side and is carried by
 * the persona instruction, not by this constant.
 */
export const ZAARA_VOICE_RATE = 0.9;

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
  // ROUND-2 FIX 2026-12-12: prefer LOCAL voices over remote ones.
  // Chrome's "Google हिन्दी" voice is network-synthesised — on slow
  // 4G every utterance waits on the network and speech stutters
  // sentence by sentence. A local voice speaks instantly, offline.
  const female = (list: SpeechSynthesisVoice[]) =>
    list.find((v) => FEMALE_VOICE_HINT.test(v.name));
  const local = (list: SpeechSynthesisVoice[]) => list.filter((v) => v.localService);
  return (
    female(local(exact)) ??
    local(exact)[0] ??
    female(exact) ??
    exact[0] ??
    female(local(sameFamily)) ??
    local(sameFamily)[0] ??
    female(sameFamily) ??
    sameFamily[0] ??
    null
  );
}

/**
 * Which system voice WOULD speak, and whether it is local (instant,
 * offline) or remote (network-synthesised per utterance). ROUND-3:
 * call mode streams replies through the browser voice — on a phone
 * with no local Hindi voice that is Chrome's network "Google हिन्दी",
 * which stutters badly on slow data, while chat read-aloud uses the
 * finished-reply Gemini path and stays smooth. That split is exactly
 * SANNI's "calling pe sirf" report, so the call loop checks this and
 * only streams through a LOCAL voice.
 */
export function browserVoiceInfo(
  locale: Locale,
): { name: string; local: boolean } | null {
  const voice = pickVoice(locale);
  if (!voice) return null;
  return { name: voice.name, local: voice.localService };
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
  if (liveChunkSources.size > 0) return true;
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
 * ROUND-4: last measured TTS download speed (bytes/sec), remembered
 * across replies. Call-mode network contention is the remaining
 * stutter suspect — everything (recognition upload, chat stream,
 * vision frame upload, TTS downloads) shares SANNI's 2.98–130KB/s
 * connection. The vision frame planner reads this to skip/shrink
 * the frame on slow links: audio always wins. Null = never measured.
 */
let lastMeasuredDownloadBps: number | null = null;
let lastMeasuredDownloadAt = 0;

export function lastMeasuredDownloadBytesPerSecond(): number | null {
  // A measurement older than a minute says nothing about the link
  // now (mobile data swings 3→130KB/s) — re-probe instead of
  // pinning her to the browser voice for the whole page load.
  if (lastMeasuredDownloadBps === null) return null;
  if (Date.now() - lastMeasuredDownloadAt > 60_000) return null;
  return lastMeasuredDownloadBps;
}

function noteMeasuredDownload(bps: number): void {
  lastMeasuredDownloadBps = bps;
  lastMeasuredDownloadAt = Date.now();
}

/** True while a speak() queue is fetching/playing — vision yields. */
export function isServerVoiceBusy(): boolean {
  return activeSpeak !== null;
}

/**
 * ROUND-5 (measured live 2026-12-12): the live voice route failed
 * 19 of 20 requests (fast 502s) while chat was healthy — Gemini
 * TTS upstream/quota was effectively down. Every call reply then
 * tried the server, failed, and fell to the browser NETWORK voice
 * on SANNI's phone: the ruk-ruk that survived rounds 1-4. One
 * success in 20 also means the voice flipped reply to reply.
 * Rule now: after 2 consecutive failed speak() queues the server
 * voice is marked down for 5 minutes — the WHOLE call speaks in
 * one consistent browser voice with an honest on-screen note —
 * then one probe may recover Sulafat. Successful audio for exact
 * repeated text (the greeting) is cached, so it costs no quota.
 */
let serverVoiceFailStreak = 0;
let serverVoiceDownUntil = 0;
const serverAudioCache = new Map<string, Blob>();

export function isServerVoiceDown(): boolean {
  return serverVoiceKnown === false || Date.now() < serverVoiceDownUntil;
}

function noteServerVoiceQueueResult(handled: boolean): void {
  if (handled) {
    serverVoiceFailStreak = 0;
    return;
  }
  serverVoiceFailStreak += 1;
  if (serverVoiceFailStreak >= 2 && Date.now() >= serverVoiceDownUntil) {
    serverVoiceDownUntil = Date.now() + 5 * 60_000;
    voiceDiagLog("server voice down — whole call stays on browser voice for 5 min");
  }
}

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
  // ROUND-4: a short reply (the normal 1–2 sentence call reply)
  // is ONE chunk — one Gemini TTS call instead of two or three.
  // Every extra chunk is another free-tier quota hit on the same
  // key that chat + vision also use, another download competing
  // on a 3KB/s link, and another join that can gap. Long replies
  // (read-aloud) keep the chunked pipeline below.
  const whole = sentences.join(" ");
  if (whole.length <= 300) return [whole];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
      continue;
    }
    // ROUND-2: first chunk shorter (fast first audio), later chunks
    // larger (fewer synthesis round trips = fewer chances to gap).
    const limit = chunks.length === 0 ? 90 : 360;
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
    while (rest.length > 420) {
      const cut = rest.lastIndexOf(" ", 420);
      const at = cut > 160 ? cut : 420;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out.filter(Boolean);
}

/** One fetched chunk plus its measured DOWNLOAD speed (bytes/sec),
 *  when the download was long enough to measure honestly. */
export interface ServerAudioFetch {
  blob: Blob;
  downloadBytesPerSecond?: number;
  /** Which provider actually spoke (route header) — diagnostics. */
  engine?: string;
  /** audio/mpeg | audio/wav — diagnostics. */
  format?: string;
  /** Whole fetch wall time (synthesis + download) — diagnostics. */
  fetchMs?: number;
  /** Server-side synthesis+encode time (route header) — diagnostics. */
  synthMs?: number;
}

/**
 * One /api/voice attempt for one chunk. Returns the audio blob (with
 * measured download speed), or "unavailable" when the route answered
 * 503 (no key / bad key / quota — remembered for this page load so
 * later replies skip the round trip), or null on a transient
 * failure. Never throws.
 *
 * ROUND-2: the body is read as a stream so DOWNLOAD speed is
 * measured from first byte to last — synthesis time on the server
 * (seconds) must not masquerade as slow bandwidth, or every reply
 * would look "slow" and fall back to the browser voice.
 */
async function fetchServerAudio(
  text: string,
  locale: Locale,
  signal: AbortSignal,
): Promise<ServerAudioFetch | "unavailable" | null> {
  if (serverVoiceKnown === false || Date.now() < serverVoiceDownUntil) {
    voiceDiagLog("chunk fetch skipped: server voice down (one-voice call rule)");
    return "unavailable";
  }
  const cacheKey = `${locale}:${text}`;
  const cached = serverAudioCache.get(cacheKey);
  if (cached) {
    voiceDiagLog("chunk audio from cache (repeated text, no quota spent)");
    return { blob: cached, engine: "cache", format: cached.type || "audio/mpeg" };
  }
  const fetchStartedAt = Date.now();
  let res: Response;
  try {
    res = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, locale }),
      signal,
      // ROUND-4: audio wins the connection. TTS chunk downloads are
      // the highest-priority traffic in a call; the vision frame
      // fetch is explicitly low priority (ChatBox).
      priority: "high",
    } as RequestInit);
  } catch {
    voiceDiagLog(`chunk fetch network error after ${Date.now() - fetchStartedAt}ms`);
    return null;
  }
  if (res.status === 503) {
    // ROUND-3 FIX: only a missing/bad key poisons the server voice
    // for the page load. Quota (429) is transient — remembering it
    // as "no server voice" made every later chunk/reply silently
    // switch to the browser voice mid-call, which feels exactly
    // like ruk-ruk. The route sends the reason; read it.
    let reason = "";
    try {
      const data = (await res.clone().json()) as { reason?: string };
      reason = data.reason ?? "";
    } catch {
      // No JSON body — reason stays unknown, treat as transient.
    }
    voiceDiagLog(
      `chunk fetch 503 voice-unavailable reason=${reason || "unknown"} after ${Date.now() - fetchStartedAt}ms`,
    );
    if (reason === "no-key" || reason === "bad-key") serverVoiceKnown = false;
    return "unavailable";
  }
  if (!res.ok) {
    voiceDiagLog(`chunk fetch HTTP ${res.status} after ${Date.now() - fetchStartedAt}ms`);
    return null;
  }
  serverVoiceKnown = true;
  try {
    const contentType = res.headers.get("Content-Type") ?? "audio/mpeg";
    const engine = res.headers.get("X-Zaara-Voice-Engine") ?? undefined;
    const synthMsRaw = Number(res.headers.get("X-Zaara-Voice-Synth-Ms"));
    const synthMs = Number.isFinite(synthMsRaw) && synthMsRaw > 0 ? synthMsRaw : undefined;
    if (!res.body) {
      const blob = await res.blob();
      return blob.size
        ? { blob, engine, format: contentType, fetchMs: Date.now() - fetchStartedAt, synthMs }
        : null;
    }
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    let firstByteAt = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      if (!firstByteAt) firstByteAt = Date.now();
      parts.push(value);
      total += value.length;
    }
    if (!total) return null;
    const downloadSeconds = firstByteAt ? (Date.now() - firstByteAt) / 1000 : 0;
    const blob = new Blob(parts as BlobPart[], { type: contentType });
    if (serverAudioCache.size >= 4) serverAudioCache.clear();
    serverAudioCache.set(cacheKey, blob);
    // Only trust the measurement when the download actually took
    // measurable time; a tiny/fast download says nothing about speed.
    const base: ServerAudioFetch = {
      blob,
      engine,
      format: contentType,
      fetchMs: Date.now() - fetchStartedAt,
      synthMs,
    };
    if (downloadSeconds >= 0.2 && total >= 8000) {
      const bps = total / downloadSeconds;
      noteMeasuredDownload(bps);
      return { ...base, downloadBytesPerSecond: bps };
    }
    return base;
  } catch {
    voiceDiagLog(`chunk download broke after ${Date.now() - fetchStartedAt}ms`);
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

/**
 * Gapless Web Audio playback — ROUND-2 FIX 2026-12-12. Each chunk
 * used to be a fresh <audio> element: element creation + decode on
 * a mobile browser gaps every join, and waveform discontinuity at
 * joins clicks ("khar-khar"). Now chunks are decoded ahead of time
 * (prepareServerAudio, while the previous chunk plays) and scheduled
 * back-to-back on ONE AudioContext with 5ms micro fade-in/out per
 * chunk, so joins are sample-accurate and click-free. Any Web Audio
 * failure falls back to the <audio> element path — never silence.
 */
let voiceAudioCtx: AudioContext | null = null;
let nextChunkStartTime = 0;
const liveChunkSources = new Set<AudioBufferSourceNode>();
/** Lip-sync analyser tap on server-voice playback (mood-glow bus). */
let voiceAnalyser: AnalyserNode | null = null;
let voiceAmplitudeTimer: ReturnType<typeof setInterval> | null = null;

function ensureVoiceAnalyser(ctx: AudioContext): AnalyserNode {
  if (!voiceAnalyser || voiceAnalyser.context !== ctx) {
    voiceAnalyser = ctx.createAnalyser();
    voiceAnalyser.fftSize = 512;
    voiceAnalyser.connect(ctx.destination);
  }
  return voiceAnalyser;
}

/** Sample playback RMS into the lip-sync bus while chunks play. */
function syncVoiceAmplitudeTimer(): void {
  if (liveChunkSources.size > 0 && voiceAnalyser && !voiceAmplitudeTimer) {
    const analyser = voiceAnalyser;
    voiceAmplitudeTimer = setInterval(() => {
      setVoiceAmplitude(analyserRms(analyser));
    }, 50);
  } else if (liveChunkSources.size === 0 && voiceAmplitudeTimer) {
    clearInterval(voiceAmplitudeTimer);
    voiceAmplitudeTimer = null;
    setVoiceAmplitude(0);
  }
}

/**
 * Create/resume the shared AudioContext inside a user gesture
 * (call start). Mobile autoplay policies block audio contexts
 * created outside a gesture; resuming here, on the Call tap, keeps
 * later chunk scheduling unblocked. Safe to call repeatedly.
 */
export function unlockVoiceAudio(): void {
  if (typeof window === "undefined") return;
  try {
    if (!voiceAudioCtx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      voiceAudioCtx = new Ctor();
    }
    if (voiceAudioCtx.state === "suspended") void voiceAudioCtx.resume();
  } catch {
    voiceAudioCtx = null;
  }
}

export interface PreparedServerAudio {
  blob: Blob;
  buffer?: AudioBuffer;
}

/**
 * Trim encoder padding silence from decoded chunk edges.
 * ROUND-3 MEASURED: lamejs MP3 chunks carry ~80–96ms of extra
 * frame padding (1s PCM → 17280 frame samples). Chrome's
 * decodeAudioData does not trim encoder delay, so every chunk join
 * had that much dead air. Chat read-aloud has the same joins, so
 * this was not the call-only culprit — but trimming (max 150ms per
 * edge, keep 10ms) makes joins tight everywhere. Pure — unit-tested.
 */
export function trimSilenceEdges(
  samples: Float32Array,
  sampleRate: number,
): { start: number; end: number } {
  const threshold = 0.01;
  const maxTrim = Math.floor(sampleRate * 0.15);
  const keep = Math.floor(sampleRate * 0.01);
  let start = 0;
  while (start < Math.min(maxTrim, samples.length) && Math.abs(samples[start]) < threshold) start++;
  let end = samples.length;
  while (
    end > Math.max(samples.length - maxTrim, start) &&
    Math.abs(samples[end - 1]) < threshold
  ) end--;
  return {
    start: Math.max(0, start - keep),
    end: Math.min(samples.length, end + keep),
  };
}

/** Decode a chunk ahead of playback (no-op fallback keeps the blob). */
async function prepareServerAudio(blob: Blob): Promise<PreparedServerAudio> {
  unlockVoiceAudio();
  if (!voiceAudioCtx) return { blob };
  try {
    const data = await blob.arrayBuffer();
    const decoded = await voiceAudioCtx.decodeAudioData(data.slice(0));
    // Trim MP3 encoder padding so chunk joins have no dead air.
    let buffer = decoded;
    try {
      const channel = decoded.getChannelData(0);
      const { start, end } = trimSilenceEdges(channel, decoded.sampleRate);
      if (start > 0 || end < channel.length) {
        const trimmed = voiceAudioCtx.createBuffer(
          decoded.numberOfChannels,
          Math.max(1, end - start),
          decoded.sampleRate,
        );
        for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
          trimmed.copyToChannel(decoded.getChannelData(ch).subarray(start, end), ch);
        }
        buffer = trimmed;
      }
      voiceDiagLog(
        `decoded chunk ${decoded.duration.toFixed(2)}s -> ${buffer.duration.toFixed(2)}s, ctx ${voiceAudioCtx.sampleRate}Hz state=${voiceAudioCtx.state}`,
      );
    } catch {
      buffer = decoded;
    }
    return { blob, buffer };
  } catch {
    voiceDiagLog("chunk decode failed — <audio> fallback");
    return { blob };
  }
}

function playPreparedServerAudio(
  prepared: PreparedServerAudio,
  rate: number,
  registerStop: (stop: () => void) => void,
): Promise<"ended" | "error" | "blocked"> {
  const ctx = voiceAudioCtx;
  if (!ctx || !prepared.buffer) {
    return playServerBlob(prepared.blob, rate, registerStop);
  }
  if (ctx.state === "suspended") {
    voiceDiagLog("AudioContext suspended — <audio> fallback");
    // Autoplay policy still holding it — the <audio> element path
    // is allowed after the call-start gesture; use it instead of
    // scheduling into silence.
    void ctx.resume();
    return playServerBlob(prepared.blob, rate, registerStop);
  }
  return new Promise((resolve) => {
    const source = ctx.createBufferSource();
    source.buffer = prepared.buffer as AudioBuffer;
    const playbackRate = clamp(rate * ZAARA_VOICE_RATE, 0.5, 1.5);
    source.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    source.connect(gain);
    // Through the lip-sync analyser tap (pass-through) so her mouth
    // follows the real voice; audio path otherwise unchanged.
    gain.connect(ensureVoiceAnalyser(ctx));
    const startAt = Math.max(ctx.currentTime + 0.02, nextChunkStartTime);
    voiceDiagLog(
      `play chunk scheduled in ${Math.max(0, Math.round((startAt - ctx.currentTime) * 1000))}ms, ${(prepared.buffer!.duration / clamp(rate * ZAARA_VOICE_RATE, 0.5, 1.5)).toFixed(2)}s audio`,
    );
    const duration = prepared.buffer!.duration / playbackRate;
    const endAt = startAt + duration;
    nextChunkStartTime = endAt;
    // 5ms micro fades — chunk joins never click/pop.
    const fade = Math.min(0.005, duration / 4);
    gain.gain.setValueAtTime(0, startAt);
    gain.gain.linearRampToValueAtTime(1, startAt + fade);
    gain.gain.setValueAtTime(1, Math.max(startAt + fade, endAt - fade));
    gain.gain.linearRampToValueAtTime(0, endAt);
    liveChunkSources.add(source);
    syncVoiceAmplitudeTimer();
    let done = false;
    const settle = (result: "ended" | "error" | "blocked") => {
      if (done) return;
      done = true;
      liveChunkSources.delete(source);
      syncVoiceAmplitudeTimer();
      resolve(result);
    };
    source.onended = () => settle("ended");
    registerStop(() => {
      nextChunkStartTime = 0;
      try {
        source.stop();
      } catch {
        // Already ended.
      }
      settle("ended");
    });
    try {
      source.start(startAt);
    } catch {
      settle("error");
    }
  });
}

/** Injected pieces of the chunk queue — real ones in speak(), stubs in tests. */
export interface ServerSpeakDeps {
  fetchAudio: (
    text: string,
    signal: AbortSignal,
  ) => Promise<ServerAudioFetch | Blob | "unavailable" | null>;
  /** Optional decode-ahead step; its result is passed to playAudio. */
  prepareAudio?: (blob: Blob) => Promise<unknown>;
  playAudio: (audio: Blob | unknown) => Promise<"ended" | "error" | "blocked">;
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
 * Play server-TTS chunks back to back — ROUND-2 STUTTER FIX
 * 2026-12-12 (SANNI still heard ruk-ruk on slow 4G after round 1;
 * his screenshots showed 2.98–130KB/s). Round 1 prefetched ONE
 * chunk ahead and started playing on the first chunk: when chunk
 * N+1's synthesis+download took longer than chunk N's playback,
 * every join gapped. Now:
 * - ADAPTIVE PRE-BUFFER: playback (and onStart) waits until at
 *   least 2 chunks are in memory — the WHOLE reply when it is
 *   short (≤3 chunks, the normal call reply). Once she starts,
 *   she does not stop mid-reply.
 * - BANDWIDTH DETECTION + INSTANT FALLBACK: the first chunk's
 *   DOWNLOAD speed is measured byte-stream time only (synthesis
 *   excluded). MP3 speech needs ~4KB/s; under ~8KB/s (2× realtime)
 *   the connection cannot sustain server voice, so the queue
 *   returns false at once and the browser voice speaks the whole
 *   reply — no waiting through stutter. (The 35KB/s figure from
 *   the WAV era would misfire now: it was sized for 32KB/s WAV.)
 * - DEPTH-2 PIPELINE: while chunk i plays, chunks i+1 and i+2 are
 *   already fetching (max 2 concurrent, so quota/rate limits and a
 *   weak uplink are not hammered).
 * Returns true when handled (audio played, tail read by the
 * browser voice, or superseded — the superseder owns onEnd then);
 * false only when NOTHING played, so the caller can fall back to
 * the browser voice for the whole reply exactly as before.
 */
export async function runServerSpeakQueue(
  chunks: string[],
  deps: ServerSpeakDeps,
): Promise<boolean> {
  if (chunks.length === 0) return false;
  voiceDiagLog(`server queue: ${chunks.length} chunk(s), chars=${chunks.map((c) => c.length).join("/")}`);
  // ROUND-4: the link was already measured too slow for server
  // voice on a recent reply (<8KB/s, under 2× the MP3 rate) —
  // do not spend 10+ seconds downloading one chunk to discover
  // it again. Browser voice speaks the whole reply now. The
  // measurement expires after 60s, so a recovered link re-probes.
  const knownBps = lastMeasuredDownloadBytesPerSecond();
  if (knownBps !== null && knownBps < 8_000 && speechSynthesisSupported()) {
    voiceDiagLog(
      `known download ${(knownBps / 1000).toFixed(1)}KB/s under 8KB/s — browser voice speaks whole reply (no server wait)`,
    );
    return false;
  }
  const fetches: (Promise<ServerAudioFetch | "unavailable" | null> | null)[] =
    chunks.map(() => null);
  let nextToStart = 0;
  let inFlight = 0;
  let fetchLimit = -1;
  const pumpFetches = () => {
    // ROUND-4: max 2 concurrent chunk fetches (was 3). Each fetch
    // is a Gemini TTS call on the same free-tier key chat + vision
    // use; three at once invites 429 quota failures mid-reply, and
    // on a 3KB/s link parallel downloads just split the same pipe.
    while (inFlight < 2 && nextToStart < chunks.length && nextToStart <= fetchLimit) {
      const index = nextToStart;
      nextToStart += 1;
      inFlight += 1;
      const fetchStartedAt = Date.now();
      fetches[index] = Promise.resolve(deps.fetchAudio(chunks[index], deps.signal))
        .then(async (result) => {
          // ROUND-3: one retry on a TRANSIENT failure (network/502).
          // Before, a failed mid-reply chunk switched the tail to the
          // browser voice at once — a voice change mid-sentence that
          // feels like ruk-ruk. "unavailable" (quota/key) is not
          // retried: the route already tried both providers.
          if (result === null && deps.isCurrent()) {
            voiceDiagLog(`chunk ${index + 1} transient failure — retrying once`);
            result = await Promise.resolve(
              deps.fetchAudio(chunks[index], deps.signal),
            ).catch(() => null);
          }
          const normalized: ServerAudioFetch | "unavailable" | null =
            result && result !== "unavailable" && result instanceof Blob
              ? { blob: result }
              : (result as ServerAudioFetch | "unavailable" | null);
          if (normalized && normalized !== "unavailable") {
            const speed = normalized.downloadBytesPerSecond
              ? ` dl=${(normalized.downloadBytesPerSecond / 1000).toFixed(1)}KB/s`
              : "";
            const synth = normalized.synthMs ? ` synth=${normalized.synthMs}ms` : "";
            voiceDiagLog(
              `chunk ${index + 1} ready engine=${normalized.engine ?? "?"} ${normalized.format ?? ""} ${normalized.blob.size}B fetch=${Date.now() - fetchStartedAt}ms${synth}${speed}`,
            );
          } else {
            voiceDiagLog(
              `chunk ${index + 1} FAILED (${normalized === "unavailable" ? "unavailable" : "transient"}) after ${Date.now() - fetchStartedAt}ms`,
            );
          }
          return normalized;
        })
        .catch(() => null)
        .finally(() => {
          inFlight -= 1;
          pumpFetches();
        });
    }
  };
  const ensureFetches = (uptoIndex: number) => {
    fetchLimit = Math.max(fetchLimit, Math.min(uptoIndex, chunks.length - 1));
    pumpFetches();
  };

  // Pre-buffer phase: queue every chunk fetch (the scheduler caps
  // concurrency at 3), measure real speed from the first download,
  // then decide how much must be in memory before the first word
  // plays. Queueing all fetches up front keeps the pipeline full —
  // a fetch slot never sits idle while playback catches up.
  ensureFetches(chunks.length - 1);
  const first = await fetches[0];
  if (!deps.isCurrent()) return true;
  if (!first || first === "unavailable") {
    voiceDiagLog("first chunk unavailable — whole reply falls back to browser voice");
    return false;
  }
  // Instant speed fallback: measured download under ~8KB/s cannot
  // sustain even 4KB/s MP3 with headroom — browser voice speaks the
  // whole reply now, no pre-buffer wait, no stutter. A single-chunk
  // reply is already downloaded, so it simply plays.
  if (
    chunks.length > 1 &&
    first.downloadBytesPerSecond !== undefined &&
    first.downloadBytesPerSecond < 8_000
  ) {
    voiceDiagLog(
      `download ${(first.downloadBytesPerSecond / 1000).toFixed(1)}KB/s under 8KB/s — instant browser-voice fallback`,
    );
    return false;
  }
  // ROUND-3 adaptive depth: if fetching chunk 1 took longer than
  // chunk 1 will PLAY (MP3 bytes/4000 ≈ speech seconds), the
  // pipeline can never stay ahead — synthesis variance alone drains
  // a 3-chunk buffer mid-reply. Buffer the whole reply then (call
  // replies are short); a later start beats mid-reply gaps.
  const firstSpeechSeconds = first.blob.size / 4000;
  const pipelineStarves =
    first.fetchMs !== undefined && first.fetchMs / 1000 > firstSpeechSeconds;
  const preBufferTarget =
    chunks.length <= 3 || pipelineStarves ? chunks.length : 3;
  voiceDiagLog(
    `pre-buffer target ${preBufferTarget}/${chunks.length} chunk(s)${pipelineStarves ? " (fetch slower than playback — buffering all)" : ""}`,
  );
  if (preBufferTarget > 1) {
    // Await each pre-buffer fetch explicitly: entries past the
    // concurrency cap are still null until pumpFetches starts them,
    // and Promise.all over nulls would resolve instantly — the
    // buffer would not actually be full (round-3 test caught this).
    for (let i = 1; i < preBufferTarget; i++) {
      ensureFetches(i);
      await fetches[i];
      if (!deps.isCurrent()) return true;
    }
    // ROUND-4 one-voice rule: if any pre-buffered chunk already
    // failed (quota 429 mid-reply is the usual cause), do NOT start
    // in Sulafat and switch to the browser voice mid-sentence —
    // that switch IS the ruk-ruk SANNI hears. Nothing has played
    // yet, so the whole reply goes to the browser voice in one
    // consistent voice. Call replies pre-buffer fully, so this
    // covers the whole reply there.
    for (let i = 1; i < preBufferTarget; i++) {
      const buffered = await fetches[i];
      if (!buffered || buffered === "unavailable") {
        voiceDiagLog(
          `pre-buffer chunk ${i + 1} failed before playback — whole reply in ONE browser voice (no mid-sentence switch)`,
        );
        return false;
      }
    }
  }

  // Decode-ahead: chunk i+1 decodes while chunk i plays, so joins
  // are gapless (Web Audio scheduling in the real player).
  const prepared: (Promise<unknown> | null)[] = chunks.map(() => null);
  const ensurePrepared = (index: number) => {
    if (index >= chunks.length || prepared[index] || !deps.prepareAudio) return;
    prepared[index] = Promise.resolve(fetches[index])
      .then((fetched) =>
        fetched && fetched !== "unavailable"
          ? deps.prepareAudio!(fetched.blob)
          : null,
      )
      .catch(() => null);
  };
  ensurePrepared(0);

  let started = false;
  let lastPlayEndedAt = 0;
  for (let i = 0; i < chunks.length; i++) {
    ensureFetches(i + 2);
    ensurePrepared(i + 1);
    const waitStartedAt = Date.now();
    const fetched = await fetches[i];
    const bufferWaitMs = Date.now() - waitStartedAt;
    if (started && bufferWaitMs > 30) {
      voiceDiagLog(`BUFFER WAIT chunk ${i + 1}: playback starved ${bufferWaitMs}ms`);
    }
    if (!deps.isCurrent()) return true;
    if (!fetched || fetched === "unavailable") {
      if (!started) return false;
      // Mid-reply failure (quota/network): the browser voice reads
      // the rest at once — Zaara never stops mid-sentence.
      voiceDiagLog(`mid-reply chunk ${i + 1} failed — browser voice reads tail (voice switch)`);
      const rest = chunks.slice(i).join(" ");
      const ok = deps.speakBrowser(rest, () => deps.onEnd?.());
      if (!ok) deps.onEnd?.();
      return true;
    }
    if (!started) {
      started = true;
      deps.onStart?.();
    }
    const audio = deps.prepareAudio
      ? ((await prepared[i]) ?? fetched.blob)
      : fetched.blob;
    if (!deps.isCurrent()) return true;
    if (started && lastPlayEndedAt) {
      const gapMs = Date.now() - lastPlayEndedAt;
      if (gapMs > 60) voiceDiagLog(`GAP before chunk ${i + 1}: ${gapMs}ms silence`);
    }
    const result = await deps.playAudio(audio);
    lastPlayEndedAt = Date.now();
    if (!deps.isCurrent()) return true;
    if (result === "blocked") {
      voiceDiagLog(`chunk ${i + 1} play BLOCKED by browser`);
      // Play was blocked — resolve here so the caller does NOT fall
      // back to the browser voice and speak the same reply twice.
      deps.onEnd?.();
      return true;
    }
    if (result === "error") {
      // ROUND-3: never skip words silently (a missing sentence is
      // ruk-ruk too) — browser voice reads this chunk and the tail.
      voiceDiagLog(`chunk ${i + 1} play ERROR — browser voice reads chunk+tail`);
      const rest = chunks.slice(i).join(" ");
      const ok = deps.speakBrowser(rest, () => deps.onEnd?.());
      if (!ok) deps.onEnd?.();
      return true;
    }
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
  diagSource = "speak",
): boolean {
  if (!text.trim()) return false;
  voiceDiagBeginReply(diagSource);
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
    prepareAudio: (blob) => prepareServerAudio(blob),
    playAudio: (audio) =>
      playPreparedServerAudio(audio as PreparedServerAudio, rate, (stop) => {
        stopCurrentAudio = stop;
      }),
    speakBrowser: (rest, done) => speakViaBrowser(rest, locale, rate, done, onStart),
    onStart,
    onEnd: finishOnce,
    isCurrent: () => gen === speakGen,
    signal: abort.signal,
  }).then((handled) => {
    if (gen !== speakGen) return;
    noteServerVoiceQueueResult(handled);
    if (activeSpeak?.finish === finishOnce) activeSpeak = null;
    if (handled) return;
    voiceDiagLog("server queue returned false — browser voice speaks whole reply");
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
  voiceDiagLog(
    `browser voice: ${voice ? `${voice.name} (${voice.localService ? "local" : "REMOTE/network"})` : "default"}, ${chunks.length} utterance(s)`,
  );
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

  private startFired = false;
  /** ROUND-3 jitter buffer: first utterance waits for a second
   *  queued chunk (or finish, or 900ms) so a slow LLM stream does
   *  not starve the speaker between sentence 1 and 2. */
  private jitterTimer: ReturnType<typeof setTimeout> | null = null;
  private jitterReleased = false;
  private starvedSince = 0;
  private utteranceCount = 0;

  constructor(
    private locale: Locale,
    private rate = 1,
    private onEnd?: () => void,
    private onStart?: () => void,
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
    if (complete.length) {
      voiceDiagLog(
        `stream sentence queued (queue=${this.queue.length}, uttering=${this.uttering})`,
      );
      if (this.starvedSince) {
        voiceDiagLog(
          `STREAM STARVATION: speaker waited ${Date.now() - this.starvedSince}ms for next sentence`,
        );
        this.starvedSince = 0;
      }
    }
    this.pump();
  }

  /** No more text is coming — speak the tail, then fire onEnd once drained. */
  finish(): void {
    if (this.cancelled) return;
    this.finished = true;
    this.jitterReleased = true;
    if (this.jitterTimer) {
      clearTimeout(this.jitterTimer);
      this.jitterTimer = null;
    }
    voiceDiagLog(`stream finished (queue=${this.queue.length})`);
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
    if (this.jitterTimer) clearTimeout(this.jitterTimer);
    voiceDiagLog("sentence speaker cancelled");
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
    // Jitter buffer before the FIRST utterance only.
    if (!this.jitterReleased && this.utteranceCount === 0) {
      if (this.queue.length >= 2 || this.finished) {
        this.jitterReleased = true;
      } else {
        if (!this.jitterTimer) {
          this.jitterTimer = setTimeout(() => {
            this.jitterTimer = null;
            this.jitterReleased = true;
            this.pump();
          }, 900);
        }
        return;
      }
    }
    let next = this.queue.shift();
    if (next === undefined) {
      if (this.finished) this.end();
      else if (this.utteranceCount > 0 && !this.starvedSince) {
        this.starvedSince = Date.now();
      }
      return;
    }
    // ROUND-2 FIX: merge already-queued sentences into ONE utterance
    // (up to ~320 chars). Every utterance boundary is a potential
    // audible gap — worst with a network system voice on slow 4G —
    // so fewer, longer utterances speak smoother. Sentences still
    // arriving later join the next utterance as before.
    while (this.queue.length > 0 && next.length + 1 + this.queue[0].length <= 320) {
      next = `${next} ${this.queue.shift()}`;
    }
    if (!speechSynthesisSupported()) {
      // No browser voice at all — drop the queue and end, so the call
      // loop never stalls in "speaking" (captions still show the reply).
      this.queue = [];
      if (this.finished) this.end();
      return;
    }
    const voice = pickVoice(this.locale);
    this.utteranceCount += 1;
    voiceDiagLog(
      `browser utterance #${this.utteranceCount} (${next.length} chars) voice=${voice ? `${voice.name} (${voice.localService ? "local" : "REMOTE/network"})` : "default"}`,
    );
    const safeRate = clamp(clamp(this.rate, 0.5, 1.5) * ZAARA_VOICE_RATE, 0.5, 1.5);
    const utterance = new SpeechSynthesisUtterance(next);
    utterance.lang = VOICE_LANG[this.locale];
    utterance.rate = safeRate;
    utterance.pitch = 1.15;
    if (voice) utterance.voice = voice;
    if (!this.startFired && this.onStart) {
      // Real audio start — the call loop's echo guard counts from
      // here, not from the first streamed delta.
      utterance.onstart = () => {
        if (this.startFired) return;
        this.startFired = true;
        this.onStart?.();
      };
    }
    this.uttering = true;
    utterance.onend = () => {
      this.uttering = false;
      if (this.cancelled) return;
      this.pump();
    };
    utterance.onerror = (event) => {
      voiceDiagLog(`browser utterance error: ${event.error}`);
      // One bad chunk must not kill the rest of the reply.
      this.uttering = false;
      if (this.cancelled) return;
      this.pump();
    };
    window.speechSynthesis.speak(utterance);
  }
}
