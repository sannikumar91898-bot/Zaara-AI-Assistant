/**
 * Gemini Live call engine — browser side.
 *
 * GEMINI LIVE CALL MODE 2026-12-12 (SANNI approved). One WebSocket
 * straight from the browser to Google: mic audio streams up
 * (16kHz PCM), Zaara's voice streams down (24kHz PCM), speech to
 * speech like a real phone call — no sentence chunks to download,
 * join and stall on a weak connection, which is what made the
 * classic call sound like a broken radio on SANNI's slow data.
 *
 * Auth: our server mints a single-use ephemeral token
 * (/api/voice/live-token); the API key never reaches this file.
 * Persona: the same systemPromptFor() the chat uses, callMode on,
 * plus spoken-call rules (lib/gemini-live-core).
 *
 * Camera: LIVE VISION 2026-12-12 — when the user taps the camera
 * on, small JPEG frames ride the session (realtimeInput.video)
 * behind the bandwidth plan in lib/vision-frame.ts: audio always
 * wins, frames skip on slow links / while she speaks / socket
 * backlog. Frames are ephemeral — captured, sent, dropped, never
 * stored. No self-view anywhere; green dot on the toggle only.
 *
 * Failure contract: start() resolves only after setupComplete.
 * Any failure before that (no key, quota, socket error, mic
 * denied, unsupported browser) rejects with a LiveCallError and
 * the caller falls back to the classic call mode. A failure AFTER
 * setup tries one resumption reconnect, then reports onError so
 * the UI can fall back — never a silent dead call.
 */

import {
  base64ToBytes,
  buildLiveAudioFrame,
  buildLiveCameraStateTurn,
  buildLiveGreetingTurn,
  buildLiveToolResponse,
  buildLiveSuperBrainDoneTurn,
  buildLiveSetup,
  buildLiveSystemInstruction,
  buildLiveVideoFrame,
  buildLiveWsUrl,
  bytesToBase64,
  downsampleTo16k,
  floatToPcm16,
  parseLiveServerMessage,
  pcm16ToFloat,
  LIVE_OUTPUT_SAMPLE_RATE,
  type LiveTokenResponse,
} from "@/lib/gemini-live-core";
import { systemPromptFor } from "@/lib/persona";
import { firstNameOf } from "@/lib/names";
import { voiceDiagBeginReply, voiceDiagLog } from "@/lib/voice-diagnostics";
import { analyserRms, setVoiceAmplitude } from "@/lib/mood-glow";
import type { AssistantTone, Locale } from "@/lib/types";
import type { AudienceMode } from "@/lib/audience";

export type LiveCallErrorCode =
  | "unsupported"
  | "mic-denied"
  | "token-unavailable"
  | "connect-failed"
  | "setup-timeout"
  | "dropped";

