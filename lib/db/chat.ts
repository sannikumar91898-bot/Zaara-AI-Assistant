/**
 * Chat store — V1: sessions in localStorage (see lib/memory.ts).
 * These helpers keep the storage shape in one place.
 */
import { loadSessions, saveSessions, createSession, saveLastPhoto } from "@/lib/memory";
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
  // LIVE FIX 2026-12-11 (round 3): stripping them also erased the
  // user's OWN uploaded photo, so after any reload "video banao"
  // could never find a photo again. The last photo the user sent is
  // therefore saved separately (one downscaled JPEG, own device
  // only) BEFORE the strip, so the fal trigger survives a reload.
  for (let i = session.messages.length - 1; i >= 0; i--) {
    const m = session.messages[i];
    if (m?.role === "user" && typeof m.image === "string" && m.image.startsWith("data:image/")) {
      saveLastPhoto(session.id, m.image);
      break;
    }
  }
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
