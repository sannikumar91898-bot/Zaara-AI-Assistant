/**
 * Self-Writing Skills (2026-12-12, SANNI's Multi-Agent Swarm spec).
 *
 * When the Super-Brain solves a NEW kind of task, Zaara may save
 * how she did it as a reusable skill on the user's own device:
 * name, description, the steps/prompt she followed, and a safe
 * code snippet only when one was really used and really ran in
 * the sandbox (lib/code.ts rules).
 *
 * Hard limits, by construction:
 * - A learned skill is DATA + safe snippets only. It is never
 *   arbitrary code execution: a saved snippet may only ever run
 *   through runSafeSnippet (no eval, no shell, no files, no
 *   network), exactly like any other snippet.
 * - A skill grants no new powers: no network/file access beyond
 *   the existing tools, no spend, no sending/posting/deleting —
 *   consequential actions still need the user's explicit yes.
 * - She tells the user honestly when she learned a new skill.
 * - True deletion (SANNI rule): deleting a skill removes it from
 *   storage completely; an empty list removes the storage key
 *   itself. No soft-delete, no hidden copy.
 *
 * Local-first: skills live in this device's localStorage only.
 * The matching helper is pure so the server pipeline can reuse a
 * skill the client sends with the task.
 */

import { detectDomain, isDomainId, type DomainId } from "./domain-router";
import { EXOPLANET_SEED_SKILL } from "./exoplanet";
import { CREATOR_NAME } from "./credit";

export const LEARNED_SKILLS_KEY = "zaara.learned-skills.v1";
/**
 * Seed-once flag: built-in lessons (currently the exoplanet-vetting
 * skill) are written into the vault exactly once. The flag stays
 * after the user deletes a seeded skill, so true deletion holds —
 * a deleted seed never comes back. It holds no user content.
 */
export const LEARNED_SKILLS_SEEDED_KEY = "zaara.learned-skills.seeded.v1";
const MAX_LEARNED_SKILLS = 30;

export interface LearnedSkill {
  id: string;
  /** Short name, e.g. "Monthly budget plan". */
  name: string;
  /** What this skill is for, in plain words. */
  description: string;
  /** The steps/prompt she followed — data, never executed as code. */
  steps: string[];
  /** Safe sandbox snippet, only when one really ran. Optional. */
  codeSnippet?: string;
  /** Task words that should match this skill again. */
  keywords: string[];
  /**
   * Skill Vault domain tag (Co-Pilot Engine 5). Optional for
   * backward compatibility: skills stored before domain tagging
   * have no domain and are inferred on read (skillDomain below).
   */
  domain?: DomainId;
  /** Skill Vault author metadata — credit stays with the creator. */
  author?: string;
  /** When the skill was learned (epoch ms) — shown in Workers. */
  createdAt: number;
  /** How many times the swarm reused it. */
  uses: number;
}

function readSkills(): LearnedSkill[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(LEARNED_SKILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LearnedSkill[];
    if (!Array.isArray(parsed)) return [];
    // Backfill author metadata for skills saved before credit
    // metadata existed — display and record both carry the author.
    return parsed
      .filter((s) => s && s.id && s.name)
      .map((s) => ({ ...s, author: s.author || CREATOR_NAME }));
  } catch {
    return [];
  }
}

function writeSkills(list: LearnedSkill[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: empty list → the key itself is gone.
    if (list.length === 0) localStorage.removeItem(LEARNED_SKILLS_KEY);
    else localStorage.setItem(LEARNED_SKILLS_KEY, JSON.stringify(list.slice(0, MAX_LEARNED_SKILLS)));
  } catch {
    // Storage blocked — skills simply do not persist.
  }
}

/**
 * Write built-in seed skills into the vault once (first load on this
 * device). Existing skills are kept; a seed whose name is already
 * present is not duplicated. After seeding, the flag prevents any
 * re-seed — deleting a seeded skill removes it for good.
 */
