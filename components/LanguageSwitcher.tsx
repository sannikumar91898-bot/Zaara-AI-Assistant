"use client";

import { useLanguage } from "@/lib/i18n";
import { LANGUAGE_OPTIONS } from "@/lib/language";

/** Hindi / English switcher. Adding a language later = one new option + one JSON file. */
export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      className="flex items-center gap-1 rounded-full border border-zaara-200 bg-white p-1"
      role="group"
      aria-label={t("language.choose")}
    >
      {LANGUAGE_OPTIONS.map((option) => {
        const active = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(option.code)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
              active
                ? "bg-zaara-600 text-white shadow-sm"
                : "text-zaara-700 hover:bg-zaara-50"
            }`}
          >
            {compact ? option.code.toUpperCase() : option.label}
            {active ? " ✓" : ""}
          </button>
        );
      })}
    </div>
  );
}
