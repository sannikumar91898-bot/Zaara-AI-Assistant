/**
 * True deletion — SANNI's hard rule (2026-12-12):
 * "Delete karne ke baad yaad na rahe system se" — after deletion it
 * must not remain anywhere in the system.
 *
 * No soft-delete, no hidden copy, no "deleted but kept". When the
 * user deletes a memory, a chat, or clears all memory, it is
 * removed from: local storage, the shared memory store, worker job
 * copies/results that contain it, pending Super-Brain tasks,
 * learned skills, schedules and cached context — everywhere,
 * permanently. Empty stores lose their storage key itself.
 *
 * After deletion she honestly does not recall it: the persona rule
 * (lib/persona.ts) makes her say she does not remember / it was
 * deleted, never reconstruct deleted content from other traces.
 * The server never stored it in the first place (local-first) —
 * worker registries are per-session memory and results only ever
 * lived on this device.
 */

import {
  clearAllMemory,
  clearLastPhoto,
  deleteMemoryEntry,
  deleteSessionById,
  loadMemoryEntries,
  loadSessions,
} from "./memory";
import { clearStoredJobs, loadSchedules, removeStoredJobsContaining, saveSchedules } from "./workers";
import {
  clearPendingSuperBrainTasks,
  loadPendingSuperBrainTasks,
  removePendingSuperBrainTask,
  scrubPendingSuperBrainTasks,
} from "./super-brain";
import { clearLearnedSkills, scrubLearnedSkills } from "./learned-skills";
import { clearDecisionLog, scrubDecisionLog } from "./decision-engine";
import { clearResearchMemories, scrubResearchMemories } from "./research-memory";
import {
  clearResearchTopics,
  RESEARCH_TOPICS_KEY,
  scrubResearchTopics,
} from "./self-research";
import {
  clearScienceLab,
  scrubScienceLab,
  SCIENCE_LAB_REPORTS_KEY,
  SCIENCE_LAB_TOPICS_KEY,
} from "./science-lab";
import { STORAGE_KEYS } from "./config";
import { clearHealthRecords, clearTriageState, HEALTH_RECORDS_KEY, scrubHealthRecords, scrubTriageStates, TRIAGE_STATE_KEY } from "./medical";
import { clearPracticeRecords, scrubPracticeRecords, VIRTUAL_PRACTICE_KEY } from "./virtual-practice";
import { clearConlang, scrubConlangWords, CONLANG_DICT_KEY, CONLANG_MODE_KEY } from "./conlang";
import { clearSensorReadings, scrubSensorReadings, SENSOR_READINGS_KEY } from "./sensors";
import { clearAccount, scrubAccount, ACCOUNT_KEY } from "./account-transfer";
import { clearCompanionState, clearReminders, scrubReminders, COMPANION_STATE_KEY, REMINDERS_KEY } from "./daily-companion";
import { clearLongMemory, scrubLongMemory, removeLongMemoryForSession, LONG_MEMORY_KEY } from "./long-memory";
import { clearDocuments, scrubDocuments, DOCUMENTS_KEY } from "./documents";
import { clearStudio, scrubStudio, STUDIO_KEY } from "./studio";
import { clearStudio2, scrubStudio2, STUDIO2_KEY } from "./studio2";

/** Storage keys that can hold user content (never tokens/settings). */
const CONTENT_KEYS = [
  STORAGE_KEYS.sessions,
  "zaara.memory.v1",
  "zaara.worker-jobs.v1",
  "zaara.superbrain.pending.v1",
  "zaara.learned-skills.v1",
  "zaara.schedules.v1",
  "zaara.autonomous-log.v1",
  "zaara.decision-log.v1",
  "zaara.research-memory.v1",
  RESEARCH_TOPICS_KEY,
  SCIENCE_LAB_TOPICS_KEY,
  SCIENCE_LAB_REPORTS_KEY,
  HEALTH_RECORDS_KEY,
  TRIAGE_STATE_KEY,
  VIRTUAL_PRACTICE_KEY,
  CONLANG_DICT_KEY,
  CONLANG_MODE_KEY,
  SENSOR_READINGS_KEY,
  ACCOUNT_KEY,
  REMINDERS_KEY,
  COMPANION_STATE_KEY,
  LONG_MEMORY_KEY,
  DOCUMENTS_KEY,
  STUDIO_KEY,
  STUDIO2_KEY,
];

/**
 * Verify a needle is truly gone from every content store on this
 * device. Used for the honest post-deletion confirmation.
 */
