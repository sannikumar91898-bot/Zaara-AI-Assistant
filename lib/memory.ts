/**
 * Memory — V1 is local-first: name and chats live on the user's own device.
 * Nothing is uploaded and the server stores nothing. A later version can
 * sync the same shape to a server.
 */
import { STORAGE_KEYS } from "@/lib/config";
import type { ChatSession, Locale, MemoryEntry, UserProfile } from "@/lib/types";
import { newId } from "@/lib/utils";

export const DEFAULT_PROFILE: UserProfile = {
  name: "",
  locale: "hi",
  voiceEnabled: false,
  voiceRate: 1,
  avatarMotion: true,
  theme: "system",
  tone: "warm",
  moodBackground: true,
  createdAt: Date.now(),
};

/** Small remembered facts (name, preferences) — key lives here, config is read-only. */
const MEMORY_ENTRIES_KEY = "zaara.memory.v1";

const MAX_ENTRY_KEY_LENGTH = 64;
const MAX_ENTRY_VALUE_LENGTH = 500;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage full or unavailable — memory degrades gracefully.
    return false;
  }
}

function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore — removal is best-effort.
  }
}

export function loadProfile(): UserProfile {
  const stored = readJson<Partial<UserProfile>>(STORAGE_KEYS.profile, {});
  return { ...DEFAULT_PROFILE, ...stored };
}

export function saveProfile(profile: UserProfile): void {
  writeJson(STORAGE_KEYS.profile, profile);
}

export function loadSessions(): ChatSession[] {
  return readJson<ChatSession[]>(STORAGE_KEYS.sessions, []);
}

export function saveSessions(sessions: ChatSession[]): void {
  writeJson(STORAGE_KEYS.sessions, sessions);
}

export function loadActiveSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(STORAGE_KEYS.activeSessionId);
}

export function saveActiveSessionId(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEYS.activeSessionId, id);
    else window.localStorage.removeItem(STORAGE_KEYS.activeSessionId);
  } catch {
    // Ignore — session selection is not critical.
  }
}

/**
 * Resume on reopen: the session the user was last in, or the most
 * recently updated one. Returns null when there is no saved chat yet.
 */
export function loadActiveSession(): ChatSession | null {
  const sessions = loadSessions();
  if (sessions.length === 0) return null;
  const activeId = loadActiveSessionId();
  return (
    sessions.find((s) => s.id === activeId) ??
    [...sessions].sort((a, b) => b.updatedAt - a.updatedAt)[0] ??
    null
  );
}

export function createSession(firstTitle = "Chat"): ChatSession {
  return {
    id: newId(),
    title: firstTitle,
    messages: [],
    updatedAt: Date.now(),
  };
}

/** Remove one saved chat. Also clears it as the active session if it was. */
export function deleteSessionById(id: string): void {
  saveSessions(loadSessions().filter((s) => s.id !== id));
  if (loadActiveSessionId() === id) saveActiveSessionId(null);
}

/**
 * Delete chats + remembered facts from this device.
 * Profile (name, language, voice settings) stays — use
 * eraseAllLocalData() for a full wipe.
 */
export function clearAllMemory(): void {
  removeKey(STORAGE_KEYS.sessions);
  removeKey(STORAGE_KEYS.activeSessionId);
  removeKey(MEMORY_ENTRIES_KEY);
}

/** Full wipe: chats, facts, profile and language — everything on this device. */
export function eraseAllLocalData(): void {
  clearAllMemory();
  removeKey(STORAGE_KEYS.profile);
  removeKey(STORAGE_KEYS.language);
}

/** Small facts Zaara remembers (name, preferences) — same shape server-side later. */
export function loadMemoryEntries(): MemoryEntry[] {
  return readJson<MemoryEntry[]>(MEMORY_ENTRIES_KEY, []);
}

export function saveMemoryEntries(entries: MemoryEntry[]): void {
  writeJson(MEMORY_ENTRIES_KEY, entries);
}

