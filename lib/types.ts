import type { PagePreview } from "./browse";
import type { AudienceMode } from "./audience";

export type Locale = "hi" | "en" | "bn" | "ta" | "te" | "mr" | "gu" | "pa";

/** Colour mode: light, dark, or follow the device (system). */
export type ThemeMode = "light" | "dark" | "system";

/** How Zaara talks: warm (loving, the default), playful, or calm. */
export type AssistantTone = "warm" | "playful" | "calm";

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  /** Generated image (data URI) — shown in this chat only, never stored. */
  image?: string;
  /** Generated video (fal.ai URL) — shown in this chat only, never stored. */
  video?: string;
  /** Real page preview from open_page (title / summary / links / YouTube video) — the chat UI renders it as a preview card. */
  pagePreview?: PagePreview;
  /** True when this reply was cut off mid-sentence (token limit) — the UI shows an "Aage likho" / Continue button. */
  truncated?: boolean;
  /** Attached file (non-image): shown by name + size, never stored. */
  fileName?: string;
  fileSize?: number;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface UserProfile {
  name: string;
  locale: Locale;
  voiceEnabled: boolean;
  voiceRate: number;
  avatarMotion: boolean;
  theme: ThemeMode;
  /** How Zaara talks — picked in Settings, "Personality & Tone". */
  tone: AssistantTone;
  /**
   * Who is using Zaara — kids / student / young / professional /
   * senior (picked in Settings, "Who is using Zaara?"). One face
   * stays the same; only tone, words, speed and tools change.
   * Unset = "young" (the current warm style).
   */
  audienceMode?: AudienceMode;
  /**
   * When the user EXPLICITLY picked the audience mode (Settings, chat
   * menu, or the Kids-mode banner). A stored "kids" WITHOUT this stamp
   * is a stale/legacy flag (e.g. left over from testing) and is
   * cleared back to the adult default on load — see loadProfile.
   */
  audienceModeSetAt?: number;
  /**
   * Bigger text for easy reading (Senior mode turns it on; the user
   * can switch it off in Settings).
   */
  largeText?: boolean;
  /**
   * Subtle mood background tint (time of day + Zaara's tone) on the
   * app shell. Default ON; Settings can switch it off. Unset = on.
   */
  moodBackground?: boolean;
  /**
   * The name this user gave her in chat ("tumhara naam Naina hai") —
   * a per-user nickname she adopts. Empty/unset means her real name,
   * "Zaara". Stored on this device only, never on the server.
   */
  assistantName?: string;
  createdAt: number;
}

export type AvatarState = "idle" | "listening" | "thinking" | "speaking";

export type AvatarExpression = "happy" | "thinking" | "listening" | "neutral";

export interface MemoryEntry {
  key: string;
  value: string;
  updatedAt: number;
}

export interface ChatApiResponse {
  reply: string;
  offline: boolean;
  model?: string;
  /** Generated image (data URI) when the user asked for one. */
  image?: string;
  /** "orchestrator" when the server used the Step 1 tool loop, "deep-research" for Step 2, "digest" for the Morning Digest, "stocks" for a stock-info answer, "content-pack" for a YouTube/Reels pack, "analytics" for a channel summary, "publish" for a YouTube/Instagram post attempt, "connect-guide" for a how-to-connect answer from lib/connect-guides.ts, "browse" for an opened link, "workers" for a multi-worker fan-out, "schedule" for a saved daily schedule. */
  mode?: "simple" | "orchestrator" | "deep-research" | "digest" | "stocks" | "content-pack" | "analytics" | "publish" | "code" | "connect-guide" | "browse" | "workers" | "schedule" | "superbrain";
  /** A daily schedule the server detected ("roz subah 8 baje...") — the client saves it on the device. */
  schedule?: { id: string; topic: string; action: string; time: string; frequency: "daily"; createdAt: string };
  /** Worker jobs from a fan-out reply (id/type/title/status/progress). */
  jobs?: { id: string; type: string; title: string; status: string; progress: number }[];
  /** Real page preview from open_page — the chat UI renders it as a preview card. */
  pagePreview?: PagePreview;
  /** True when a "Continue" button can fetch the rest of this reply. */
  canContinue?: boolean;
  /** Orchestrator turns used (1–10), when the loop ran. */
  turns?: number;
  /** Tool names the loop used, when the loop ran. */
  toolsUsed?: string[];
  /** Detected reply language code, e.g. "hi", "hi-roman", "bn", "es". */
  language?: string;
  /** True when the 10-turn cap was hit and the reply summarises the work so far. */
  truncated?: boolean;
  /** Real cited sources, only for deep-research replies — never invented. */
  sources?: { title: string; url: string }[];
  /** Deep-research hops actually used (1–8). */
  hops?: number;
}
