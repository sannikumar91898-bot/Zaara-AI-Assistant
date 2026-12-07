import { DEFAULT_LOCALE, STORAGE_KEYS, SUPPORTED_LOCALES } from "@/lib/config";
import type { Locale } from "@/lib/types";

export const LANGUAGE_OPTIONS: { code: Locale; labelKey: string }[] = [
  { code: "hi", labelKey: "language.hindi" },
  { code: "en", labelKey: "language.english" },
];

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "hi" || value === "en";
}

/** Detect the best locale: saved choice first, then browser, then default. */
export function detectLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.language);
    if (isLocale(saved)) return saved;
    const browser = window.navigator.language.slice(0, 2).toLowerCase();
    if (isLocale(browser)) return browser;
  } catch {
    // Storage unavailable — fall through to the default.
  }
  return DEFAULT_LOCALE;
}

export function persistLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.language, locale);
    document.documentElement.lang = locale === "hi" ? "hi" : "en";
  } catch {
    // Storage unavailable — language still works for this visit.
  }
}

export function supportedLocales(): readonly string[] {
  return SUPPORTED_LOCALES;
}
