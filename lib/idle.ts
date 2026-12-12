/**
 * Idle scheduling — PERF round 2 (2026-12-12).
 *
 * SANNI's second Interaction Timing paste showed the call caption
 * with 525.5ms INPUT delay but only 0.1ms render: the main thread
 * was busy with a long task before the tap was even processed.
 * Non-urgent work (storage writes, sentiment scans) therefore runs
 * in idle time instead of on the interaction path. The timeout
 * guarantees the work still happens promptly on a busy phone —
 * idle scheduling must never mean "maybe never".
 */

type IdleHandle = number;

interface IdleWindow {
  requestIdleCallback?: (
    cb: () => void,
    opts?: { timeout: number },
  ) => IdleHandle;
  cancelIdleCallback?: (handle: IdleHandle) => void;
}

/** Run `fn` when the main thread is idle (or after `timeoutMs`). */
export function scheduleIdle(fn: () => void, timeoutMs = 1000): () => void {
  if (typeof window === "undefined") return () => undefined;
  const w = window as unknown as IdleWindow;
  if (typeof w.requestIdleCallback === "function") {
    const handle = w.requestIdleCallback(fn, { timeout: timeoutMs });
    return () => w.cancelIdleCallback?.(handle);
  }
  const timer = setTimeout(fn, Math.min(timeoutMs, 250));
  return () => clearTimeout(timer);
}
