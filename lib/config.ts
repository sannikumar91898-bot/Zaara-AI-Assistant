/**
 * Zaara — app-wide configuration.
 * No secrets live here. The chat provider key is read from the server
 * environment only (see .env.example). No key value is ever in code.
 */
export const APP_NAME = "Zaara";
export const APP_TAGLINE = "Your smart personal AI assistant";

/**
 * Public site URL, used for SEO metadata, canonical links, robots and
 * the sitemap. Set NEXT_PUBLIC_SITE_URL in the hosting dashboard when
 * the site goes live; locally it stays http://localhost:3000.
 * No fake domain is hardcoded here.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** V1 is free only — no paid plan, no payment, no per-minute meter. */
export const IS_FREE_ONLY = true;

export const CHAT_CONFIG = {
  /** Groq-compatible chat completions endpoint. */
  apiUrl: process.env.GROQ_API_URL ?? "https://api.groq.com/openai/v1/chat/completions",
  /** Free-tier model. `gpt-oss-120b` is deliberately not the V1 default:
   *  on the free tier it allows far fewer chats per day. */
  model: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",
  maxMessagesSent: 12,
  /** 25 seconds — matches the chat route's fetch timeout. */
  timeoutMs: 25_000,
} as const;

export const STORAGE_KEYS = {
  profile: "zaara.profile.v1",
  sessions: "zaara.sessions.v1",
  activeSessionId: "zaara.activeSession.v1",
  language: "zaara.language.v1",
} as const;

export const SUPPORTED_LOCALES = ["hi", "en"] as const;
export const DEFAULT_LOCALE = "hi" as const;
