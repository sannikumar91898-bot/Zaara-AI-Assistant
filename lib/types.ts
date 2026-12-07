// Zaara — sabhi TypeScript types ek jagah

/** App ki supported bhashayein */
export type Language = "hi" | "en";

/** Ek chat message */
export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
}

/** User ki jaankari (sirf phone me rehti hai) */
export interface User {
  id: string;
  name: string;
  language: Language;
  createdAt: number;
  lastSeenAt: number;
}

/** Poora chat session */
export interface Session {
  user: User | null;
  messages: Message[];
}

/** Avatar ki halat */
export type AvatarState = "idle" | "thinking" | "speaking" | "listening";

/** /api/chat ka request body */
export interface ChatRequest {
  messages: Message[];
  language: Language;
  userName?: string;
}

/** /api/chat ka response */
export interface ChatResponse {
  message: Message;
  offline: boolean;
  error?: string;
}