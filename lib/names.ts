/**
 * First-name addressing — a GLOBAL rule, for every user in the world.
 *
 * Zaara addresses the user by their FIRST name only — "Sanni", never
 * "Sanni Kumar"; "Rajesh", never "Rajesh Singh". The full name is still
 * stored in the profile (the user typed it), but it is never spoken to
 * them: every place that addresses the user derives the first name
 * from the stored full name with `firstNameOf()` and uses only that.
 *
 * This file has no imports, so it can be used from anywhere — the
 * system prompt, the persona block, greetings, the digest, the chat UI.
 */

/** Honorifics that are not the name — skipped when they lead the name. */
const HONORIFICS = new Set([
  "mr", "mrs", "ms", "miss", "dr", "shri", "shrimati", "smt", "kumari",
  "sri", "shree", "md", "mohd", "mohammed",
  // Devanagari forms.
  "श्री", "श्रीमती", "डॉ", "डा",
]);

/**
 * The first name from a stored full name: the first word, with any
 * leading honorific skipped and surrounding punctuation stripped.
 * Works for Roman and Devanagari (and other scripts — the first word
 * IS the first name). Single names pass through unchanged.
 * Returns "" when there is no usable name.
 *
 *   firstNameOf("Sanni Kumar")   → "Sanni"
 *   firstNameOf("Rajesh Singh")  → "Rajesh"
 *   firstNameOf("Sanni")         → "Sanni"
 *   firstNameOf("सन्नी कुमार")     → "सन्नी"
 *   firstNameOf("Dr. Rajesh Singh") → "Rajesh"
 *   firstNameOf("")              → ""
 */
export function firstNameOf(fullName?: string | null): string {
  const clean = fullName?.trim();
  if (!clean) return "";
  const words = clean.split(/\s+/).filter(Boolean);
  let i = 0;
  while (i < words.length) {
    const bare = words[i].replace(/^[.,!?:;'"“”‘’()[\]{}]+|[.,!?:;'"“”‘’()[\]{}]+$/g, "");
    if (bare && !HONORIFICS.has(bare.toLowerCase())) break;
    i++;
  }
  if (i >= words.length) return "";
  return words[i].replace(/^[.,!?:;'"“”‘’()[\]{}]+|[.,!?:;'"“”‘’()[\]{}]+$/g, "");
}
