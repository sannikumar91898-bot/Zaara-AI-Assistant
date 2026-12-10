/**
 * Haptics — tiny, safe wrapper around @capacitor/haptics.
 *
 * Every call is a no-op on the web: the native plugin is only touched
 * when Capacitor.isNativePlatform() is true, so the web build can
 * never crash on a missing plugin. All errors are swallowed — a buzz
 * is decoration, never something a chat send depends on.
 *
 * Wiring (NOT done here — components/ChatBox.tsx belongs to another
 * agent): call `hapticSend()` in ChatBox's send() right after the
 * user message is accepted, `hapticSuccess()` when a reply lands,
 * and `hapticError()` when a send fails. Import from "@/lib/haptics".
 */
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** True only inside the native Android/iOS shell — never on the web. */
export function hapticsAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function run(fn: () => Promise<void>): Promise<void> {
  if (!hapticsAvailable()) return;
  try {
    await fn();
  } catch {
    // Haptics must never break a send, a render, or a tap.
  }
}

/** Light tap — the message-send buzz. */
export function hapticSend(): Promise<void> {
  return run(() => Haptics.impact({ style: ImpactStyle.Light }));
}

/** Medium tap — e.g. a long-press / selection. */
export function hapticMedium(): Promise<void> {
  return run(() => Haptics.impact({ style: ImpactStyle.Medium }));
}

/** Success buzz — a reply arrived. */
export function hapticSuccess(): Promise<void> {
  return run(() => Haptics.notification({ type: NotificationType.Success }));
}

/** Error buzz — a send failed. */
export function hapticError(): Promise<void> {
  return run(() => Haptics.notification({ type: NotificationType.Error }));
}

/** Selection tick — toggles / picker changes. */
export function hapticSelection(): Promise<void> {
  return run(() => Haptics.selectionChanged());
}
