import { DEFAULT_LOCALE, STORAGE_KEYS, SUPPORTED_LOCALES } from "@/lib/config";
import type { Locale } from "@/lib/types";

/** All 8 UI languages, in picker order. Labels are the language's own name. */
export const LANGUAGE_OPTIONS: { code: Locale; label: string }[] = [
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
  { code: "bn", label: "বাংলা" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "mr", label: "मराठी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "pa", label: "ਪੰਜਾਬੀ" },
];

export function isLocale(value: string | null | undefined): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value ?? "");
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
    document.documentElement.lang = locale;
  } catch {
    // Storage unavailable — language still works for this visit.
  }
}

export function supportedLocales(): readonly string[] {
  return SUPPORTED_LOCALES;
}
