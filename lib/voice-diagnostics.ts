/**
 * Voice diagnostics — ROUND-3 STUTTER INVESTIGATION 2026-12-12.
 *
 * Two rounds of fixes (echo guard, MP3 + pre-buffer + anti-aliased
 * resampler) did not cure SANNI's call stutter, and he cannot tell
 * where it breaks ("problem pata nhi chal raha hai kaha se ho raha
 * hai"). Guessing stops here: this module records what actually
 * happens on HIS device, per reply, so one screenshot of the log
 * names the culprit.
 *
 * Privacy by construction:
 * - OFF by default (Settings toggle, English UI chrome).
 * - The log lives ONLY in memory on this device. It is never
 *   uploaded, never written to localStorage/disk, and dies with the
 *   page. Only the on/off toggle itself is persisted.
 * - No audio and no transcripts are recorded — only numbers,
 *   timings, engine names and event kinds. The single exception is
 *   the barge-in interrupt WORD (one word, e.g. "ruko"), because
 *   "which word tripped it" is the whole diagnostic question; it
 *   stays in memory like everything else here.
 * - When OFF, every log call is a no-op check — zero effect on
 *   normal users, zero timing change in the voice path.
 */

export const VOICE_DIAGNOSTICS_KEY = "zaara.voiceDiagnostics.v1";

let enabledCache: boolean | null = null;
const toggleListeners = new Set<(on: boolean) => void>();
const logListeners = new Set<() => void>();

export function voiceDiagnosticsEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  if (typeof window === "undefined") return false;
  try {
    enabledCache = window.localStorage.getItem(VOICE_DIAGNOSTICS_KEY) === "1";
  } catch {
    enabledCache = false;
  }
  return enabledCache;
}

export function setVoiceDiagnosticsEnabled(on: boolean): void {
  enabledCache = on;
  try {
    window.localStorage.setItem(VOICE_DIAGNOSTICS_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked — the toggle still works for this page load.
  }
  if (!on) clearVoiceDiagLog();
  for (const listener of toggleListeners) listener(on);
}

export function onVoiceDiagnosticsToggle(
  listener: (on: boolean) => void,
): () => void {
  toggleListeners.add(listener);
  return () => toggleListeners.delete(listener);
}

/** One log line: ms since the reply started + a short event text. */
export interface VoiceDiagLine {
  atMs: number;
  text: string;
}

const MAX_LINES = 160;
let lines: VoiceDiagLine[] = [];
let replyStartedAt = 0;
let replySeq = 0;

export function onVoiceDiagLog(listener: () => void): () => void {
  logListeners.add(listener);
  return () => logListeners.delete(listener);
}

export function voiceDiagLines(): VoiceDiagLine[] {
  return lines;
}

export function clearVoiceDiagLog(): void {
  lines = [];
  for (const listener of logListeners) listener();
}

/**
 * Start a fresh reply section in the log. The previous reply's log
 * is replaced, so the panel always shows the LAST reply — visible
 * during the call and still there after it ends, ready to screenshot
 * or copy. `source` names the path: "call-stream", "call-speak",
 * "greeting", "read-aloud"…
 */
export function voiceDiagBeginReply(source: string): void {
  if (!voiceDiagnosticsEnabled()) return;
  replySeq += 1;
  replyStartedAt = Date.now();
  lines = [{ atMs: 0, text: `reply #${replySeq} via ${source}` }];
  for (const listener of logListeners) listener();
}

/** Append one event line. No-op (one boolean check) when OFF. */
export function voiceDiagLog(text: string): void {
  if (!voiceDiagnosticsEnabled()) return;
  const atMs = replyStartedAt ? Date.now() - replyStartedAt : 0;
  lines = [...lines.slice(-(MAX_LINES - 1)), { atMs, text }];
  for (const listener of logListeners) listener();
}

/**
 * ROUND-4: did the last reply record anything that sounds like
 * ruk-ruk — a gap, a buffer wait, a failed chunk, a voice switch,
 * a barge-in trip, stream starvation, a remote browser voice?
 * The panel uses this to auto-highlight itself with a big Copy
 * button after the call, so SANNI does not have to hunt for it.
 * Pure function — unit-tested.
 */
const PROBLEM_PATTERN =
  /GAP|BUFFER WAIT|FAILED|fallback|voice switch|BARGE-IN|STARVATION|BLOCKED|unavailable|REMOTE|vision skipped|vision timeout/i;

export function voiceDiagHasProblem(lines: VoiceDiagLine[]): boolean {
  return lines.some((line) => PROBLEM_PATTERN.test(line.text));
}

/** Plain-text log for the Copy button — what SANNI pastes back. */
export function voiceDiagText(): string {
  return lines
    .map((line) => `${(line.atMs / 1000).toFixed(2)}s  ${line.text}`)
    .join("\n");
}
