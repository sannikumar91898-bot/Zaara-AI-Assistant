/**
 * Phase 4 — Stronger Self-Improving Memory (2026-12-13).
 * Recall quality: token-overlap + importance + recency ranking.
 * Dedupe: near-duplicate facts merge (newest wins, count kept).
 * Importance: name/family/health-goal/preference signals score
 * higher — labelled heuristic, never claimed as mind-reading.
 * Expiry honesty: stale facts are FLAGGED for re-confirmation,
 * never silently deleted and never presented as fresh truth.
 */
import type { MemoryEntry } from "./types";
export interface ScoredEntry { entry: MemoryEntry; score: number; importance: number; stale: boolean; }
const IMPORTANT = /(name|naam|family|parivaar|maa|papa|wife|husband|beta|beti|allergy|bimari|dawai|goal|sapna|preference|pasand|nafrat|address|ghar|phone|birthday|janm)/i;
export function importanceOf(e: MemoryEntry): number {
  let s = 1;
  if (IMPORTANT.test(e.key) || IMPORTANT.test(e.value)) s += 2;
  if (e.value.length > 80) s += 0.5;
  return s;
}
export function isStale(e: MemoryEntry, now = Date.now(), staleDays = 180): boolean {
  return now - e.updatedAt > staleDays * 86400000;
}
function tokens(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9\u0900-\u097F\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));
}
export function similarity(a: string, b: string): number {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let hit = 0; for (const w of A) if (B.has(w)) hit++;
  return hit / Math.max(A.size, B.size);
}
/** Merge near-duplicates (same key or >=0.8 value similarity). */
export function dedupeEntries(entries: MemoryEntry[]): { entries: MemoryEntry[]; merged: number } {
  const out: MemoryEntry[] = []; let merged = 0;
  for (const e of [...entries].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const dup = out.find((o) => o.key.toLowerCase() === e.key.toLowerCase() || similarity(o.value, e.value) >= 0.8);
    if (dup) merged++; else out.push(e);
  }
  return { entries: out, merged };
}
export function recallEntries(entries: MemoryEntry[], query: string, limit = 5, now = Date.now()): ScoredEntry[] {
  const q = tokens(query);
  return entries.map((entry) => {
    const et = tokens(`${entry.key} ${entry.value}`);
    let hit = 0; for (const w of q) if (et.has(w)) hit++;
    const overlap = q.size ? hit / q.size : 0;
    const ageDays = Math.max(0, (now - entry.updatedAt) / 86400000);
    const recency = 1 / (1 + ageDays / 90);
    const importance = importanceOf(entry);
    return { entry, importance, stale: isStale(entry, now), score: overlap * 3 + importance * 0.4 + recency * 0.6 };
  }).filter((s) => s.score > 0.8).sort((a, b) => b.score - a.score).slice(0, limit);
}
export function memoryHealthReply(entries: MemoryEntry[], locale: "hi" | "en", now = Date.now()): string {
  const { merged } = dedupeEntries(entries);
  const stale = entries.filter((e) => isStale(e, now)).length;
  const important = entries.filter((e) => importanceOf(e) >= 3).length;
  return locale === "hi"
    ? `Yaad ki haalat: ${entries.length} baatein yaad hain, ${important} khaas mahatva wali, ${merged} dohraai hui (merge ho sakti hain), ${stale} purani hain jinhe dobara confirm karna chahiye. Purani baat main khud delete nahi karti — tum kaho tabhi.`
    : `Memory health: ${entries.length} facts remembered, ${important} high-importance, ${merged} duplicates that can merge, ${stale} stale facts to re-confirm. I never delete old facts myself — only when you say.`;
}
export const MEMORY_STRENGTH_GUIDANCE_EN = `Memory strength: recall by relevance + importance + recency; duplicates merge; facts older than ~6 months are flagged stale and re-confirmed gently, never presented as fresh truth and never auto-deleted. Deleted facts stay deleted — honestly say you do not remember.`;
export const MEMORY_STRENGTH_GUIDANCE_HI = `Yaad ki taakat: sambandh + mahatva + taazgi se yaad karo; dohraai baatein merge; ~6 mahine se purani baat purani keh kar dobara confirm karo, taaza sach mat batao, khud delete mat karo. Delete ki baat delete hi rahe — imaandari se kaho yaad nahi.`;
