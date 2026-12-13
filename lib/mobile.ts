/** Mobile audit helpers (2026-12-13) — keyboard inset, permission
 *  wording and screen wake lock. Honest scope: wake lock only where
 *  the browser supports it; nothing here fakes a capability. */

/** Pixels the on-screen keyboard covers at the bottom of the layout
 *  viewport. Chrome Android with interactiveWidget=resizes-content
 *  shrinks the layout itself, so this is ~0 there (no double lift);
 *  iOS Safari overlays the keyboard, so the visual viewport shrinks
 *  and this returns the covered height. Capped so a split-screen or
 *  zoom quirk can never lift the composer off-screen. */
export function keyboardInsetPx(
  innerHeight: number,
  visualHeight: number,
  visualOffsetTop: number,
): number {
  const covered = innerHeight - visualHeight - visualOffsetTop;
  if (!Number.isFinite(covered) || covered <= 0) return 0;
  return Math.min(Math.round(covered), Math.round(innerHeight * 0.6));
}

/** Clear, kind permission wording (English UI chrome). Tells the user
 *  what happened, that the call/chat continues, and how to allow it. */
export function permissionHelp(kind: "camera" | "mic", errorName?: string): string {
  const device = kind === "camera" ? "Camera" : "Microphone";
  if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
    return `No ${kind === "camera" ? "camera" : "microphone"} was found on this device. The call continues without it.`;
  }
  if (errorName === "NotReadableError" || errorName === "TrackStartError") {
    return `${device} is busy in another app. Close that app, then tap the ${kind} button again. The call continues meanwhile.`;
  }
  return `${device} permission was not given, so Zaara cannot ${kind === "camera" ? "see you" : "hear you"}. The call continues ${kind === "camera" ? "voice-only" : "without listening"}. To allow it: tap the lock/site icon in the browser address bar, open Site settings, set ${device} to Allow, then tap the ${kind} button again.`;
}

export interface WakeLockHandle {
  release: () => Promise<void>;
}

interface WakeLockNavigator {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockHandle & { addEventListener?: (t: string, fn: () => void) => void }> };
}

export function wakeLockSupported(nav: unknown): boolean {
  return Boolean(nav && typeof nav === "object" && (nav as WakeLockNavigator).wakeLock?.request);
}

/** Ask the browser to keep the screen awake during a call.
 *  Returns the handle, or null where unsupported/denied — the caller
 *  shows an honest note instead of pretending. */
export async function requestScreenWakeLock(): Promise<WakeLockHandle | null> {
  if (typeof navigator === "undefined" || !wakeLockSupported(navigator)) return null;
  try {
    return await (navigator as WakeLockNavigator).wakeLock!.request("screen");
  } catch {
    return null;
  }
}

export const WAKE_LOCK_UNSUPPORTED_NOTE =
  "This browser cannot keep the screen awake, so it may sleep during a long call. Tap the screen now and then to keep it on.";
