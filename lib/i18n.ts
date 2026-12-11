"use client";

import { createContext, useContext } from "react";
import en from "@/locales/en.json";
import hi from "@/locales/hi.json";
import bn from "@/locales/bn.json";
import ta from "@/locales/ta.json";
import te from "@/locales/te.json";
import mr from "@/locales/mr.json";
import gu from "@/locales/gu.json";
import pa from "@/locales/pa.json";
import type { Locale } from "@/lib/types";

export type LocaleStrings = typeof en;

/**
 * 8 reply languages (file-based — add a language by adding one JSON file
 * + one line here + one LANGUAGE_OPTIONS entry, no code changes).
 * The UI itself is ALWAYS English (SANNI 2026-12-11): t() in the
 * LanguageProvider reads the English dictionary no matter the locale.
 * These files still drive Zaara's REPLIES (chat route, offline/busy
 * replies) and voice — so do not delete them.
 */
const dictionaries: Record<Locale, LocaleStrings> = { en, hi, bn, ta, te, mr, gu, pa };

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
  t: (path: string) => translate("en", path),
  strings: en,
});

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
