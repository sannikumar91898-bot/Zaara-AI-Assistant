/**
 * Memory store — facts Zaara remembers about the user.
 * V1 keeps them on the device. Same key/value shape server-side later.
 *
 * ISOLATION: facts live ONLY in this device's localStorage, per profile.
 * Never on the server, never shared between profiles. A fresh browser
 * starts with zero facts. (Same rule as the profile name/nickname.)
 */
import { loadMemoryEntries, saveMemoryEntries, saveMemoryEntry } from "@/lib/memory";
import type { MemoryEntry } from "@/lib/types";
import { longMemoryForPrompt } from "@/lib/long-memory";

/** Long-term memory: at most 50 facts per device. */
export const MAX_FACTS = 50;
/** How many facts travel with each chat request (prompt economy). */
export const MAX_RECALL_FACTS = 15;

export function loadFacts(): MemoryEntry[] {
  return loadMemoryEntries();
}

/**
 * Save one fact. Same key overwrites — a correction replaces the old
 * value, never two conflicting values. Oldest non-routine facts are
 * evicted first when the store is full (routines are long-lived).
 */
export function saveFact(key: string, value: string): boolean {
  const cleanKey = key.trim();
  const cleanValue = value.trim().slice(0, 200);
  if (!cleanKey || !cleanValue) return false;
  if (cleanKey.length > 64) return false;
  const entries = loadMemoryEntries().filter((e) => e.key !== cleanKey);
  entries.push({ key: cleanKey, value: cleanValue, updatedAt: Date.now() });
  entries.sort((a, b) => a.updatedAt - b.updatedAt);
  while (entries.length > MAX_FACTS) {
    const idx = entries.findIndex((e) => !e.key.startsWith("routine:"));
    entries.splice(idx >= 0 ? idx : 0, 1);
  }
  saveMemoryEntries(entries);
  return true;
}

/** Local YYYY-MM-DD (the user's own calendar day, not UTC). */
export function localDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Facts for the next reply: plans for today (and tomorrow) first, then
 * routines, then the most recent others. Capped so the prompt stays lean.
 * Memories come from the profile store, NOT from the chat session — so
 * starting a new chat keeps all of them.
 */
export function recallFactsForPrompt(now = new Date()): { key: string; value: string }[] {
  const today = localDateString(now);
  const tomorrow = localDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const entries = [...loadMemoryEntries()].sort((a, b) => b.updatedAt - a.updatedAt);
  const upcomingPlans = entries.filter(
    (e) => e.key.startsWith(`plan:${today}`) || e.key.startsWith(`plan:${tomorrow}`),
  );
  const routines = entries.filter((e) => e.key.startsWith("routine:"));
  const others = entries.filter(
    (e) =>
      !e.key.startsWith(`plan:${today}`) &&
      !e.key.startsWith(`plan:${tomorrow}`) &&
      !e.key.startsWith("routine:"),
  );
  const longMemory = longMemoryForPrompt(3);
  return [...upcomingPlans, ...routines, ...others]
    .slice(0, Math.max(0, MAX_RECALL_FACTS - longMemory.length))
    .concat(longMemory as unknown as MemoryEntry[])
    .map((e) => ({ key: e.key, value: e.value.slice(0, 200) }));
}

export const MEMORY_KEYS = {
  userName: "name",
  likes: "likes",
  goal: "goal",
} as const;

export function remember(key: string, value: string): void {
  if (!value.trim()) return;
  saveMemoryEntry(key, value.trim());
}

export function recall(key: string): string | undefined {
  return loadMemoryEntries().find((e) => e.key === key)?.value;
}

export function recallAll(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of loadMemoryEntries()) out[entry.key] = entry.value;
  return out;
}

/** A short, honest summary of what Zaara knows — shown on the profile page. */
export function memorySummary(): string[] {
  return loadMemoryEntries().map((e) => `${e.key}: ${e.value}`);
}
