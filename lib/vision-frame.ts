/**
 * Live two-way call vision — frame size rules (2026-12-11).
 *
 * One frame per voice turn, max 480px wide AND under 40KB, so the
 * vision call stays fast and cheap. The step-down table is tried in
 * order; the first render that fits wins. Nothing here stores
 * anything — these are pure size/selection helpers. The frame itself
 * lives only in a local variable in ChatBox (captureVisionFrame) and
 * is sent straight to /api/vision and dropped: never state, never a
 * message, never localStorage, never disk, never the last-photo
 * persistence.
 */

/** Max frame width in pixels. */
export const VISION_FRAME_MAX_WIDTH = 480;
/** Max frame size in bytes (base64-decoded). */
export const VISION_FRAME_MAX_BYTES = 40_000;

/** Steps tried in order: [max width, JPEG quality]. */
export const VISION_FRAME_STEPS: ReadonlyArray<readonly [number, number]> = [
  [480, 0.6],
  [480, 0.45],
  [480, 0.3],
  [320, 0.45],
  [320, 0.3],
];

const JPEG_PREFIX = "data:image/jpeg;base64,";

/** Decoded byte size of a JPEG data URL (base64 chars * 3/4). */
export function visionFrameByteSize(dataUrl: string): number {
  if (!dataUrl.startsWith(JPEG_PREFIX)) return dataUrl.length;
  return Math.floor(((dataUrl.length - JPEG_PREFIX.length) * 3) / 4);
}

/**
 * ROUND-4 (2026-12-12) — vision must NEVER starve audio.
 * SANNI still hears ruk-ruk on calls only, after three rounds.
 * Call-only network contention is the remaining suspect: on his
 * 2.98–130KB/s mobile data, one call turn shares the connection
 * between recognition upload, the chat stream, a vision frame
 * UPLOAD (≤40KB JPEG ≈ 53KB of base64 JSON — ~18s of uplink at
 * 2.98KB/s, awaited BEFORE the chat request even starts, capped
 * only by a 4s abort) and the TTS chunk downloads. Chat read-aloud
 * has none of that. So the frame plan is bandwidth-aware:
 * - TTS audio in flight, or measured download under ~12KB/s:
 *   SKIP the frame this turn (the caller reuses the last mood
 *   description instead — mood does not change every 10 seconds).
 * - Slow link (<50KB/s): one small 320px frame, awaited at most
 *   1.5s, then the reply goes without fresh vision.
 * - Fast/unknown link: normal steps, awaited at most 2.5s
 *   (was 4s — four seconds of saturated uplink before the chat
 *   request starts is itself the delay SANNI hears).
 * Pure function — unit-tested.
 */
export interface VisionFramePlan {
  skip: boolean;
  reason: string;
  steps: ReadonlyArray<readonly [number, number]>;
  awaitMs: number;
}

export function visionFramePlan(
  measuredDownloadBytesPerSecond: number | null,
  ttsBusy: boolean,
): VisionFramePlan {
  if (ttsBusy) {
    return { skip: true, reason: "tts-in-flight", steps: [], awaitMs: 0 };
  }
  if (
    measuredDownloadBytesPerSecond !== null &&
    measuredDownloadBytesPerSecond < 12_000
  ) {
    return { skip: true, reason: "bandwidth-too-low", steps: [], awaitMs: 0 };
  }
  if (
    measuredDownloadBytesPerSecond !== null &&
    measuredDownloadBytesPerSecond < 50_000
  ) {
    return {
      skip: false,
      reason: "slow-link-small-frame",
      steps: [
        [320, 0.3],
        [320, 0.45],
      ],
      awaitMs: 1500,
    };
  }
  return {
    skip: false,
    reason: measuredDownloadBytesPerSecond === null ? "bandwidth-unknown" : "fast-link",
    steps: VISION_FRAME_STEPS,
    awaitMs: 2500,
  };
}

/**
 * Pick the first render that fits the size cap. `render` draws the
 * current camera frame at the given max width + quality and returns
 * its JPEG data URL (or null). Returns null when nothing fits — the
 * reply then goes without vision, never with an oversized frame.
 * `steps` lets the round-4 bandwidth plan shrink the frame on slow
 * links (one small render instead of up to five sync JPEG encodes).
 */
export function pickVisionFrame(
  render: (maxWidth: number, quality: number) => string | null,
  steps: ReadonlyArray<readonly [number, number]> = VISION_FRAME_STEPS,
): string | null {
  for (const [width, quality] of steps) {
    const url = render(width, quality);
    if (url && visionFrameByteSize(url) < VISION_FRAME_MAX_BYTES) return url;
  }
  return null;
}

