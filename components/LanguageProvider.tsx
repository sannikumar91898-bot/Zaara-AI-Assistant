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
    document.documentElement.lang = initial;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
    saveProfile({ ...loadProfile(), locale: next });
  }, []);

  // The UI follows the chosen language (t() resolves from the active
  // locale's JSON file). Settings itself is the ONE exception — it
  // reads English directly via translate("en", …), per SANNI's rule.
  // The locale also drives Zaara's own language: her replies (persona),
  // greeting, and voice/TTS.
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
