/**
 * Mood background — the app shell's subtle background tint.
 *
 * Two quiet signals, never loud enough to hurt readability:
 *  - time of day: morning = soft warm light, afternoon = neutral,
 *    evening = warm dusk, night = deep blue-purple;
 *  - Zaara's tone (Settings → Personality & Tone): warm = soft pink,
 *    playful = soft violet, calm = calm blue.
 *
 * Applied as data attributes on <html> (see the inline script in
 * app/layout.tsx, which sets them before first paint, and
 * applyMoodBackground below, which keeps them live when Settings
 * change). The actual tint lives in app/globals.css as a faint
 * radial wash behind the content — never a solid colour, never over
 * the text. The chat screen already has its own full MoodScene; this
 * tint is for the rest of the app shell (and shows through faintly
 * behind the chat too).
 *
 * Default ON. Settings can switch it off (profile.moodBackground);
 * when off, `data-mood-bg="off"` and the CSS paints nothing.
 */
import type { AssistantTone } from "@/lib/types";

export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

/** Time of day from the local hour. Morning 5–11, afternoon 11–17, evening 17–21, night 21–5. */
export function timeOfDay(date = new Date()): TimeOfDay {
  const h = date.getHours();
  if (h >= 5 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

/** Tone → tint name, matching the mood words Settings already uses. */
export function moodTint(tone: AssistantTone): "pink" | "violet" | "blue" {
  if (tone === "calm") return "blue";
  if (tone === "playful") return "violet";
  return "pink";
}

/**
 * Apply the mood-background attributes to <html>. Call after the
 * profile loads and whenever tone / moodBackground changes in
 * Settings. Safe on the server (no-op without a document).
 */
export function applyMoodBackground(opts: {
  tone: AssistantTone;
  moodBackground?: boolean;
  now?: Date;
}): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.moodBg = opts.moodBackground === false ? "off" : "on";
  root.dataset.time = timeOfDay(opts.now);
  root.dataset.mood = moodTint(opts.tone);
}
