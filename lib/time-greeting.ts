/**
 * Time-of-day greeting, from the user's own device clock (local
 * hour). Evening must say shaam/evening, never subah/morning —
 * SANNI caught "Subah ki salaam" at 8 PM (2026-12-16) because
 * proactive messages hardcoded the morning line.
 */
export function salaamFor(locale: "hi" | "en", now = new Date()): string {
  const h = now.getHours();
  if (locale === "hi") {
    if (h >= 5 && h < 12) return "Subah ki salaam";
    if (h >= 12 && h < 17) return "Dopahar ki salaam";
    if (h >= 17 && h < 21) return "Shaam ki salaam";
    return "Raat ki salaam";
  }
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  if (h >= 17 && h < 21) return "Good evening";
  return "Good night";
}
