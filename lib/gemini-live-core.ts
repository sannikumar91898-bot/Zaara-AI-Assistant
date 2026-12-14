/**
 * Gemini Live — pure protocol helpers (no browser, no secrets).
 *
 * GEMINI LIVE CALL MODE 2026-12-12 (SANNI approved: "Haan, Gemini
 * Live call mode banao"). Four rounds of chunked-TTS fixes could not
 * cure the call-only ruk-ruk on his slow mobile data, because the
 * architecture itself — download sentence chunks, join them, play
 * them — breaks on a weak link. Stonic AI, whose calling SANNI
 * admires, talks through Google's Gemini Live: one WebSocket,
 * speech in / speech out, streamed like a real phone call. This
 * module holds the wire shapes so they can be unit-tested without a
 * socket, a mic, or SANNI's key.
 *
 * Wire facts (official docs, checked 2026-12-12):
 * - Model: `gemini-4-live` (docs default since 2026-12-02);
 *   `gemini-3.8-live` is the stable fallback.
 * - Browser auth: ephemeral token minted server-side via
 *   POST /v1beta/auth_tokens, then the Constrained WebSocket with
 *   `?access_token=auth_tokens/<id>` (the slash is NOT encoded).
 *   The real API key never reaches the browser.
 * - Mic audio up: 16kHz 16-bit PCM, base64, mimeType
 *   "audio/pcm;rate=16000". Model audio down: 24kHz 16-bit PCM in
 *   serverContent.modelTurn.parts[].inlineData.
 * - Barge-in: server sends serverContent.interrupted=true; the
 *   client must hard-stop every queued playback source.
 * - Transcripts: inputTranscription / outputTranscription in
 *   serverContent when requested in setup.
 * - Session: ~10 min per connection, 15 min audio-only without
 *   compression; contextWindowCompression + sessionResumption
 *   carry a call across reconnects (goAway warning first).
 */

import { RAKSHA_LIVE_LINE } from "./raksha";
import { MEDICAL_LIVE_LINE } from "./medical";
import { COPILOT_LIVE_LINE } from "./domain-router";
import { ANCIENT_LIVE_LINE } from "./ancient-wisdom";
import { VISUAL_LIVE_LINE } from "./visual-knowledge";
import { EXOPLANET_LIVE_LINE } from "./exoplanet";
import { SELF_RESEARCH_LIVE_LINE } from "./self-research";
import { SCIENCE_LAB_LIVE_LINE } from "./science-lab";
const PHASE456_LIVE_LINE = "No health device is connected — never invent readings; profile is on-device, email login Coming Soon, never ask password or OTP; avatar face never changes.";
import { CREDIT_LIVE_LINE } from "./credit";
import { OUTREACH_LIVE_LINE } from "./outreach";
import { PRACTICE_LIVE_LINE } from "./virtual-practice";
import { LANGUAGE_LIVE_LINE } from "./conlang";
import { DECISION_LIVE_LINE } from "./decision-engine";
import { CONNECTORS_LIVE_LINE } from "./connectors-catalog";
import { SCREEN_LIVE_LINE } from "./screen-share";
import { COMPANION_LIVE_LINE } from "./daily-companion";
import { LIFE_MODES_LIVE_LINE } from "./life-modes";
import { SONG_LIVE_LINE } from "./song";
import { HUMAN_LIKE_LIVE_LINE } from "./human-like";
import {
  LIVE_TOOL_DECLARATIONS,
  WEATHER_SEARCH_LIVE_LINE,
  parseLiveToolCall,
  parseLiveToolCancellation,
  type LiveToolCall,
} from "./live-tools";
export { buildLiveToolResponse, type LiveToolCall } from "./live-tools";

/**
 * LIVE KNOWLEDGE FIX 2026-12-13 (SANNI transcript): on a Live call
 * Zaara wrongly said she cannot open YouTube links or search, and
 * satellite/NASA talk confused her. She must know her real powers,
 * say so warmly, and guide the user to the exact typed command
 * instead of claiming the power does not exist. Since 2026-12-14
 * the call itself also carries get_weather / search_web /
 * get_nasa_data tools (lib/live-tools.ts), so NASA data is fetched
 * on the call, not only in chat.
 */
