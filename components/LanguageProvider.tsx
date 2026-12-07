"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { LanguageContext, getStrings, translate } from "@/lib/i18n";
import { detectLocale, persistLocale } from "@/lib/language";
import { loadProfile, saveProfile } from "@/lib/memory";
import type { Locale } from "@/lib/types";

/**
 * Provides the active language to the whole app.
 * Saved choice wins; otherwise the browser language; otherwise Hindi.
 */
export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("hi");

  useEffect(() => {
    const detected = detectLocale();
    const profile = loadProfile();
    const initial = profile.locale ?? detected;
    setLocaleState(initial);
    document.documentElement.lang = initial === "hi" ? "hi" : "en";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
    saveProfile({ ...loadProfile(), locale: next });
  }, []);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t: (path: string) => translate(locale, path),
      strings: getStrings(locale),
    }),
    [locale, setLocale],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
