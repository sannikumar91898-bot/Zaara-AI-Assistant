/**
 * Chat store — V1: sessions in localStorage (see lib/memory.ts).
 * These helpers keep the storage shape in one place.
 */
import { loadSessions, saveSessions, createSession } from "@/lib/memory";
import { sessionTitle } from "@/lib/chat";
import type { ChatMessage, ChatSession } from "@/lib/types";

export function getSessions(): ChatSession[] {
  return loadSessions().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSession(id: string): ChatSession | undefined {
  return loadSessions().find((s) => s.id === id);
}

export function upsertSession(session: ChatSession): void {
  const sessions = loadSessions();
  const index = sessions.findIndex((s) => s.id === session.id);
  // Generated images are data URIs (~1MB+) — they stay visible in the
  // open chat but are never written to localStorage (~5MB quota).
  const next = {
    ...session,
    messages: session.messages.map((m) => ({ ...m, image: undefined })),
    updatedAt: Date.now(),
  };
  if (index >= 0) sessions[index] = next;
  else sessions.push(next);
  saveSessions(sessions);
}

export function startSession(): ChatSession {
  const session = createSession();
  upsertSession(session);
  return session;
}

export function appendMessages(sessionId: string, messages: ChatMessage[]): ChatSession | undefined {
  const session = getSession(sessionId);
  if (!session) return undefined;
  const next: ChatSession = {
    ...session,
    messages: [...session.messages, ...messages],
    title: sessionTitle([...session.messages, ...messages]),
    updatedAt: Date.now(),
  };
  upsertSession(next);
  return next;
}

export function deleteSession(id: string): void {
  saveSessions(loadSessions().filter((s) => s.id !== id));
}

export function deleteAllSessions(): void {
  saveSessions([]);
}