export class LiveCallError extends Error {
  code: LiveCallErrorCode;
  constructor(code: LiveCallErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface LiveCallCallbacks {
  /** Her words as she speaks them (output transcription). */
  onCaption: (text: string) => void;
  /** The user's words as heard (input transcription, interim). */
  onInterim: (text: string) => void;
  /** True while her audio is actually playing. */
  onSpeakingChange: (speaking: boolean) => void;
  /** Session live and listening (after setup / after her turn). */
  onListening: () => void;
  /** Fatal drop after connect — caller falls back to classic call. */
  onError: (error: LiveCallError) => void;
}

export interface LiveCallOptions {
  locale: Locale;
  name?: string;
  assistantName?: string;
  tone?: AssistantTone;
  audienceMode?: AudienceMode;
  callbacks: LiveCallCallbacks;
}

const SETUP_TIMEOUT_MS = 12_000;
const JITTER_CUSHION_S = 0.12;
const INTERRUPT_DROP_MS = 60;

/** AudioWorklet processor: mic -> 16kHz Int16 chunks (~100ms). */
const WORKLET_SOURCE = `
class ZaaraLiveCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
    this.buffered = 0;
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      this.buffer.push(new Float32Array(channel));
      this.buffered += channel.length;
      const target = Math.floor(sampleRate / 10);
      if (this.buffered >= target) {
        const merged = new Float32Array(this.buffered);
        let offset = 0;
        for (const part of this.buffer) { merged.set(part, offset); offset += part.length; }
        this.buffer = [];
        this.buffered = 0;
        this.port.postMessage({ samples: merged, sampleRate }, [merged.buffer]);
      }
    }
    return true;
  }
}
registerProcessor("zaara-live-capture", ZaaraLiveCapture);
`;

export class GeminiLiveCall {
  private opts: LiveCallOptions;
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private captureCtx: AudioContext | null = null;
  private playCtx: AudioContext | null = null;
  private playGain: GainNode | null = null;
  /** Lip-sync analyser on her playback (mood-glow amplitude bus). */
  private playAnalyser: AnalyserNode | null = null;
  private amplitudeTimer: ReturnType<typeof setInterval> | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private queuedSources = new Set<AudioBufferSourceNode>();
  private nextPlayAt = 0;
  private speaking = false;
  private muted = false;
  private speakerOn = true;
  private closed = false;
  private connected = false;
  private captionBuffer = "";
  private interimBuffer = "";
  private resumptionHandle: string | null = null;
  private reconnects = 0;
  private cancelledToolIds = new Set<string>();
  private dropAudioUntil = 0;
  private startedAt = 0;
  private firstAudioLogged = false;
  private tokenInfo: LiveTokenResponse | null = null;
  private modelInUse = "";
  /** Camera state as last told by the UI — re-notified after a
   *  resumption reconnect so she never pretends either way. */
  private cameraOn = false;

  constructor(opts: LiveCallOptions) {
    this.opts = opts;
  }

  get isConnected(): boolean {
    return this.connected && !this.closed;
  }

  /** True while her audio is playing — frames skip while she speaks. */
  get isSpeaking(): boolean {
    return this.speaking;
  }

  /** Bytes queued on the socket — frames never queue ahead of audio. */
  get socketBufferedBytes(): number {
    return this.ws?.bufferedAmount ?? 0;
  }

  /**
   * Camera state as this engine knows it. VISION FIX 2026-12-12:
   * if the user tapped Camera ON while the Live session was still
   * connecting, notifyCamera(true) was never sent (liveActive was
   * still false in the UI), this stayed false, and sendVideoFrame
   * silently refused every frame for the whole call while the UI
   * badge claimed "Zaara can see you". The frame loop now syncs
   * this against the real camera stream every tick.
   */
  get cameraKnownOn(): boolean {
    return this.cameraOn;
  }

  /**
   * Send one ephemeral camera frame into the session. The caller
   * (ChatBox) owns capture + the bandwidth plan; this only puts
   * the frame on the wire and drops it. Returns false when the
   * session cannot take it right now — the caller logs the skip.
   */
  sendVideoFrame(jpegBase64: string): boolean {
    if (this.closed || !this.connected || !this.cameraOn) return false;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(buildLiveVideoFrame(jpegBase64)));
    return true;
  }

  /**
   * Camera toggled in the UI: tell the model (hidden context note,
   * no reply triggered) so she knows whether she can see the user
   * and never pretends. Camera OFF also blocks sendVideoFrame at
   * once, even if a capture was already in flight.
   */
  notifyCamera(on: boolean): void {
    this.cameraOn = on;
    voiceDiagLog(`live camera ${on ? "ON — frames may flow" : "OFF — frames stopped"}`);
    if (this.closed || !this.connected) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(buildLiveCameraStateTurn(on)));
  }

