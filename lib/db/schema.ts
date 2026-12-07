/**
 * Data schema — V1 stores everything on the device (localStorage).
 * These types are the contract a server database will follow later,
 * so the shape does not change when a real DB is added.
 */
import type { ChatMessage, ChatSession, Locale, UserProfile } from "@/lib/types";

export interface UserRow {
  id: string;
  displayName: string;
  locale: Locale;
  voiceEnabled: boolean;
  voiceRate: number;
  avatarMotion: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChatSessionRow {
  id: string;
  userId: string;
  title: string;
  updatedAt: number;
}

export interface ChatMessageRow {
  id: string;
  sessionId: string;
  role: ChatMessage["role"];
  text: string;
  createdAt: number;
}

export interface MemoryRow {
  id: string;
  userId: string;
  key: string;
  value: string;
  updatedAt: number;
}

export const SCHEMA_VERSION = 1;

export function profileToRow(id: string, profile: UserProfile): UserRow {
  return {
    id,
    displayName: profile.name,
    locale: profile.locale,
    voiceEnabled: profile.voiceEnabled,
    voiceRate: profile.voiceRate,
    avatarMotion: profile.avatarMotion,
    createdAt: profile.createdAt,
    updatedAt: Date.now(),
  };
}

export function sessionToRows(userId: string, session: ChatSession): {
  session: ChatSessionRow;
  messages: ChatMessageRow[];
} {
  return {
    session: {
      id: session.id,
      userId,
      title: session.title,
      updatedAt: session.updatedAt,
    },
    messages: session.messages.map((m) => ({
      id: m.id,
      sessionId: session.id,
      role: m.role,
      text: m.text,
      createdAt: m.createdAt,
    })),
  };
}
