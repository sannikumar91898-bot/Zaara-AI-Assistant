import type { Language } from "./types";

export const APP_NAME = "Zaara";
export const APP_TAGLINE = "Your smart personal AI assistant";
export const APP_VERSION = "1.0.0";

/** Default bhasha — pehli baar kholne par Hindi */
export const DEFAULT_LANGUAGE: Language = "hi";

/** Groq / LLM ki setting */
export const CHAT_CONFIG = {
  apiUrl:
    process.env.GROQ_API_URL ??
    "https://api.groq.com/openai/v1/chat/completions",
  model: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",
  /** Server ko sirf aakhri kitne messages bhejne hain */
  maxMessagesSent: 12,
  /** 25 second me jawab nahi aaya to timeout */
  timeoutMs: 25_000,
} as const;

/** LocalStorage me kaunsi keys use karni hain */
export const STORAGE_KEYS = {
  user: "zaara:user",
  messages: "zaara:messages",
  language: "zaara:language",
  memory: "zaara:memory",
  settings: "zaara:settings",
} as const;