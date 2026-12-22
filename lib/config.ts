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

/**
 * The one clean public link the Share sheet copies. Chats are
 * local-first — they live only on the user's device, so there is NO
 * per-chat cloud URL to share, and none is invented here. "Copy link"
 * always copies exactly this address.
 */
export const APP_CHAT_URL =
  "https://zaara-your-smart-personal-ai-assist.vercel.app/chat";

/** Zaara's one-line pehchan (Batch 2 feel) — shown in the empty state
 *  and carried in every shared message. Warm Hinglish by design; the
 *  surrounding UI chrome stays English. */
export const PEHCHAN_LINE = "Baat dil se, jawab dimaag se.";

/** Clean credit footer appended to shared text (message Share and the
 *  Share sheet's copy/share). No private data, no invented links —
 *  only the pehchan line, the creator credit and the real app URL. */
export const SHARE_CREDIT_FOOTER = `${PEHCHAN_LINE}\nZaara — Created & Architected by Sanni Thakur\n— Shared via Zaara (Founder: Sanni Thakur)\n${APP_CHAT_URL}`;

/** Append the credit footer once — never twice if it is already there. */
export function withShareFooter(text: string): string {
  const clean = text.trimEnd();
  if (clean.endsWith(SHARE_CREDIT_FOOTER)) return clean;
  return `${clean}\n\n—\n${SHARE_CREDIT_FOOTER}`;
}

/** V1 is free only — no paid plan, no payment, no per-minute meter. */
export const IS_FREE_ONLY = true;

export const CHAT_CONFIG = {
  /** Groq-compatible chat completions endpoint. */
  apiUrl: process.env.GROQ_API_URL ?? "https://api.groq.com/openai/v1/chat/completions",
  /** Free-tier model. `llama-3.1-8b-instant` was retired for Free and
   *  Developer accounts on 2026-08-16, so it is no longer a working
   *  default. `openai/gpt-oss-120b` is the free-tier replacement
   *  (Free plan: 1,000 requests/day, 200,000 tokens/day). */
  model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
  maxMessagesSent: 12,
  /** 25 seconds — matches the chat route's fetch timeout. */
  timeoutMs: 25_000,
} as const;

/**
 * Gemini backup provider — used only when Groq has no key or stays down.
 * SANNI's Groq signup was blocked 2026-12-07 (`signup_blocked`,
 * Ref 63f8b4bcd4c847d5bac4cf058c64322e), so Zaara must not depend on
 * Groq alone. Gemini key comes free from Google AI Studio
 * (aistudio.google.com, no card, key starts `AIza`).
 * Default `gemini-3.5-flash-lite`: free tier, and the model Google
 * auto-routes the retired `gemini-2.5-flash` to since 2026-12-01 —
 * using it directly avoids that surprise routing.
 */
export const GEMINI_CONFIG = {
  apiUrl: "https://generativelanguage.googleapis.com/v1beta/models",
  model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  timeoutMs: 25_000,
} as const;

/**
 * Gemini text-to-speech — Zaara's voice since 2026-12-12 (SANNI's
 * decision on a voice call: "Zaara direct Gemini ka hi voice le lete
 * hain"). Same GEMINI_API_KEY as chat/vision (already in Vercel, set
 * by SANNI himself from Google AI Studio) — no new setup. Free on
 * the Gemini free tier, Hindi supported. Voice: Sulafat, Google's
 * warm female prebuilt voice — SANNI picked a soft female voice and
 * Sulafat matches Zaara's warm persona. No voice cloning: Sulafat is
 * a stock prebuilt voice, never a copy of a real person.
 * The fallback model is tried once if the primary model name is not
 * found (404), so a model rename at Google does not silence Zaara.
 */
export const GEMINI_TTS_CONFIG = {
  model: process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts",
  fallbackModel: "gemini-2.5-flash-preview-tts",
  voiceName: "Sulafat",
  timeoutMs: 25_000,
} as const;

/**
 * Gemini Live call mode — speech-to-speech streaming over one
 * WebSocket (2026-12-12, SANNI approved). Same GEMINI_API_KEY as
 * chat/vision/TTS, no new setup. The browser never sees the key:
 * app/api/voice/live-token mints a single-use ephemeral token and
 * the browser connects to Google directly with it. Model:
 * `gemini-4-live` is the docs default since 2026-12-02;
 * `gemini-3.8-live` is the stable fallback if the primary name is
 * rejected. Voice: Sulafat — the same warm voice SANNI picked for
 * chat, available in Live's 30 prebuilt voices. Free tier: free of
 * charge within 65,000 tokens/minute; ~15 min audio-only session,
 * ~10 min per connection, resumption carries longer calls.
 */
