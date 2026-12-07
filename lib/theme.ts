/**
 * Colour mode — light, dark, or follow the device (system).
 * Applied as `data-theme` on <html>; the dark overrides live in globals.css.
 * The chat screen is dark by design in both modes, like a voice-call screen.
 */
import type { ThemeMode } from "@/lib/types";

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

let systemQuery: MediaQueryList | null = null;
let systemHandler: (() => void) | null = null;

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  if (systemQuery && systemHandler) {
    systemQuery.removeEventListener("change", systemHandler);
    systemQuery = null;
    systemHandler = null;
  }
  document.documentElement.dataset.theme = resolveTheme(mode);
  // In system mode, follow the device when it flips between light and dark.
  if (mode === "system" && typeof window !== "undefined") {
    systemQuery = window.matchMedia("(prefers-color-scheme: dark)");
    systemHandler = () => {
      document.documentElement.dataset.theme = resolveTheme("system");
    };
    systemQuery.addEventListener("change", systemHandler);
  }
}