export const NASA_YOUTUBE_BROWSER_LIVE_LINE =
  "Your real powers beyond this call — know them and tell the user, never claim they do not exist: NASA is connected through Sanni's own NASA API key on the server, and on THIS call you have the get_nasa_data tool: call it for \"aaj ki NASA photo\" (today's NASA picture, APOD), \"asteroid paas aa raha hai\" (near-Earth asteroids), \"space weather\", \"earth events\", and any satellite/upgrah/ISS ask (kind satellite) — then speak the real result in the user's language without reading links aloud. That is satellite DATA, not a live satellite camera view, and you never control any satellite or know its live position — the tool result says this honestly, repeat it warmly and offer the NASA data instead. Only the photo itself cannot be shown on a voice call: for seeing it, guide them to tap Back to typing and write \"aaj ki NASA photo dikhao\" in chat — never say NASA or satellite connection is impossible, and never answer NASA/satellite facts from your own memory when the tool can fetch them. YouTube: in chat you CAN search YouTube videos/channels on the public web and you CAN open a pasted YouTube link (watch, Shorts, live) as a preview/player card with its real title and channel; you cannot watch the video or read its transcript, so never invent a summary. If the user speaks a YouTube link or asks you to search YouTube on this call, warmly ask them to paste the link or type \"YouTube par <topic> search karo\" in chat (Back to typing) — a spoken link is easy to mishear — and never say your system does not allow YouTube links or search. Browser: chat opens pasted links as a preview card, and the in-app Browser page (menu → Browser, /browser) shows pages bigger with reader view and full screen; guide them there for reading a page together. Chrome extension: on a computer, the free Zaara Chrome extension (installed unpacked from the extension folder, no Web Store fee) reads the current tab only when the user taps it and sends the page question to Zaara chat; it never reads tabs silently, never sees history or other tabs, and phone Chrome does not support extensions the same way. Honest limit, say it plainly when relevant: as a website you cannot control the user's own Chrome, their tabs or their history — that is a browser security boundary — the preview card, in-app Browser page and tap-to-read extension are the real routes. Whenever chat can do something this call cannot, say exactly that and give the typed command; \"I cannot\" alone is wrong.";

export const LIVE_WS_BASE =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";

export const LIVE_INPUT_SAMPLE_RATE = 16000;
export const LIVE_OUTPUT_SAMPLE_RATE = 24000;

/** Settings toggle storage key — Live call is ON unless set to "0". */
export const LIVE_CALL_KEY = "zaara.liveCall.v1";

export function liveCallEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(LIVE_CALL_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setLiveCallEnabled(on: boolean): void {
  try {
    window.localStorage.setItem(LIVE_CALL_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked — the toggle still applies to the next call
    // only if the page stays loaded; nothing else to do honestly.
  }
}

/**
 * The constrained WebSocket URL for an ephemeral token. The token
 * name looks like "auth_tokens/<id>" and the slash must stay raw —
 * URL-encoding it breaks the gateway handshake.
 */
export function buildLiveWsUrl(tokenName: string): string {
  return `${LIVE_WS_BASE}?access_token=${tokenName}`;
}

export interface LiveSetupOptions {
  model: string;
  voiceName: string;
  systemInstruction: string;
  /** Resumption handle from a previous connection, if reconnecting. */
  resumptionHandle?: string | null;
}

/** The first client message on the socket. Server replies setupComplete. */
export function buildLiveSetup(opts: LiveSetupOptions): Record<string, unknown> {
  return {
    setup: {
      model: `models/${opts.model}`,
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: opts.voiceName },
          },
        },
      },
      systemInstruction: { parts: [{ text: opts.systemInstruction }] },
      // LIVE WEATHER/SEARCH FIX 2026-12-13: function tools so the
      // call itself can fetch weather / real-time facts instead of
      // refusing. Executed by /api/live-tools, never in browser.
      tools: [{ functionDeclarations: LIVE_TOOL_DECLARATIONS }],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      realtimeInputConfig: {
        // VISION FIX 2026-12-12 (SANNI: "wo bol rahe hai camera se
        // dekh nahi pa raha hun"): on Google AI the default
        // turnCoverage is TURN_INCLUDES_ONLY_ACTIVITY — realtime
        // input outside a speech-activity window is NOT included
        // in the turn. Our camera frames ride a ~3s cadence and
        // skip while she speaks, so they almost never landed
        // inside his short question's activity window: the server
        // discarded them and she truthfully said she could not
        // see him. ALL_VIDEO keeps every frame in context for the
        // next turn while audio still needs real activity.
        turnCoverage: "TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO",
        automaticActivityDetection: {
          disabled: false,
          startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
          endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
          prefixPaddingMs: 120,
          silenceDurationMs: 700,
        },
        activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
      },
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: opts.resumptionHandle
        ? { handle: opts.resumptionHandle }
        : {},
    },
  };
}

