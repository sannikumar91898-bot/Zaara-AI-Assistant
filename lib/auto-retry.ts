/**
 * Auto-retry (2026-12-15, SANNI phone evidence: error twice before
 * success). One silent retry after ~2s when NO word of the reply
 * arrived and the turn has no consequential action. Partial reply
 * or a confirmed action (Gmail send, image/video generation) is
 * NEVER retried — one kaam do baar nahi. Error shows only after
 * the second failure. Pure + import-free for tests.
 */
export const AUTO_RETRY_DELAY_MS = 2000;
export const AUTO_RETRY_MAX = 1;

export function shouldAutoRetry(opts: {
  /** Reply words/chunks already shown to the user. */
  tokensReceived: number;
  /** Result was a failure (offline / network error reply). */
  failed: boolean;
  /** Confirmed consequential action rides this turn. */
  consequential: boolean;
  /** Retries already done. */
  attempts: number;
  /** User pressed Stop. */
  aborted?: boolean;
}): boolean {
  if (opts.aborted) return false;
  if (!opts.failed) return false;
  if (opts.tokensReceived > 0) return false;
  if (opts.consequential) return false;
  if (opts.attempts >= AUTO_RETRY_MAX) return false;
  return true;
}