/**
 * LIVE VISION 2026-12-12 — frame plan for the Gemini Live call.
 * SANNI wants Zaara to SEE him on the Live call (face, mood, what
 * he is doing, like a human), but audio smoothness is what the
 * whole Live build exists for, so frames ride the round-4
 * bandwidth plan and lose every fight with audio:
 * - Kids mode / camera off / session not connected: never send.
 * - She is speaking (audio streaming down) or the socket already
 *   has audio queued (bufferedAmount high): skip — a 40KB frame
 *   must never queue ahead of her voice on a 3–130 KB/s link.
 * - Measured link under ~12KB/s: skip entirely (visionFramePlan).
 * - Slow link (<50KB/s): one small 320px frame every 5s.
 * - Fast/unknown link: normal ≤480px steps, one frame every 3s —
 *   a human-like glance cadence, far under the API's 1 FPS cap
 *   (~258 tokens/frame, so 3s cadence ≈ 5k tokens/min worst case,
 *   well inside the 65k/min free tier).
 * Pure function — unit-tested. The caller captures, sends and
 * drops the frame; nothing here stores anything.
 */
export interface LiveVisionPlan {
  send: boolean;
  reason: string;
  steps: ReadonlyArray<readonly [number, number]>;
  intervalMs: number;
}

export const LIVE_VISION_INTERVAL_MS = 3000;
export const LIVE_VISION_SLOW_INTERVAL_MS = 5000;
/** Socket backlog above which a frame would delay queued audio. */
export const LIVE_VISION_MAX_BUFFERED_BYTES = 64_000;

export function liveVisionFramePlan(opts: {
  cameraOn: boolean;
  kidsMode: boolean;
  connected: boolean;
  measuredDownloadBytesPerSecond: number | null;
  audioBusy: boolean;
  socketBufferedBytes: number;
  nowMs: number;
  lastSentAtMs: number;
}): LiveVisionPlan {
  const no = (reason: string): LiveVisionPlan => ({
    send: false,
    reason,
    steps: [],
    intervalMs: LIVE_VISION_INTERVAL_MS,
  });
  if (opts.kidsMode) return no("kids-mode");
  if (!opts.cameraOn) return no("camera-off");
  if (!opts.connected) return no("not-connected");
  // VISION FIX 2026-12-12: audio-busy must not starve vision
  // forever. She can speak for long stretches; if no frame has
  // gone in 10s, one small frame may queue behind her voice
  // (the socket-backlog guard below still protects audio on a
  // truly weak link). Otherwise, when he finally asks "dekh pa
  // rahi ho?", she has no picture at all and truthfully says no.
  if (
    opts.audioBusy &&
    opts.lastSentAtMs > 0 &&
    opts.nowMs - opts.lastSentAtMs < 10_000
  ) {
    return no("audio-busy");
  }
  if (opts.socketBufferedBytes > LIVE_VISION_MAX_BUFFERED_BYTES) {
    return no("socket-backlog");
  }
  const plan = visionFramePlan(opts.measuredDownloadBytesPerSecond, false);
  if (plan.skip) return no(plan.reason);
  const intervalMs =
    plan.reason === "slow-link-small-frame"
      ? LIVE_VISION_SLOW_INTERVAL_MS
      : LIVE_VISION_INTERVAL_MS;
  if (opts.lastSentAtMs > 0 && opts.nowMs - opts.lastSentAtMs < intervalMs) {
    return { send: false, reason: "cadence", steps: plan.steps, intervalMs };
  }
  return { send: true, reason: plan.reason, steps: plan.steps, intervalMs };
}

/**
 * PERF round 2 (2026-12-12): async twin of pickVisionFrame. The
 * sync canvas.toDataURL JPEG encode (up to five attempts) ran on
 * the main thread every ~3s of a camera call — exactly the kind
 * of long task behind SANNI's 525ms input delay. canvas.toBlob
 * encodes off the critical path; each step is awaited, so input
 * is processed between attempts.
 */
export async function pickVisionFrameAsync(
  render: (maxWidth: number, quality: number) => Promise<string | null>,
  steps: ReadonlyArray<readonly [number, number]> = VISION_FRAME_STEPS,
): Promise<string | null> {
  for (const [width, quality] of steps) {
    const url = await render(width, quality);
    if (url && visionFrameByteSize(url) < VISION_FRAME_MAX_BYTES) return url;
  }
  return null;
}