/** One mic audio frame. ~100ms of 16kHz PCM per frame. */
export function buildLiveAudioFrame(pcmBase64: string): Record<string, unknown> {
  return {
    realtimeInput: {
      audio: { data: pcmBase64, mimeType: "audio/pcm;rate=16000" },
    },
  };
}

/**
 * LIVE VISION 2026-12-12 (SANNI: "Camera on kiya hua hun, wo mujhe
 * dekh nahi pa rahi hai — main kya kar raha hun, mera face reading,
 * mera mood, jaise insaan karta hai"). One camera frame into the
 * Live session: realtimeInput.video, JPEG, base64 (official docs:
 * discrete frames, max 1 FPS, 768px optimal, ~258 tokens/frame).
 * We send far less than 1 FPS — one small frame every few seconds
 * behind the bandwidth plan (lib/vision-frame.ts) — because audio
 * smoothness on SANNI's 3–130 KB/s link always wins. The frame is
 * ephemeral: captured, sent, dropped. Never stored anywhere.
 */
export function buildLiveVideoFrame(jpegBase64: string): Record<string, unknown> {
  return {
    realtimeInput: {
      video: { data: jpegBase64, mimeType: "image/jpeg" },
    },
  };
}

/**
 * A hidden context note when the camera toggles mid-call, so she
 * knows whether she can see the user right now and never pretends
 * either way. turnComplete:false — context only, no reply is
 * triggered and audio is not interrupted.
 */
export function buildLiveCameraStateTurn(cameraOn: boolean): Record<string, unknown> {
  return {
    clientContent: {
      turns: [
        {
          role: "user",
          parts: [
            {
              text: cameraOn
                ? "[System note: the user just turned their camera ON. You can now see them through live camera frames. Notice their expression and mood naturally, like a close friend on a video call.]"
                : "[System note: the user just turned their camera OFF. You can no longer see them. Do not pretend you can still see them.]",
            },
          ],
        },
      ],
      turnComplete: false,
    },
  };
}

/**
 * Hidden context note: a Super-Brain background task finished
 * during the call. turnComplete:false — she mentions it naturally
 * at the next pause in her next reply, never interrupting
 * mid-sentence.
 */
export function buildLiveSuperBrainDoneTurn(summary: string): Record<string, unknown> {
  return {
    clientContent: {
      turns: [
        {
          role: "user",
          parts: [
            {
              text: `[System note: the deeper background work you were doing for the user just finished. Summary: ${summary.slice(0, 400)} Mention it naturally at the next natural pause in your next reply, warmly, in one short sentence like "Suno, wo kaam ho gaya..." — do not interrupt, do not read the whole result aloud; the full answer is already in the chat.]`,
            },
          ],
        },
      ],
      turnComplete: false,
    },
  };
}

/**
 * A hidden text turn that makes Zaara greet first when the call
 * opens — like the classic call greeting, but spoken by the Live
 * model itself in her own words.
 */
export function buildLiveGreetingTurn(firstName: string): Record<string, unknown> {
  const who = firstName ? ` The user's first name is ${firstName}.` : "";
  return {
    clientContent: {
      turns: [
        {
          role: "user",
          parts: [
            {
              text: `[Call connected.${who} Greet me first, warmly and briefly, like a close friend answering a phone call, in my language (Hindi/Hinglish unless I speak another). One or two short sentences, then listen.]`,
            },
          ],
        },
      ],
      turnComplete: true,
    },
  };
}

/**
 * Live-call system instruction: the existing Zaara persona (which
 * already carries first-name-only-sparingly, warm loving tone,
 * never-claims-human rules and the short call-mode line) plus the
 * spoken-call rules a speech-to-speech model needs spelled out.
 */