export const GEMINI_LIVE_CONFIG = {
  model: process.env.GEMINI_LIVE_MODEL ?? "gemini-4-live",
  fallbackModel: "gemini-3.8-live",
  voiceName: "Sulafat",
  tokenTimeoutMs: 15_000,
} as const;

/**
 * OpenRouter Pro-Level 18+ & Fallback Configuration:
 * - Primary model comes from OPENROUTER_MODEL env if set, otherwise uses
 *   a fast, low-censorship model chain.
 * - `fallbackModels` automatically switches if one model hits rate limit
 *   or refuses mature/romantic adult banter.
 * - `freeFallbackModels` ensures Zaara never stops even if paid credits run out.
 */
export const OPENROUTER_CONFIG = {
  apiUrl: "https://openrouter.ai/api/v1/chat/completions",
  model: process.env.OPENROUTER_MODEL ?? "x-ai/grok-3-mini-beta",
  fallbackModels: [
    process.env.OPENROUTER_MODEL ?? "x-ai/grok-3-mini-beta",
    "nousresearch/hermes-3-llama-3.1-70b",
    "mistralai/mistral-large-2411",
    "google/gemma-4-26b-a4b-it:free",
    "deepseek/deepseek-chat-v3-0324:free",
  ],
  timeoutMs: 25_000,
} as const;

/**
 * Image creation — Gemini image model (Nano Banana) first, same
 * GEMINI_API_KEY as chat/vision, so no new setup for SANNI; OpenRouter
 * FLUX (free) as fallback. 25s per provider — image generation is slower
 * than text, and the route allows up to 60s in total.
 */
export const IMAGE_CONFIG = {
  geminiModel: process.env.GEMINI_IMAGE_MODEL ?? "gemini-2.5-flash-image",
  openRouterModel: "google/gemini-3.1-flash-lite-image",
  timeoutMs: 25_000,
} as const;

/**
 * fal.ai photo/video generation — SANNI's own fal.ai account (key in
 * Vercel env `FAL_KEY` only, never in code, never in chat).
 * Image: PuLID (`fal-ai/pulid`) — same face from the user's own
 * uploaded photo, new scene from their words. Video: Wan 2.2 5B
 * image-to-video (`fal-ai/wan/v2.2-5b/image-to-video`) — up to ~5s,
 * 720p, 24fps. The old Wan Turbo image-to-video endpoint is
 * deprecated, so it is NOT used. fal.ai bills per generation on
 * SANNI's own account — Zaara never pays and never charges the user.
 */
export const FAL_CONFIG = {
  imageEndpoint: "fal-ai/pulid",
  videoEndpoint: "fal-ai/wan/v2.2-5b/image-to-video",
  /** Alt image model if PuLID ever stops: PuLID Flux (image-to-image). */
  altImageEndpoint: "fal-ai/flux-pulid",
  maxPromptChars: 500,
  /** Uploaded photo data URL cap (client downscales to ~690k chars). */
  maxImageChars: 1_000_000,
  /** Queue poll: every 5s, up to ~5 minutes, then an honest timeout. */
  pollIntervalMs: 5000,
  pollMaxAttempts: 60,
} as const;

export const STORAGE_KEYS = {
  profile: "zaara.profile.v1",
  sessions: "zaara.sessions.v1",
  activeSessionId: "zaara.activeSession.v1",
  language: "zaara.language.v1",
  // LIVE FIX 2026-12-11 (round 3): upsertSession strips the `image`
  // data URI from every message before writing sessions to
  // localStorage (quota), so after ANY reload the photo was gone and
  // "video banao" could never find it again. The last photo a user
  // sent is therefore saved separately, once, under this key —
  // one downscaled JPEG (<=690k chars), never the raw file.
  lastPhoto: "zaara.lastPhoto.v1",
} as const;

/**
 * Rachel's voice (ElevenLabs) for English + Meher for Hindi — SANNI's
 * picks. Meher (2026-12-08) replaces Samisha: Samisha was temporary and her
 * marketing was thriller/dramatic; Meher is deep + soft, sweet and
 * melodious, made for heartfelt late-night connection and AI relationship
 * bots (91k users, #121 Hindi voice). Swap again if SANNI doesn't like her
 * after listening. The voice IDs are public (just addresses, not secrets).
 * The API key stays in the server env var ELEVENLABS_API_KEY only — never
 * in code. Free tier is ~10,000 characters/month; without the key the voice
 * route answers 503 and Zaara falls back to the browser voice.
 */
export const ELEVENLABS_CONFIG = {
  voiceId: "6AUOG2nbfr0yFEeI0784",
  hindiVoiceId: "JS6C6yu2x9Byh4i1a8lX",
  modelId: "eleven_multilingual_v2",
} as const;

export const SUPPORTED_LOCALES = ["hi", "en", "bn", "ta", "te", "mr", "gu", "pa"] as const;
export const DEFAULT_LOCALE = "hi" as const;