  /**
   * A Super-Brain task finished mid-call: tell the model as hidden
   * context so she mentions it at the next natural pause. Never
   * interrupts her current sentence; audio always wins.
   */
  notifySuperBrainDone(summary: string): void {
    if (this.closed || !this.connected) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(buildLiveSuperBrainDoneTurn(summary)));
  }

  async start(): Promise<void> {
    this.startedAt = Date.now();
    voiceDiagBeginReply("gemini-live");
    if (
      typeof window === "undefined" ||
      !("WebSocket" in window) ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof AudioContext === "undefined"
    ) {
      throw new LiveCallError("unsupported", "Live call is not supported in this browser.");
    }

    // Mic first, inside the call tap's user gesture, so permission
    // and audio unlock behave exactly like the classic call.
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      throw new LiveCallError("mic-denied", "Microphone permission was not granted.");
    }
    if (this.closed) throw new LiveCallError("dropped", "Call ended during setup.");

    this.tokenInfo = await this.fetchToken();
    voiceDiagLog(`live token ok model=${this.tokenInfo.model}`);
    try {
      await this.connect(this.tokenInfo.model, true);
    } catch (error) {
      // A rejected/renamed model closes the socket silently. One
      // retry on the stable fallback model (fresh single-use token)
      // before giving up to the classic call mode.
      const fallback = this.tokenInfo.fallbackModel;
      if (this.closed || !fallback || fallback === this.tokenInfo.model) {
        throw error;
      }
      voiceDiagLog(`live primary model FAILED, retrying fallback=${fallback}`);
      this.tokenInfo = await this.fetchToken();
      await this.connect(fallback, true);
    }
  }

  private async fetchToken(): Promise<LiveTokenResponse> {
    let res: Response;
    try {
      res = await fetch("/api/voice/live-token", { method: "POST" });
    } catch {
      throw new LiveCallError("token-unavailable", "Could not reach the voice server.");
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as
        | { reason?: string }
        | null;
      voiceDiagLog(`live token FAILED status=${res.status} reason=${body?.reason ?? "?"}`);
      throw new LiveCallError(
        "token-unavailable",
        `Live voice unavailable (${body?.reason ?? res.status}).`,
      );
    }
    return (await res.json()) as LiveTokenResponse;
  }

  private systemInstruction(): string {
    const base = systemPromptFor(this.opts.locale, {
      name: this.opts.name,
      assistantName: this.opts.assistantName,
      tone: this.opts.tone,
      audienceMode: this.opts.audienceMode,
      callMode: true,
    });
    return buildLiveSystemInstruction(base, firstNameOf(this.opts.name));
  }

  private connect(model: string, greet: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.tokenInfo) {
        reject(new LiveCallError("token-unavailable", "No live token."));
        return;
      }
      this.modelInUse = model;
      const ws = new WebSocket(buildLiveWsUrl(this.tokenInfo.token));
      ws.binaryType = "arraybuffer";
      this.ws = ws;
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        voiceDiagLog(`live setup TIMEOUT model=${model}`);
        try { ws.close(); } catch { /* already gone */ }
        reject(new LiveCallError("setup-timeout", "Live voice took too long to connect."));
      }, SETUP_TIMEOUT_MS);

      ws.onopen = () => {
        voiceDiagLog(`live socket open ${Date.now() - this.startedAt}ms model=${model}`);
        ws.send(
          JSON.stringify(
            buildLiveSetup({
              model,
              voiceName: this.tokenInfo?.voiceName ?? "Sulafat",
              systemInstruction: this.systemInstruction(),
              resumptionHandle: this.resumptionHandle,
            }),
          ),
        );
      };

      ws.onmessage = (event) => {
        void this.handleMessage(event.data, () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.connected = true;
          voiceDiagLog(`live setupComplete ${Date.now() - this.startedAt}ms`);
          void this.startCapture();
          if (greet) {
            ws.send(
              JSON.stringify(
                buildLiveGreetingTurn(firstNameOf(this.opts.name)),
              ),
            );
          } else if (this.cameraOn) {
            // Resumption reconnect with the camera still on: remind
            // her she can see the user; frames resume via ChatBox.
            ws.send(JSON.stringify(buildLiveCameraStateTurn(true)));
          }
          this.opts.callbacks.onListening();
          resolve();
        });
      };

      ws.onerror = () => {
        voiceDiagLog("live socket ERROR");
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new LiveCallError("connect-failed", "Live voice connection failed."));
        }
      };

      ws.onclose = (event) => {
        voiceDiagLog(`live socket closed code=${event.code} connected=${this.connected}`);
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(
            new LiveCallError(
              "connect-failed",
              `Live voice connection closed (${event.code}).`,
            ),
          );
          return;
        }
        if (this.closed) return;
        // Dropped mid-call: one resumption reconnect, then honest
        // fallback. Connection lifetime is ~10 min, so a long call
        // WILL see this — resumption is the designed path.
        if (this.connected && this.reconnects < 3) {
          this.reconnects += 1;
          this.connected = false;
          voiceDiagLog(`live reconnect #${this.reconnects} handle=${this.resumptionHandle ? "yes" : "no"}`);
          void this.fetchToken()
            .then((info) => {
              this.tokenInfo = info;
              return this.connect(this.modelInUse, false);
            })
            .catch(() => {
              if (!this.closed) {
                this.opts.callbacks.onError(
                  new LiveCallError("dropped", "Live call dropped."),
                );
              }
            });
        } else if (this.connected) {
          this.connected = false;
          this.opts.callbacks.onError(
            new LiveCallError("dropped", "Live call dropped."),
          );
        }
      };
    });
  }

  private async handleMessage(
    data: unknown,
    onSetupComplete: () => void,
  ): Promise<void> {
    let text: string | null = null;
    if (typeof data === "string") text = data;
    else if (data instanceof ArrayBuffer) text = new TextDecoder().decode(data);
    else if (data instanceof Blob) text = await data.text();
    if (!text) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return;
    }
    for (const event of parseLiveServerMessage(parsed)) {
      switch (event.kind) {
        case "setupComplete":
          onSetupComplete();
          break;
        case "audio":
          this.playAudio(event.data);
          break;
        case "interrupted":
          voiceDiagLog("live BARGE-IN interrupted");
          this.stopPlayback();
          this.dropAudioUntil = Date.now() + INTERRUPT_DROP_MS;
          this.captionBuffer = "";
          this.setSpeaking(false);
          this.opts.callbacks.onListening();
          break;
        case "inputTranscript":
          this.interimBuffer = event.finished
            ? ""
            : this.interimBuffer + event.text;
          this.opts.callbacks.onInterim(
            event.finished ? "" : this.interimBuffer.trim(),
          );
          break;
        case "outputTranscript":
          this.captionBuffer += event.text;
          this.opts.callbacks.onCaption(this.captionBuffer.trim());
          if (event.finished) this.captionBuffer = "";
          break;
        case "turnComplete":
          this.captionBuffer = "";
          if (this.queuedSources.size === 0) {
            this.setSpeaking(false);
            this.opts.callbacks.onListening();
          }
          break;
        case "toolCall":
          for (const call of event.calls) void this.runLiveTool(call);
          break;
        case "toolCallCancellation":
          for (const id of event.ids) this.cancelledToolIds.add(id);
          break;
        case "goAway":
          voiceDiagLog(`live goAway timeLeft=${event.timeLeftMs ?? "?"}ms`);
          break;
        case "resumptionHandle":
          if (event.resumable) this.resumptionHandle = event.handle;
          break;
        default:
          break;
      }
    }
  }

  /**
   * LIVE WEATHER/SEARCH FIX 2026-12-13: execute one model tool
   * call on our server (/api/live-tools — weather/search, keys
   * server-side) and return the result as toolResponse so she
   * answers from real data on the call itself. Cancelled calls
   * (barge-in) drop their result; failures return an honest
   * summary, never silence that hangs the turn.
   */
  private async runLiveTool(call: {
    id: string;
    name: string;
    args: Record<string, unknown>;
  }): Promise<void> {
    let result: Record<string, unknown>;
    try {
      const res = await fetch("/api/live-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: call.name, args: call.args }),
      });
      const json = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      result = json ?? {
        ok: false,
        summary:
          "Live jaankari abhi nahi mili — imaandaari se kaho aur chat me wahi sawal likhne ko kaho, andaza mat lagao.",
      };
    } catch {
      result = {
        ok: false,
        summary:
          "Live jaankari abhi nahi mili — imaandaari se kaho aur chat me wahi sawal likhne ko kaho, andaza mat lagao.",
      };
    }
    if (this.cancelledToolIds.has(call.id)) {
      this.cancelledToolIds.delete(call.id);
      return;
    }
    if (this.closed || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    voiceDiagLog(`live tool ${call.name} ok=${String(result.ok)}`);
    this.ws.send(JSON.stringify(buildLiveToolResponse(call, result)));
  }

  private async startCapture(): Promise<void> {
    if (!this.micStream || this.captureCtx) return;
    const ctx = new AudioContext();
    this.captureCtx = ctx;
    await ctx.resume().catch(() => undefined);
    const source = ctx.createMediaStreamSource(this.micStream);

    const sendSamples = (samples: Float32Array, rate: number) => {
      if (this.closed || this.muted) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.connected) return;
      const pcm = floatToPcm16(downsampleTo16k(samples, rate));
      this.ws.send(JSON.stringify(buildLiveAudioFrame(bytesToBase64(pcm))));
    };

    try {
      const blobUrl = URL.createObjectURL(
        new Blob([WORKLET_SOURCE], { type: "application/javascript" }),
      );
      await ctx.audioWorklet.addModule(blobUrl);
      URL.revokeObjectURL(blobUrl);
      const node = new AudioWorkletNode(ctx, "zaara-live-capture");
      node.port.onmessage = (event: MessageEvent) => {
        const { samples, sampleRate } = event.data as {
          samples: Float32Array;
          sampleRate: number;
        };
        sendSamples(samples, sampleRate);
      };
      source.connect(node);
      // Worklet needs a path to destination to keep processing in
      // some browsers; route through a silent gain.
      const silent = ctx.createGain();
      silent.gain.value = 0;
      node.connect(silent).connect(ctx.destination);
      this.workletNode = node;
      voiceDiagLog(`live capture worklet rate=${ctx.sampleRate}`);
    } catch {
      // Older browser without AudioWorklet: ScriptProcessor still
      // streams fine for speech.
      const node = ctx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (event) => {
        sendSamples(event.inputBuffer.getChannelData(0), ctx.sampleRate);
      };
      source.connect(node);
      const silent = ctx.createGain();
      silent.gain.value = 0;
      node.connect(silent).connect(ctx.destination);
      this.scriptNode = node;
      voiceDiagLog(`live capture scriptprocessor rate=${ctx.sampleRate}`);
    }
  }

  private ensurePlayback(): AudioContext {
    if (!this.playCtx) {
      this.playCtx = new AudioContext();
      this.playGain = this.playCtx.createGain();
      this.playGain.gain.value = this.speakerOn ? 1 : 0;
      // Analyser tap for real lip-sync amplitude — pass-through,
      // the audio path itself is unchanged.
      this.playAnalyser = this.playCtx.createAnalyser();
      this.playAnalyser.fftSize = 512;
      this.playGain.connect(this.playAnalyser);
      this.playAnalyser.connect(this.playCtx.destination);
      this.nextPlayAt = 0;
    }
    void this.playCtx.resume().catch(() => undefined);
    return this.playCtx;
  }

  private playAudio(base64: string): void {
    if (this.closed || Date.now() < this.dropAudioUntil) return;
    if (!this.firstAudioLogged) {
      this.firstAudioLogged = true;
      voiceDiagLog(`live first audio ${Date.now() - this.startedAt}ms`);
    }
    const ctx = this.ensurePlayback();
    const samples = pcm16ToFloat(base64ToBytes(base64));
    if (samples.length === 0) return;
    const buffer = ctx.createBuffer(1, samples.length, LIVE_OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.playGain as GainNode);
    const now = ctx.currentTime;
    // Small jitter cushion: if the queue drained (slow link), start
    // slightly ahead so the next streamed chunk lands gaplessly.
    const startAt = Math.max(this.nextPlayAt, now + (this.queuedSources.size === 0 ? JITTER_CUSHION_S : 0.01));
    source.start(startAt);
    this.nextPlayAt = startAt + buffer.duration;
    this.queuedSources.add(source);
    this.setSpeaking(true);
    source.onended = () => {
      this.queuedSources.delete(source);
      if (this.queuedSources.size === 0 && !this.closed) {
        this.setSpeaking(false);
        this.opts.callbacks.onListening();
      }
    };
  }

  /** Barge-in: hard-stop every queued source (stop + disconnect). */
  private stopPlayback(): void {
    for (const source of this.queuedSources) {
      try { source.stop(); } catch { /* not started yet */ }
      try { source.disconnect(); } catch { /* already gone */ }
    }
    this.queuedSources.clear();
    this.nextPlayAt = 0;
  }

  private setSpeaking(speaking: boolean): void {
    if (this.speaking === speaking) return;
    this.speaking = speaking;
    this.opts.callbacks.onSpeakingChange(speaking);
    // Lip-sync amplitude: sample her real playback RMS ~20x/s while
    // she speaks; the mood-glow bus turns it into --mouth-open with
    // zero React re-renders. Stops the moment she stops.
    if (speaking && this.playAnalyser && !this.amplitudeTimer) {
      const analyser = this.playAnalyser;
      this.amplitudeTimer = setInterval(() => {
        setVoiceAmplitude(analyserRms(analyser));
      }, 50);
    } else if (!speaking && this.amplitudeTimer) {
      clearInterval(this.amplitudeTimer);
      this.amplitudeTimer = null;
      setVoiceAmplitude(0);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    voiceDiagLog(`live mic ${muted ? "muted" : "unmuted"}`);
  }

  setSpeakerOn(on: boolean): void {
    this.speakerOn = on;
    if (this.playGain && this.playCtx) {
      this.playGain.gain.setValueAtTime(on ? 1 : 0, this.playCtx.currentTime);
    }
    if (!on) this.stopPlayback();
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.connected = false;
    this.cameraOn = false;
    voiceDiagLog("live call closed by user");
    this.stopPlayback();
    if (this.amplitudeTimer) {
      clearInterval(this.amplitudeTimer);
      this.amplitudeTimer = null;
    }
    try { this.ws?.close(); } catch { /* already gone */ }
    this.ws = null;
    this.workletNode?.disconnect();
    this.scriptNode?.disconnect();
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    void this.captureCtx?.close().catch(() => undefined);
    void this.playCtx?.close().catch(() => undefined);
    this.captureCtx = null;
    this.playCtx = null;
  }
}

/**
 * Start a Live call, trying the primary model then the stable
 * fallback model once (a rejected model name closes the socket
 * silently — the fallback is what saves the call). Rejects with
 * LiveCallError when Live cannot run at all; the caller then runs
 * the classic call mode.
 */
export async function startGeminiLiveCall(
  opts: LiveCallOptions,
): Promise<GeminiLiveCall> {
  const call = new GeminiLiveCall(opts);
  try {
    await call.start();
    return call;
  } catch (error) {
    call.close();
    throw error;
  }
}
