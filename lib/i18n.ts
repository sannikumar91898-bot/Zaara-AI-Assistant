import hi from "@/locales/hi.json";
import en from "@/locales/en.json";

export type Language = "hi" | "en";

export const dictionaries = {
  hi,
  en,
} as const;

export function getDictionary(lang: Language) {
  return dictionaries[lang] ?? dictionaries.hi;
}