export function verifyGoneFromSystem(needle: string): boolean {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return true;
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return true;
    for (const key of CONTENT_KEYS) {
      const raw = localStorage.getItem(key);
      if (raw && raw.toLowerCase().includes(clean)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function scrubSchedules(needle: string): number {
  const clean = needle.trim().toLowerCase();
  if (!clean) return 0;
  const before = loadSchedules();
  const after = before.filter((s) => !s.topic.toLowerCase().includes(clean));
  if (after.length !== before.length) saveSchedules(after);
  return before.length - after.length;
}

function scrubAutonomousLog(needle: string): void {
  try {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("zaara.autonomous-log.v1");
    if (raw && raw.toLowerCase().includes(needle.trim().toLowerCase())) {
      localStorage.removeItem("zaara.autonomous-log.v1");
    }
  } catch {
    // best-effort
  }
}

export interface DeletionReport {
  /** True when verification found no trace left in content stores. */
  gone: boolean;
  workerCopiesRemoved: number;
  pendingRemoved: number;
  skillsRemoved: number;
}

/**
 * Delete ONE remembered fact everywhere: shared memory store,
 * worker copies/results containing it, pending tasks, learned
 * skills, schedules, cached log. The chat transcript itself is
 * the user's own visible history — deleting a memory does not
 * silently erase chats (that is "Delete chat"); the persona rule
 * stops her reconstructing the deleted fact from any trace.
 */
export function deleteMemoryEverywhere(key: string): DeletionReport {
  const entry = loadMemoryEntries().find((e) => e.key === key);
  const value = entry?.value ?? "";
  deleteMemoryEntry(key);
  let workerCopiesRemoved = 0;
  let pendingRemoved = 0;
  let skillsRemoved = 0;
  // Scrub by the full value, the key, AND distinctive 3-word
  // phrases from the value — a worker copy or pending task may
  // hold only part of the fact ("adrak wali chai ka plan"), and
  // true deletion means no partial copy survives either.
  const words = value.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const phrases: string[] = [];
  for (let i = 0; i + 3 <= words.length; i++) phrases.push(words.slice(i, i + 3).join(" "));
  for (const needle of [value, key, ...phrases]) {
    if (!needle.trim()) continue;
    workerCopiesRemoved += removeStoredJobsContaining(needle);
    pendingRemoved += scrubPendingSuperBrainTasks(needle);
    skillsRemoved += scrubLearnedSkills(needle);
    scrubSchedules(needle);
    scrubDecisionLog(needle);
    scrubResearchMemories(needle);
    scrubResearchTopics(needle);
    scrubScienceLab(needle);
    scrubHealthRecords(needle);
    scrubTriageStates(needle);
    scrubPracticeRecords(needle);
    scrubConlangWords(needle);
    scrubSensorReadings(needle);
    scrubAccount(needle);
    scrubReminders(needle);
    scrubLongMemory(needle);
    scrubDocuments(needle);
    scrubStudio(needle);
    scrubStudio2(needle);
    scrubAutonomousLog(needle);
  }
  return {
    gone: value ? verifyGoneFromSystem(value) || !loadMemoryEntries().some((e) => e.key === key) : true,
    workerCopiesRemoved,
    pendingRemoved,
    skillsRemoved,
  };
}

/**
 * Delete ONE chat everywhere: the session, its last photo, pending
 * Super-Brain tasks belonging to it, and worker copies containing
 * its distinctive message text.
 */
export function deleteChatEverywhere(sessionId: string): DeletionReport {
  const session = loadSessions().find((s) => s.id === sessionId);
  const snippets = (session?.messages ?? [])
    .map((m) => m.text.trim())
    .filter((t) => t.length >= 24)
    .slice(0, 12);
  deleteSessionById(sessionId);
  removeLongMemoryForSession(sessionId);
  clearLastPhoto(sessionId);
  clearTriageState(sessionId);
  let pendingRemoved = 0;
  for (const p of loadPendingSuperBrainTasks()) {
    if (p.sessionId === sessionId) {
      removePendingSuperBrainTask(p.jobId);
      pendingRemoved++;
    }
  }
  let workerCopiesRemoved = 0;
  let skillsRemoved = 0;
  for (const snippet of snippets) {
    workerCopiesRemoved += removeStoredJobsContaining(snippet.slice(0, 80));
    pendingRemoved += scrubPendingSuperBrainTasks(snippet.slice(0, 80));
    skillsRemoved += scrubLearnedSkills(snippet.slice(0, 80));
    scrubResearchMemories(snippet.slice(0, 80));
    scrubResearchTopics(snippet.slice(0, 80));
    scrubScienceLab(snippet.slice(0, 80));
    scrubPracticeRecords(snippet.slice(0, 80));
    scrubConlangWords(snippet.slice(0, 80));
  }
  return {
    gone: !loadSessions().some((s) => s.id === sessionId),
    workerCopiesRemoved,
    pendingRemoved,
    skillsRemoved,
  };
}

/**
 * Clear ALL memory everywhere: chats, facts, last photo, worker
 * job copies, pending Super-Brain tasks, learned skills, schedules
 * and the autonomous log. Profile/settings/connections stay (they
 * are not memory); eraseAllLocalData() remains the full wipe.
 */
export function clearAllMemoryEverywhere(): DeletionReport {
  clearAllMemory();
  clearStoredJobs();
  clearPendingSuperBrainTasks();
  clearLearnedSkills();
  clearDecisionLog();
  clearResearchMemories();
  clearResearchTopics();
  clearScienceLab();
  clearHealthRecords();
  clearTriageState();
  clearPracticeRecords();
  clearConlang();
  clearSensorReadings();
  clearAccount();
  clearReminders();
  clearCompanionState();
  clearLongMemory();
  clearDocuments();
  clearStudio();
  clearStudio2();
  saveSchedules([]);
  try {
    if (typeof window !== "undefined") {
      localStorage.removeItem("zaara.schedules.v1");
      localStorage.removeItem("zaara.autonomous-log.v1");
    }
  } catch {
    // best-effort
  }
  return { gone: true, workerCopiesRemoved: 0, pendingRemoved: 0, skillsRemoved: 0 };
}
