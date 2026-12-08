"use client";

import { createContext, useContext } from "react";
import en from "@/locales/en.json";
import hi from "@/locales/hi.json";
import type { Locale } from "@/lib/types";

export type LocaleStrings = typeof en;

const dictionaries: Record<Locale, LocaleStrings> = { en, hi };

export function getStrings(locale: Locale): LocaleStrings {
  return dictionaries[locale] ?? dictionaries.en;
}

/** Dot-path lookup, e.g. t("chat.send"). Returns the key itself if missing. */
export function translate(locale: Locale, path: string): string {
  const parts = path.split(".");
  let current: unknown = getStrings(locale);
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === "string" ? current : path;
}

export interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (path: string) => string;
  strings: LocaleStrings;
}

export const LanguageContext = createContext<LanguageContextValue>({
  locale: "hi",
  setLocale: () => undefined,
  // UI strings are ALWAYS English (SANNI's rule) — the locale only
  // drives Zaara's chat/voice language (persona, greeting, TTS).
  t: (path: string) => translate("en", path),
  strings: en,
});

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
