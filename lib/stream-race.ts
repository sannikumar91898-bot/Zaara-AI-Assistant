/**
 * First-success race — for streaming provider attempts.
 *
 * Why this exists (live failure 2026-12-10): the chat route tried
 * streaming providers SEQUENTIALLY — Groq, then OpenRouter, then
 * Gemini — each with a 25s timeout. When Groq was slow, the first
 * token waited the full 25s before OpenRouter was even tried, so a
 * simple "Namaste Zaara" showed "Zaara soch rahi hai…" for 30–60s.
 * Racing all providers for the FIRST byte makes the first token
 * arrive as fast as the fastest provider, not as slow as the slowest.
 *
 * Cost, stated plainly: a race starts one request per provider, so
 * a streamed turn can spend up to 3 free-tier requests instead of 1
 * (losers are aborted within seconds, but they still count as
 * requests on Groq/OpenRouter free tiers). At SANNI's current volume
 * (tens of turns a day) that is irrelevant; if volume ever grows,
 * switch to hedged requests (start the 2nd provider only if the 1st
 * has not answered in ~2s).
 *
 * No secrets here. Pure promise logic — no fetch, no providers.
 */

export interface RaceAttempt<T> {
  /** Start the attempt; resolves to the value or null (never rejects). */
  start: () => Promise<T | null>;
  /** Abort a losing attempt (best-effort). */
  cancel: () => void;
}

/**
 * Race attempts for the first NON-NULL result. Fast failures do not
 * end the race — they are skipped and the remaining attempts keep
 * running. Losers are cancelled as soon as a winner is picked.
 * Returns null only when every attempt failed (or the list is empty).
 */
export async function firstSuccess<T>(attempts: RaceAttempt<T>[]): Promise<T | null> {
  if (attempts.length === 0) return null;
  const settled = new Set<number>();
  const wrapped = attempts.map((a, i) =>
    a
      .start()
      .then((v) => ({ i, v }))
      .catch(() => ({ i, v: null as T | null })),
  );
  while (settled.size < wrapped.length) {
    const remaining = wrapped.filter((_, j) => !settled.has(j));
    const { i, v } = await Promise.race(remaining);
    settled.add(i);
    if (v !== null) {
      attempts.forEach((a, j) => {
        if (j !== i) {
          try {
            a.cancel();
          } catch {
            // A failed cancel must never break the winning reply.
          }
        }
      });
      return v;
    }
  }
  return null;
}
