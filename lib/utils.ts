/** Tiny helpers shared across Zaara. No dependencies. */

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** First ~40 characters of a message, used as a chat title. */
export function titleFromText(text: string, maxLength = 40): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean || "Chat";
  return `${clean.slice(0, maxLength).trimEnd()}…`;
}

/** Detect whether a message is mostly Devanagari (Hindi) text. */
export function looksLikeHindi(text: string): boolean {
  const devanagari = (text.match(/[\u0900-\u097F]/g) ?? []).length;
  const letters = (text.match(/[A-Za-z\u0900-\u097F]/g) ?? []).length;
  return letters > 0 && devanagari / letters > 0.4;
}

export function formatTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