function ensureSeededSkills(): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (localStorage.getItem(LEARNED_SKILLS_SEEDED_KEY)) return;
    const existing = readSkills();
    const seeds = [EXOPLANET_SEED_SKILL].filter(
      (seed) => !existing.some((s) => s.name.toLowerCase() === seed.name.toLowerCase()),
    );
    if (seeds.length) {
      const now = Date.now();
      writeSkills([
        ...seeds.map((seed, i) => ({
          id: `skill_seed_${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
          name: seed.name,
          description: seed.description,
          steps: [...seed.steps],
          keywords: [...seed.keywords],
          domain: seed.domain,
          author: CREATOR_NAME,
          createdAt: now - i,
          uses: 0,
        })),
        ...existing,
      ]);
    }
    localStorage.setItem(LEARNED_SKILLS_SEEDED_KEY, "1");
  } catch {
    // Storage blocked — seeds simply do not persist.
  }
}

export function loadLearnedSkills(): LearnedSkill[] {
  ensureSeededSkills();
  return readSkills().sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Domain of a skill: its stored tag when valid, else inferred
 * deterministically from name/description/keywords — old stored
 * skills keep working without migration.
 */
export function skillDomain(
  skill: Pick<LearnedSkill, "name" | "description" | "keywords" | "domain">,
): DomainId {
  if (isDomainId(skill.domain)) return skill.domain;
  return detectDomain(`${skill.name} ${skill.description} ${(skill.keywords ?? []).join(" ")}`).primary;
}

/** Skills in one domain (Skill Vault view), tags inferred for old skills. */
export function learnedSkillsByDomain(domain: DomainId): LearnedSkill[] {
  return loadLearnedSkills().filter((s) => skillDomain(s) === domain);
}

/**
 * Save a newly learned skill. Returns the saved skill, or null when
 * a skill with the same name already exists (she reuses instead of
 * duplicating) or the input is unusable.
 */
export function saveLearnedSkill(
  input: Omit<LearnedSkill, "id" | "author" | "createdAt" | "uses">,
): LearnedSkill | null {
  const name = (input.name ?? "").trim().slice(0, 60);
  if (!name || !input.description?.trim() || !input.steps?.length) return null;
  const existing = readSkills();
  if (existing.some((s) => s.name.toLowerCase() === name.toLowerCase())) return null;
  const skill: LearnedSkill = {
    id: `skill_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    description: input.description.trim().slice(0, 300),
    steps: input.steps.map((s) => String(s).slice(0, 200)).slice(0, 8),
    ...(input.codeSnippet ? { codeSnippet: input.codeSnippet.slice(0, 1000) } : {}),
    keywords: (input.keywords ?? []).map((k) => String(k).toLowerCase().slice(0, 40)).slice(0, 10),
    domain: isDomainId(input.domain)
      ? input.domain
      : detectDomain(`${name} ${input.description} ${(input.keywords ?? []).join(" ")}`).primary,
    author: CREATOR_NAME,
    createdAt: Date.now(),
    uses: 0,
  };
  writeSkills([skill, ...existing]);
  return skill;
}

/** Mark a skill as reused (honest count, shown in Workers). */
export function markLearnedSkillUsed(id: string): void {
  writeSkills(readSkills().map((s) => (s.id === id ? { ...s, uses: s.uses + 1 } : s)));
}

/**
 * Delete one learned skill — truly gone from the system. Returns
 * true when it existed and was removed.
 */
export function deleteLearnedSkill(id: string): boolean {
  const before = readSkills();
  const after = before.filter((s) => s.id !== id);
  if (after.length === before.length) return false;
  writeSkills(after);
  return true;
}

/** Delete every learned skill and the storage key (clear all). */
export function clearLearnedSkills(): void {
  writeSkills([]);
}

/** Remove skills containing the needle (deletion scrub). */
export function scrubLearnedSkills(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readSkills();
  const after = before.filter(
    (s) =>
      !`${s.name} ${s.description} ${s.steps.join(" ")} ${s.keywords.join(" ")}`
        .toLowerCase()
        .includes(clean),
  );
  if (after.length !== before.length) writeSkills(after);
  return before.length - after.length;
}

/**
 * Pure matcher (client + server): which saved skill fits this task?
 * Keyword overlap only — deterministic, no model call, no guessing
 * beyond the words she saved. Returns null when nothing fits well.
 */
export function matchLearnedSkill(
  task: string,
  skills: Pick<LearnedSkill, "id" | "name" | "description" | "steps" | "keywords" | "domain">[],
): (typeof skills)[number] | null {
  const lower = (task ?? "").toLowerCase();
  if (!lower || !skills?.length) return null;
  const taskDomain = detectDomain(task).primary;
  let best: (typeof skills)[number] | null = null;
  let bestScore = 0;
  for (const skill of skills) {
    let score = 0;
    // Same-domain skills win ties (Skill Vault); daily-life is the
    // home field and earns no bonus.
    if (taskDomain !== "daily-life" && skillDomain(skill) === taskDomain) score += 1;
    for (const kw of skill.keywords ?? []) {
      if (kw && lower.includes(kw.toLowerCase())) score += 2;
    }
    for (const word of skill.name.toLowerCase().split(/\s+/)) {
      if (word.length > 3 && lower.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = skill;
    }
  }
  return bestScore >= 2 ? best : null;
}

/** Honest one-line announcement when she learns a skill. */
export function learnedSkillAnnouncement(name: string, locale: "hi" | "en"): string {
  return locale === "hi"
    ? `Ek baat aur — maine ek nayi skill seekh li hai: "${name}". Workers page par dekh sakte ho, aur chaho to wahi se delete bhi kar sakte ho.`
    : `One more thing — I learned a new skill: "${name}". You can see it on the Workers page, and delete it there any time.`;
}
