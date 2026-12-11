"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { LanguageContext, getStrings, translate } from "@/lib/i18n";
import { detectLocale, persistLocale } from "@/lib/language";
import { loadProfile, saveProfile } from "@/lib/memory";
import type { Locale } from "@/lib/types";

/**
 * Provides the active language to the whole app.
 * Saved choice wins; otherwise the browser language; otherwise Hindi.
 *
 * LOCK (SANNI 2026-12-11, rule 2 — hard lock, overrides everything):
 * the APP UI is ALWAYS English. Every t() lookup reads the English
 * dictionary, whatever `locale` is, and NO component may pick UI text
 * by `locale` (no `locale === "hi" ? "…" : "…"` for labels, toasts,
 * hints or placeholders — those are all English literals now).
 * `locale` drives ONLY Zaara's REPLIES: her chat answers, voice/TTS
 * and content packs follow the user's language (auto-detected /
 * saved). A Tamil user sees "New chat" in English, but Zaara still
 * answers them in Tamil. The build-time guard
 * (scripts/check-ui-english.mjs) fails the build if any UI file reads
 * a non-English dictionary or a locale-conditional UI string.
 */
export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("hi");

  useEffect(() => {
    const detected = detectLocale();
    const profile = loadProfile();
    const initial = profile.locale ?? detected;
    setLocaleState(initial);
    // The UI chrome is English, so the document language is English;
    // `locale` itself still records the user's reply language.
    document.documentElement.lang = "en";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
    saveProfile({ ...loadProfile(), locale: next });
  }, []);

  // UI strings are ALWAYS English (SANNI 2026-12-11). `locale` is kept
  // only for Zaara's replies, greeting, and voice/TTS — never for UI.
  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t: (path: string) => translate("en", path),
      strings: getStrings("en"),
    }),
    [locale, setLocale],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
