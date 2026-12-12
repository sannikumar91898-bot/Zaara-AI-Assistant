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
