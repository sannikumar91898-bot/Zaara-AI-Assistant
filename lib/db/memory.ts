/**
 * Memory store — facts Zaara remembers about the user.
 * V1 keeps them on the device. Same key/value shape server-side later.
 */
import { loadMemoryEntries, saveMemoryEntry } from "@/lib/memory";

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