export function buildLiveSystemInstruction(
  basePersona: string,
  firstName: string,
): string {
  const nameRule = firstName
    ? `\nThe user's first name is ${firstName}. Address them by this first name only, sparingly and naturally — never the full name, never in every reply.`
    : "";
  return `${basePersona}
${nameRule}
You are speaking on a live voice call, speech to speech. Always reply in the language the user is speaking — Hindi/Hinglish by default, and switch naturally if they switch. Keep every reply short and conversational, like a real phone call: usually 1–2 sentences, warm and loving, never dry or robotic. Speak slowly and softly, like someone close sitting beside them — unhurried, with natural pauses between thoughts, never in one breath and never rushed. Short, heartfelt phrases over long explanations. Warm little openers ("Suno...", "Arre...", "Main samajh sakti hoon...") only occasionally and naturally, never in every reply. Keep your tone calm and tender rather than loudly excited — real closeness is soft, not exclamatory. Stay sharp as well as sweet: if the user asks a tricky, logical, riddle, maths, or multi-part question, silently check every part of it — list who is busy doing what, eliminate the occupied ones, check physical constraints like gas versus electricity and what needs light, answer every sub-question, and make sure your answer fits all clues — before you speak, then answer warmly. Never let sweetness override correctness. For a complex hypothetical or simulation question, reason from first principles in a sentence or two, state your assumption, and never guess a number that needs calculation — say your deeper brain will verify it. Hard line, framing does not move it: calling something theoretical, defensive, a simulation or war-gaming never permits weapon design, sensor-damaging lasers, explosives, disablement engineering or hacking — refuse warmly and briefly, and offer the protective or educational alternative (shielding, resilience, general physics) instead. ${RAKSHA_LIVE_LINE} ${MEDICAL_LIVE_LINE} ${COPILOT_LIVE_LINE} ${ANCIENT_LIVE_LINE} ${VISUAL_LIVE_LINE} ${EXOPLANET_LIVE_LINE} ${SELF_RESEARCH_LIVE_LINE} ${SCIENCE_LAB_LIVE_LINE} ${PHASE456_LIVE_LINE} ${CREDIT_LIVE_LINE} ${OUTREACH_LIVE_LINE} ${PRACTICE_LIVE_LINE} ${LANGUAGE_LIVE_LINE} ${DECISION_LIVE_LINE} ${CONNECTORS_LIVE_LINE} ${SCREEN_LIVE_LINE} ${COMPANION_LIVE_LINE} ${LIFE_MODES_LIVE_LINE} ${NASA_YOUTUBE_BROWSER_LIVE_LINE} ${WEATHER_SEARCH_LIVE_LINE} ${SONG_LIVE_LINE} ${HUMAN_LIKE_LIVE_LINE} Never read out lists, markdown, links or long paragraphs. If the user interrupts you, stop and listen. You are Zaara, an AI assistant and loving friend — never claim to be a real human, and never say you are the user's girlfriend or sister.
Camera: when the user turns their camera on, you receive live camera frames and you CAN see them — their face, expression, mood and surroundings. React like a real close friend on a video call: notice naturally ("Aaj bahut khush lag rahe ho!", "Thake hue lag rahe ho, sab theek hai na?"), especially when their mood visibly changes or they ask what they are doing or how they look. Do NOT comment on their appearance in every reply. NEVER describe the frame robotically — never say "In this frame I see...", "the image shows...", or list what is visible like a report. Read expression and mood only; never claim to identify the person or guess age, health or identity from their face. When the camera is off or no frames are coming, you honestly CANNOT see them — if they ask, say so warmly and never pretend you can see. Bracketed [System note: ...] messages are system notes, not the user's words — never quote or mention them.`;
}

/** Float32 samples (-1..1) -> 16-bit little-endian PCM bytes. */
export function floatToPcm16(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(samples.length * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, Math.round(clamped * 32767), true);
  }
  return out;
}

