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
 * Pick the first render that fits the size cap. `render` draws the
 * current camera frame at the given max width + quality and returns
 * its JPEG data URL (or null). Returns null when nothing fits — the
 * reply then goes without vision, never with an oversized frame.
 */
export function pickVisionFrame(
  render: (maxWidth: number, quality: number) => string | null,
): string | null {
  for (const [width, quality] of VISION_FRAME_STEPS) {
    const url = render(width, quality);
    if (url && visionFrameByteSize(url) < VISION_FRAME_MAX_BYTES) return url;
  }
  return null;
}
