export type Locale = "hi" | "en";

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
}