/** Save one fact. Returns false when the key/value is empty or too long. */
export function saveMemoryEntry(key: string, value: string): boolean {
  const cleanKey = key.trim();
  const cleanValue = value.trim();
  if (!cleanKey || !cleanValue) return false;
  if (cleanKey.length > MAX_ENTRY_KEY_LENGTH || cleanValue.length > MAX_ENTRY_VALUE_LENGTH) return false;
  const entries = loadMemoryEntries().filter((e) => e.key !== cleanKey);
  entries.push({ key: cleanKey, value: cleanValue, updatedAt: Date.now() });
  return writeJson(MEMORY_ENTRIES_KEY, entries);
}

export function getMemoryEntry(key: string): string | null {
  return loadMemoryEntries().find((e) => e.key === key)?.value ?? null;
}

export function deleteMemoryEntry(key: string): void {
  saveMemoryEntries(loadMemoryEntries().filter((e) => e.key !== key));
}

export function clearMemoryEntries(): void {
  removeKey(MEMORY_ENTRIES_KEY);
}

/** How much Zaara remembers on this device — for Settings, later. */
export function getMemoryStats(): {
  sessions: number;
  messages: number;
  entries: number;
  approxBytes: number;
} {
  const sessions = loadSessions();
  const entries = loadMemoryEntries();
  const messages = sessions.reduce((total, s) => total + s.messages.length, 0);
  let approxBytes = 0;
  try {
    approxBytes =
      (window.localStorage.getItem(STORAGE_KEYS.sessions)?.length ?? 0) +
      (window.localStorage.getItem(STORAGE_KEYS.profile)?.length ?? 0) +
      (window.localStorage.getItem(MEMORY_ENTRIES_KEY)?.length ?? 0);
  } catch {
    approxBytes = 0;
  }
  return { sessions: sessions.length, messages, entries: entries.length, approxBytes };
}

/* ---- Export chat ---- */

const EXPORT_LABELS: Record<Locale, { you: string; zaara: string }> = {
  hi: { you: "Aap", zaara: "Zaara" },
  en: { you: "You", zaara: "Zaara" },
  bn: { you: "তুমি", zaara: "Zaara" },
  ta: { you: "நீ", zaara: "Zaara" },
  te: { you: "నువ్వు", zaara: "Zaara" },
  mr: { you: "तू", zaara: "Zaara" },
  gu: { you: "તું", zaara: "Zaara" },
  pa: { you: "ਤੂੰ", zaara: "Zaara" },
};

/** A readable text copy of one chat — no links, no prices, just the talk. */
export function exportChatText(session: ChatSession, locale: Locale = "hi"): string {
  const labels = EXPORT_LABELS[locale];
  const lines: string[] = [
    `Zaara — ${session.title}`,
    new Date(session.updatedAt).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN"),
    "",
  ];
  for (const message of session.messages) {
    const who = message.role === "user" ? labels.you : labels.zaara;
    lines.push(`${who}: ${message.text}`);
  }
  return lines.join("\n");
}

/** The same chat as JSON — for backup, or moving to another device later. */
export function exportChatJson(session: ChatSession): string {
  return JSON.stringify(session, null, 2);
}

function downloadFile(filename: string, content: string, mime: string): boolean {
  if (typeof document === "undefined") return false;
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

function safeFileName(title: string): string {
  const clean = title.replace(/[^A-Za-z0-9\u0900-\u097F]+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "chat";
}

/**
 * Download one chat as a file. Returns the filename, or null if the
 * download could not start. Nothing leaves the device.
 */
export function exportSession(
  session: ChatSession,
  format: "txt" | "json" = "txt",
  locale: Locale = "hi",
): string | null {
  const date = new Date(session.updatedAt).toISOString().slice(0, 10);
  const base = `zaara-chat-${safeFileName(session.title)}-${date}`;
  if (format === "json") {
    const filename = `${base}.json`;
    return downloadFile(filename, exportChatJson(session), "application/json") ? filename : null;
  }
  const filename = `${base}.txt`;
  return downloadFile(filename, exportChatText(session, locale), "text/plain;charset=utf-8")
    ? filename
    : null;
}
