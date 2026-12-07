export type Locale = "hi" | "en";

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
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
}
