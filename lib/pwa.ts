/** Phase 8 — PWA install + notification doors. Honest states only:
 *  install is real (manifest + service worker), push notifications
 *  from a server are NOT set up yet and are never claimed. */
export const PWA_NAME = "Zaara";
export const PWA_SHORT_NAME = "Zaara";
export const PWA_DESCRIPTION = "Your smart personal AI assistant";
export const PWA_START_URL = "/chat";
export const PWA_THEME_COLOR = "#17131f";
export const PWA_BACKGROUND_COLOR = "#17131f";
export const PWA_ICON_SIZES = [192, 512] as const;
export const SW_URL = "/sw.js";
export const OFFLINE_URL = "/offline";

export const INSTALL_GUIDE_ANDROID =
  "Android (Chrome): tap Install Zaara below if it appears, or open the browser menu (three dots) and tap Install app / Add to Home screen.";
export const INSTALL_GUIDE_IOS =
  "iPhone (Safari): tap the Share button, then Add to Home Screen. Zaara then opens full-screen like an app.";
export const INSTALL_NOTE =
  "Installing adds Zaara to your home screen and opens her full-screen. It is the same Zaara — your chats and memories stay on this device.";
export const NOTIFICATION_NOTE =
  "Notification permission lets this device show Zaara notifications. Server push is not set up yet, so Zaara cannot message you while the app is closed — nothing is faked here.";
export const OFFLINE_NOTE =
  "You are offline. Zaara's pages are saved on this device, but her replies need the internet — reconnect and she will answer.";

export type InstallState = "installed" | "prompt-ready" | "manual" | "unsupported";
export function installStateLabel(s: InstallState): string {
  return s === "installed"
    ? "Installed on this device"
    : s === "prompt-ready"
      ? "Ready to install"
      : s === "manual"
        ? "Install from the browser menu"
        : "Install not available in this browser";
}
export type NotificationState = "granted" | "denied" | "default" | "unsupported";
export function notificationStateLabel(s: NotificationState): string {
  return s === "granted"
    ? "Allowed on this device"
    : s === "denied"
      ? "Blocked — allow it in browser site settings"
      : s === "default"
        ? "Not asked yet"
        : "Not supported in this browser";
}
export function isStandaloneDisplay(matchMedia: (q: string) => { matches: boolean }, navigatorStandalone?: boolean): boolean {
  return Boolean(navigatorStandalone) || matchMedia("(display-mode: standalone)").matches;
}