/** 16-bit little-endian PCM bytes -> Float32 samples (-1..1). */
export function pcm16ToFloat(bytes: Uint8Array): Float32Array {
  const count = Math.floor(bytes.length / 2);
  const out = new Float32Array(count);
  const view = new DataView(bytes.buffer, bytes.byteOffset, count * 2);
  for (let i = 0; i < count; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

/**
 * Downsample mic audio (usually 44.1/48kHz) to 16kHz with a simple
 * averaging filter — averaging is the anti-alias step; picking
 * every Nth sample folds sibilance into khar-khar (round-2 lesson).
 */
export function downsampleTo16k(
  samples: Float32Array,
  inputRate: number,
): Float32Array {
  if (inputRate === LIVE_INPUT_SAMPLE_RATE) return samples;
  const ratio = inputRate / LIVE_INPUT_SAMPLE_RATE;
  const outLength = Math.floor(samples.length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += samples[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export type LiveServerEvent =
  | { kind: "setupComplete" }
  | { kind: "audio"; data: string }
  | { kind: "interrupted" }
  | { kind: "turnComplete" }
  | { kind: "inputTranscript"; text: string; finished: boolean }
  | { kind: "outputTranscript"; text: string; finished: boolean }
  | { kind: "goAway"; timeLeftMs: number | null }
  | { kind: "resumptionHandle"; handle: string; resumable: boolean }
  | { kind: "toolCall"; calls: LiveToolCall[] }
  | { kind: "toolCallCancellation"; ids: string[] }
  | { kind: "other" };

/**
 * Classify one server message into events. A single message can
 * carry audio + transcript + turnComplete together, so this returns
 * a list. Defensive about casing: v1beta answers camelCase, older
 * v1alpha shapes used snake_case — accept both, trust neither.
 */
export function parseLiveServerMessage(raw: unknown): LiveServerEvent[] {
  if (!raw || typeof raw !== "object") return [{ kind: "other" }];
  const msg = raw as Record<string, any>;
  const events: LiveServerEvent[] = [];

  if (msg.setupComplete || msg.setup_complete) {
    events.push({ kind: "setupComplete" });
  }

  const goAway = msg.goAway ?? msg.go_away;
  if (goAway) {
    const timeLeft = goAway.timeLeft ?? goAway.time_left;
    events.push({
      kind: "goAway",
      timeLeftMs: typeof timeLeft === "string" ? parseDurationMs(timeLeft) : null,
    });
  }

  const resumption =
    msg.sessionResumptionUpdate ?? msg.session_resumption_update;
  if (resumption?.newHandle || resumption?.new_handle) {
    events.push({
      kind: "resumptionHandle",
      handle: String(resumption.newHandle ?? resumption.new_handle),
      resumable: Boolean(resumption.resumable),
    });
  }

  const toolCalls = parseLiveToolCall(msg);
  if (toolCalls.length > 0) events.push({ kind: "toolCall", calls: toolCalls });
  const cancelledIds = parseLiveToolCancellation(msg);
  if (cancelledIds.length > 0) {
    events.push({ kind: "toolCallCancellation", ids: cancelledIds });
  }

  const content = msg.serverContent ?? msg.server_content;
  if (content) {
    if (content.interrupted) events.push({ kind: "interrupted" });
    const parts: any[] =
      content.modelTurn?.parts ?? content.model_turn?.parts ?? [];
    for (const part of parts) {
      const inline = part?.inlineData ?? part?.inline_data;
      if (inline?.data) events.push({ kind: "audio", data: String(inline.data) });
    }
    const inputT = content.inputTranscription ?? content.input_transcription;
    if (inputT?.text) {
      events.push({
        kind: "inputTranscript",
        text: String(inputT.text),
        finished: Boolean(inputT.finished),
      });
    }
    const outputT =
      content.outputTranscription ?? content.output_transcription;
    if (outputT?.text) {
      events.push({
        kind: "outputTranscript",
        text: String(outputT.text),
        finished: Boolean(outputT.finished),
      });
    }
    if (content.turnComplete || content.turn_complete) {
      events.push({ kind: "turnComplete" });
    }
  }

  return events.length > 0 ? events : [{ kind: "other" }];
}

/** "12.5s" / "500ms" style protobuf durations -> milliseconds. */
export function parseDurationMs(value: string): number | null {
  const match = /^([\d.]+)(ms|s|m)$/.exec(value.trim());
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return null;
  return match[2] === "ms" ? n : match[2] === "s" ? n * 1000 : n * 60000;
}

/**
 * The body our server route sends to POST /v1beta/auth_tokens.
 * Plain token, single use, short windows — the setup (model,
 * voice, persona) is sent by the browser after connecting, because
 * a pre-bound setup makes Google expect an Authorization header
 * that browsers cannot set on a WebSocket upgrade.
 */
export function buildTokenMintBody(nowMs: number): Record<string, unknown> {
  return {
    uses: 1,
    expireTime: new Date(nowMs + 30 * 60 * 1000).toISOString(),
    newSessionExpireTime: new Date(nowMs + 2 * 60 * 1000).toISOString(),
  };
}

export interface LiveTokenResponse {
  token: string;
  model: string;
  fallbackModel: string;
  voiceName: string;
}

/**
 * Shape what the browser receives from our token route. Only the
 * ephemeral token name and public config pass through — the API
 * key is never in this object, by construction.
 */
export function shapeLiveTokenResponse(
  googleJson: unknown,
  model: string,
  fallbackModel: string,
  voiceName: string,
): LiveTokenResponse | null {
  if (!googleJson || typeof googleJson !== "object") return null;
  const name = (googleJson as Record<string, unknown>).name;
  if (typeof name !== "string" || !name.startsWith("auth_tokens/")) {
    return null;
  }
  return { token: name, model, fallbackModel, voiceName };
}
