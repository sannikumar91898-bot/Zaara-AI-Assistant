/**
 * Zaara Self-Research & Knowledge Update (2026-12-12, SANNI:
 * "Har cheez khojo aur Zaara ko itna power do ye sab khud kar le,
 * karke rakhe, update ho sake" — she researches everything herself,
 * keeps it saved, and stays updated).
 *
 * What this adds on top of the Research System (lib/papers.ts,
 * lib/medical.ts PubMed, lib/research-memory.ts):
 * 1. Research Topics registry — topics she keeps watching
 *    ("bimari", "aushadhiya paudhe", "samundar species",
 *    "antariksh"…), stored ON THIS DEVICE, truly deletable.
 *    Seeded once with the three topics SANNI chose on 2026-12-12
 *    (dangerous diseases, medicinal plants, ocean species); a
 *    deleted seed never comes back (seed-once flag, same pattern
 *    as the Skill Vault).
 * 2. Auto-update — once a day per topic she checks for NEW papers
 *    (PubMed for medical/heritage, arXiv + Semantic Scholar for
 *    science and the rest), dedupes against everything she has
 *    already seen, summarises only what is genuinely new with
 *    real citations, and saves the finding to research memory.
 * 3. Chat commands — "is topic par research karo aur yaad rakho",
 *    "meri research update karo", "kya naya mila?".
 *
 * Honest background limits (never fake 24/7): on free Vercel the
 * daily update runs when Zaara is open (app-open due check), when
 * the user asks, or from the Workers page — she cannot work or
 * notify while the app is closed. The UI says so plainly
 * (SELF_RESEARCH_BACKGROUND_NOTE).
 *
 * Decision tiers (lib/decision-engine.ts): researching and saving
 * findings is Tier 1 — automatic only when Autonomous mode is ON;
 * when OFF she updates only when asked. Sharing/posting findings
 * outside is Tier 2 — explicit per-action yes, always. Kids mode
 * never saves research topics or findings.
 *
 * Citation honesty, same as everywhere: a paper exists in an
 * update ONLY when a real API returned it. If every source fails,
 * the update says so and marks nothing as checked — no fake
 * "naya mila", no invented paper, ever.
 */

import { detectDomain, isDomainId, type DomainId } from "./domain-router";
import { formatPaperCitation, paperQuery, searchPapers, type Paper } from "./papers";
import { formatMedicalCitation, searchPubMed, type MedicalSource } from "./medical";
import type { ResearchPaperRef } from "./research-memory";
import { appendResearchCredit, researchCreditFooter } from "./credit";

export const RESEARCH_TOPICS_KEY = "zaara.research-topics.v1";
/**
 * Seed-once flag: the three starter topics are written exactly
 * once. The flag stays after deletion, so true deletion holds —
 * a deleted seed never re-seeds. It holds no user content.
 */
export const RESEARCH_TOPICS_SEEDED_KEY = "zaara.research-topics.seeded.v1";
const MAX_TOPICS = 12;
const MAX_SEEN_KEYS = 160;

export interface ResearchTopic {
  id: string;
  /** Topic in the user's own words, e.g. "Aushadhiya paudhe". */
  name: string;
  /** English-ish query the paper APIs actually index. */
  query: string;
  domain: DomainId;
  createdAt: number;
  /** Epoch ms of the last successful check (answered sources). */
  lastUpdatedAt?: number;
  /** Local YYYY-MM-DD of the last successful check — daily gate. */
  lastUpdateDate?: string;
  /** Total genuinely-new papers found across all updates. */
  findingsCount: number;
  /** Normalised titles already seen — the dedupe memory. */
  seenPaperKeys: string[];
  /** Her last update summary, in the language it was made. */
  lastSummary?: string;
  seeded?: boolean;
}

/** The three topics SANNI chose on 2026-12-12 — seeded once. */
export const SEED_RESEARCH_TOPICS: { name: string; query: string; domain: DomainId }[] = [
  {
    name: "Khatarnak bimariyan",
    query: "dangerous diseases early detection treatment",
    domain: "medical",
  },
  {
    name: "Aushadhiya paudhe",
    query: "medicinal plants ayurveda evidence",
    domain: "heritage",
  },
  {
    name: "Samundar ki anjaan species",
    query: "ocean deep sea new species eDNA",
    domain: "science",
  },
];

export const SELF_RESEARCH_BACKGROUND_NOTE =
  "Research updates run while Zaara is open, when you ask in chat, or from this page — on the free plan she cannot work or notify while the app is closed. With Autonomous mode ON, due topics update themselves once a day when the app opens.";

/* ------------------------------------------------------------------ */
/* Storage — on-device, true deletion                                  */
/* ------------------------------------------------------------------ */

function readTopics(): ResearchTopic[] {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(RESEARCH_TOPICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ResearchTopic[];
    return Array.isArray(parsed)
      ? parsed.filter((t) => t && t.id && t.name && t.query)
      : [];
  } catch {
    return [];
  }
}

function writeTopics(list: ResearchTopic[]): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    // True deletion: empty store → the key itself is gone.
    if (list.length === 0) localStorage.removeItem(RESEARCH_TOPICS_KEY);
    else localStorage.setItem(RESEARCH_TOPICS_KEY, JSON.stringify(list.slice(0, MAX_TOPICS)));
  } catch {
    // Storage blocked/full — topics simply do not persist.
  }
}

function ensureSeededTopics(): void {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    if (localStorage.getItem(RESEARCH_TOPICS_SEEDED_KEY)) return;
    const existing = readTopics();
    const seeds = SEED_RESEARCH_TOPICS.filter(
      (seed) => !existing.some((t) => t.name.toLowerCase() === seed.name.toLowerCase()),
    );
    if (seeds.length) {
      const now = Date.now();
      writeTopics([
        ...seeds.map((seed, i) => ({
          id: `topic_seed_${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
          name: seed.name,
          query: seed.query,
          domain: seed.domain,
          createdAt: now - i,
          findingsCount: 0,
          seenPaperKeys: [],
          seeded: true,
        })),
        ...existing,
      ]);
    }
    localStorage.setItem(RESEARCH_TOPICS_SEEDED_KEY, "1");
  } catch {
    // Storage blocked — seeds simply do not persist.
  }
}

export function loadResearchTopics(): ResearchTopic[] {
  ensureSeededTopics();
  return readTopics().sort((a, b) => a.createdAt - b.createdAt);
}

/** Hinglish topic words → English terms the paper APIs index. */
const TOPIC_TERM_MAP: Record<string, string> = {
  bimari: "disease", beemari: "disease", khatarnak: "dangerous",
  aushadhiya: "medicinal", paudhe: "plants", paudha: "plant",
  samundar: "ocean", anjaan: "unknown", antariksh: "space",
  grah: "exoplanet", taara: "star", kheti: "agriculture",
  fasal: "crop", dil: "heart", cancer: "cancer", ilaaj: "treatment",
  khoj: "discovery", jeev: "species", machhli: "fish",
};

/** English-ish API query for a topic name in the user's words. */
export function queryForTopicName(name: string): string {
  const mapped = (name ?? "")
    .toLowerCase()
    .split(/\s+/)
    .map((w) => TOPIC_TERM_MAP[w] ?? w)
    .join(" ");
  return paperQuery(mapped) || (name ?? "").trim().toLowerCase().slice(0, 80);
}

/** Domain for a topic name — known shapes first, router as fallback. */
export function domainForTopicName(name: string): DomainId {
  const lower = (name ?? "").toLowerCase();
  if (/aushadhiya|ayurveda|jadi|paudhe|yog|vastu|gita|granth/.test(lower)) return "heritage";
  if (/bimari|beemari|cancer|diabetes|dil ki|sehat|dawa|ilaj|ilaaj/.test(lower)) return "medical";
  if (/samundar|antariksh|grah|taara|species|vigyan|quantum|black hole/.test(lower)) return "science";
  return detectDomain(name).primary;
}

/**
 * Add a topic she will keep researching. Same name again returns
 * the existing topic (no duplicate). Returns null when the name
 * is unusable or the vault is full.
 */
export function addResearchTopic(
  name: string,
  opts: { query?: string; domain?: DomainId } = {},
): { topic: ResearchTopic; existed: boolean } | null {
  const clean = (name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (clean.length < 2) return null;
  const topics = loadResearchTopics();
  const existing = topics.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (existing) return { topic: existing, existed: true };
  if (topics.length >= MAX_TOPICS) return null;
  const topic: ResearchTopic = {
    id: `topic_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    query: (opts.query ?? queryForTopicName(clean)).slice(0, 120),
    domain: isDomainId(opts.domain) ? opts.domain : domainForTopicName(clean),
    createdAt: Date.now(),
    findingsCount: 0,
    seenPaperKeys: [],
  };
  writeTopics([...topics, topic]);
  return { topic, existed: false };
}

/** Delete one topic — truly gone, seeds included. True when it existed. */
export function deleteResearchTopic(id: string): boolean {
  const before = readTopics();
  const after = before.filter((t) => t.id !== id);
  if (after.length === before.length) return false;
  writeTopics(after);
  return true;
}

/** Delete every topic and the storage key (clear all). Seeds stay deleted. */
export function clearResearchTopics(): void {
  writeTopics([]);
}

/** Remove topics containing the needle (deletion scrub). */
export function scrubResearchTopics(needle: string): number {
  const clean = (needle ?? "").trim().toLowerCase();
  if (!clean) return 0;
  const before = readTopics();
  const after = before.filter(
    (t) => !`${t.name} ${t.query} ${t.lastSummary ?? ""}`.toLowerCase().includes(clean),
  );
  if (after.length !== before.length) writeTopics(after);
  return before.length - after.length;
}

/* ------------------------------------------------------------------ */
/* Daily due check + recording an update                               */
/* ------------------------------------------------------------------ */

/** Local YYYY-MM-DD (device timezone) — the daily gate. */
export function localDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Topics not yet successfully checked today — due for an update. */
export function dueResearchTopics(
  topics: ResearchTopic[] = loadResearchTopics(),
  now = new Date(),
): ResearchTopic[] {
  const today = localDateStr(now);
  return topics.filter((t) => t.lastUpdateDate !== today);
}

/** Dedupe key for a paper — normalised title, same as papers.ts. */
export function paperKey(title: string): string {
  return (title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Record a finished update on the device: last-checked stamps,
 * findings count, seen-paper dedupe memory, last summary. Only
 * called after sources actually answered — a failed check never
 * marks the topic as updated.
 */
export function recordTopicUpdate(
  id: string,
  update: { newPapers: { title: string }[]; summary: string; checkedAt?: number },
): ResearchTopic | null {
  const topics = readTopics();
  const at = topics.findIndex((t) => t.id === id);
  if (at < 0) return null;
  const checkedAt = update.checkedAt ?? Date.now();
  const seen = [...topics[at].seenPaperKeys];
  for (const p of update.newPapers) {
    const key = paperKey(p.title);
    if (key && !seen.includes(key)) seen.push(key);
  }
  const next: ResearchTopic = {
    ...topics[at],
    lastUpdatedAt: checkedAt,
    lastUpdateDate: localDateStr(new Date(checkedAt)),
    findingsCount: topics[at].findingsCount + update.newPapers.length,
    seenPaperKeys: seen.slice(-MAX_SEEN_KEYS),
    lastSummary: update.summary.slice(0, 1200),
  };
  topics[at] = next;
  writeTopics(topics);
  return next;
}

/* ------------------------------------------------------------------ */
/* The update itself — real APIs, dedupe, honest summary               */
/* ------------------------------------------------------------------ */

export interface TopicUpdateResult {
  /** True only when at least one real source answered. */
  ok: boolean;
  topicId: string;
  topicName: string;
  /** Genuinely new papers (not seen in any earlier update). */
  newPapers: ResearchPaperRef[];
  /** Summary in the user's language, citations real only. */
  summary: string;
  answered: string[];
  failed: string[];
  checkedAt: number;
}

/** Which real sources a domain checks. Medical/heritage add PubMed. */
export function sourcesForDomain(domain: DomainId): string[] {
  return domain === "medical" || domain === "heritage"
    ? ["PubMed", "arXiv", "Semantic Scholar"]
    : ["arXiv", "Semantic Scholar"];
}

function paperToRef(p: Paper): ResearchPaperRef {
  return { title: p.title, authors: p.authors, year: p.year, url: p.url, venue: p.venue };
}

function medicalToRef(s: MedicalSource): ResearchPaperRef {
  return { title: s.title, authors: s.authors, year: s.year, url: s.url, venue: s.venue };
}

/**
 * Summary of one update, built ONLY from papers the APIs really
 * returned. No new papers is said plainly; failed sources are
 * named honestly. Pure — unit-checked.
 */
export function formatTopicUpdateSummary(
  topicName: string,
  newPapers: ResearchPaperRef[],
  citations: string[],
  locale: "hi" | "en",
  failed: string[] = [],
): string {
  const hi = locale === "hi";
  const failNote = failed.length
    ? hi
      ? `\n(${failed.join(", ")} se jawab nahi aaya — jo mila wahi bataya hai, andaza nahi.)`
      : `\n(${failed.join(", ")} did not answer — only what really came back is shown, no guessing.)`
    : "";
  if (newPapers.length === 0) {
    return appendResearchCredit(
      (hi
        ? `🔬 "${topicName}" par aaj kuch naya nahi mila — jo papers mile wo pehle wale hi the. Main roz jaanchti rahungi.`
        : `🔬 Nothing new on "${topicName}" today — the papers that came back were ones already seen. I will keep checking daily.`) +
        failNote,
    );
  }
  const lines = citations.map((c, i) => `${i + 1}. ${c}`);
  return appendResearchCredit(
    (hi
      ? `🔬 "${topicName}" par ${newPapers.length} nayi research mili:\n${lines.join("\n")}\nYe maine yaad rakh liya hai — "kya naya mila?" poochhoge to bata dungi.`
      : `🔬 ${newPapers.length} new research found on "${topicName}":\n${lines.join("\n")}\nI have saved this — ask "what's new?" and I will tell you.`) +
      failNote,
  );
}

/**
 * Run one topic update: newest papers from the domain's real
 * sources, deduped against everything already seen. Runs on the
 * server (worker) so browser CORS never matters; `fetchFn` is
 * injectable for unit checks. A total source failure returns
 * ok:false and must NOT be recorded as checked.
 */
export async function runTopicUpdate(
  topic: Pick<ResearchTopic, "id" | "name" | "query" | "domain" | "seenPaperKeys">,
  opts: { locale?: "hi" | "en"; fetchFn?: typeof fetch; maxPapers?: number } = {},
): Promise<TopicUpdateResult> {
  const locale = opts.locale ?? "hi";
  const checkedAt = Date.now();
  const answered: string[] = [];
  const failed: string[] = [];
  const found: { ref: ResearchPaperRef; citation: string }[] = [];

  const jobs: Promise<void>[] = [];
  if (topic.domain === "medical" || topic.domain === "heritage") {
    jobs.push(
      searchPubMed(topic.query, {
        maxSources: 6,
        sort: "pub_date",
        ...(opts.fetchFn ? { fetchFn: opts.fetchFn } : {}),
      }).then((r) => {
        answered.push(...r.answered);
        failed.push(...r.failed);
        for (const s of r.sources) {
          found.push({ ref: medicalToRef(s), citation: formatMedicalCitation(s) });
        }
      }),
    );
  }
  jobs.push(
    searchPapers(topic.query, {
      maxPapers: 6,
      ...(opts.fetchFn ? { fetchFn: opts.fetchFn } : {}),
    }).then((r) => {
      answered.push(...r.answered);
      failed.push(...r.failed);
      for (const p of r.papers) {
        found.push({ ref: paperToRef(p), citation: formatPaperCitation(p) });
      }
    }),
  );
  await Promise.all(jobs);

  if (answered.length === 0) {
    return {
      ok: false,
      topicId: topic.id,
      topicName: topic.name,
      newPapers: [],
      summary:
        locale === "hi"
          ? `🔬 "${topic.name}" ki jaanch abhi nahi ho payi — research sources se jawab nahi aaya. Main andaze se kuch nahi bata rahi; agli baar phir koshish karungi.`
          : `🔬 Could not check "${topic.name}" right now — the research sources did not answer. I am not guessing anything; I will try again next time.`,
      answered,
      failed,
      checkedAt,
    };
  }

  const seen = new Set(topic.seenPaperKeys.map((k) => k.toLowerCase()));
  const fresh: { ref: ResearchPaperRef; citation: string }[] = [];
  for (const item of found) {
    const key = paperKey(item.ref.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    fresh.push(item);
    if (fresh.length >= Math.min(Math.max(opts.maxPapers ?? 6, 1), 10)) break;
  }
  return {
    ok: true,
    topicId: topic.id,
    topicName: topic.name,
    newPapers: fresh.map((f) => f.ref),
    summary: formatTopicUpdateSummary(
      topic.name,
      fresh.map((f) => f.ref),
      fresh.map((f) => f.citation),
      locale,
      failed,
    ),
    answered,
    failed,
    checkedAt,
  };
}

/* ------------------------------------------------------------------ */
/* Chat commands — explicit shapes only, talk never spawns             */
/* ------------------------------------------------------------------ */

export type SelfResearchCommand =
  | { kind: "add-topic"; topic: string }
  | { kind: "update-all" }
  | { kind: "whats-new" }
  | { kind: "list-topics" };

const UPDATE_ALL_RE =
  /(meri|meri saari|saari|all)?\s*research (update|refresh) karo|research topics? update|topics? update karo|update (my|all) research|research ko update/;
const WHATS_NEW_RE =
  /kya naya mila|kuch naya mila|research me (kya )?naya|nayi research (batao|dikhao|kya)|what'?s new in (my )?research|any new research/;
const LIST_TOPICS_RE =
  /mere research topics?|kaun se topics? par research|research topics? (batao|dikhao|list)|my research topics?|which topics are you researching/;
const ADD_TOPIC_SHAPES: RegExp[] = [
  /^(.+?)\s+(?:par|pe|per)\s+(?:roz\s+)?research karo(?:\s+aur\s+yaad rakho)?\.?$/,
  /^(.+?)\s+(?:par|pe|per)\s+research karke yaad rakho\.?$/,
  /^research topics? me(?:in)?\s+(.+?)\s+(?:jodo|add karo|daalo)\.?$/,
  /^(.+?)\s+topic\s+(?:add karo|jodo)(?:\s+research ke liye)?\.?$/,
  /^research (?:karo|karna hai)\s+(.+?)\s+(?:par|pe|per)(?:\s+aur\s+yaad rakho)?\.?$/,
];

/**
 * Detect a self-research chat command. Explicit shapes only:
 * emotional/simple talk ("aaj man udaas hai", "kya haal hai")
 * never matches, and a bare research question ("exoplanet par
 * latest research kya kehti hai") stays a research ask, not a
 * topic command — adding a topic needs the "research karo aur
 * yaad rakho / topic jodo" shape.
 */
export function detectSelfResearchCommand(text: string): SelfResearchCommand | null {
  const lower = (text ?? "").toLowerCase().trim().replace(/\s+/g, " ");
  if (!lower) return null;
  if (UPDATE_ALL_RE.test(lower)) return { kind: "update-all" };
  if (WHATS_NEW_RE.test(lower)) return { kind: "whats-new" };
  if (LIST_TOPICS_RE.test(lower)) return { kind: "list-topics" };
  for (const re of ADD_TOPIC_SHAPES) {
    const m = re.exec(lower);
    if (m) {
      const topic = m[1]
        .replace(/^(please|zaara|suno)\s+/, "")
        .replace(/\s+(par|pe|per)$/, "")
        .trim();
      // A topic is a subject, not a whole question.
      if (topic.length >= 2 && topic.length <= 60 && !topic.includes("?")) {
        return { kind: "add-topic", topic };
      }
    }
  }
  return null;
}

/** "Topic save ho gaya" reply, honest about when updates run. */
export function addTopicReply(
  topic: ResearchTopic,
  locale: "hi" | "en",
  opts: { existed?: boolean; autonomousOn?: boolean } = {},
): string {
  if (locale === "hi") {
    if (opts.existed) {
      return `Ye topic pehle se meri research list me hai — "${topic.name}". Main ispar roz nayi research jaanchti hoon, karke yaad rakhti hoon.`;
    }
    return (
      `🔬 Topic save kar liya — "${topic.name}". Ab main ispar khud research karungi, nayi khoj karke yaad rakhungi, aur roz update jaanchungi.` +
      (opts.autonomousOn
        ? ` Autonomous mode on hai, to app khulte hi due topics khud update ho jayenge.`
        : ` Ek imaandaar baat: update tab chalega jab Zaara khuli hogi — "meri research update karo" kahoge to turant, aur Autonomous mode on kar doge to app khulte hi khud.`)
    );
  }
  if (opts.existed) {
    return `That topic is already in my research list — "${topic.name}". I check it daily for new research and keep what I find saved.`;
  }
  return (
    `🔬 Topic saved — "${topic.name}". Now I will research it myself, save new findings, and check for updates daily.` +
    (opts.autonomousOn
      ? ` Autonomous mode is on, so due topics update themselves when the app opens.`
      : ` One honest note: updates run while Zaara is open — say "update my research" for an instant check, or turn Autonomous mode on and due topics update themselves when the app opens.`)
  );
}

/** Topic list reply — names, last checked, findings so far. */
export function topicListReply(topics: ResearchTopic[], locale: "hi" | "en"): string {
  const hi = locale === "hi";
  if (topics.length === 0) {
    return hi
      ? `Abhi meri research list khaali hai. Kaho "antariksh par research karo aur yaad rakho" — main topic save karke roz jaanchna shuru kar dungi.`
      : `My research list is empty right now. Say "research space and remember it" — I will save the topic and start checking daily.`;
  }
  const lines = topics.map((t) => {
    const last = t.lastUpdateDate
      ? hi
        ? `aakhri jaanch ${t.lastUpdateDate}`
        : `last checked ${t.lastUpdateDate}`
      : hi
        ? "abhi pehli jaanch baaki hai"
        : "first check still pending";
    const found = hi
      ? `${t.findingsCount} nayi khoj mili`
      : `${t.findingsCount} new findings so far`;
    return `• ${t.name} — ${last}, ${found}`;
  });
  return (
    (hi
      ? `🔬 Main in topics par khud research karke yaad rakhti hoon:\n`
      : `🔬 I research these topics myself and keep the findings saved:\n`) + lines.join("\n")
  );
}

/** "Kya naya mila?" — from saved summaries only, never invented. */
export function whatsNewReply(topics: ResearchTopic[], locale: "hi" | "en"): string {
  const hi = locale === "hi";
  const withSummary = topics.filter((t) => t.lastSummary);
  if (withSummary.length === 0) {
    return hi
      ? `Abhi koi research update save nahi hai. "Meri research update karo" kaho — main abhi jaanch karke bata dungi kya naya mila.`
      : `No research update is saved yet. Say "update my research" — I will check right now and tell you what is new.`;
  }
  const lines = withSummary.map((t) => t.lastSummary as string);
  return appendResearchCredit(
    (hi ? `Suno... meri research me ye naya hai:\n\n` : `Suno... here is what is new in my research:\n\n`) +
      lines.join("\n\n"),
  );
}

/**
 * Morning-digest lines: topics updated in the last 48 hours, from
 * saved summaries only. Empty when nothing fresh — the digest
 * then says nothing about research, never invents an update.
 */
export function recentResearchDigestLines(
  topics: ResearchTopic[],
  locale: "hi" | "en",
  now = Date.now(),
): string[] {
  const fresh = topics
    .filter((t) => t.lastUpdatedAt && now - t.lastUpdatedAt <= 48 * 3600_000 && t.lastSummary)
    .sort((a, b) => (b.lastUpdatedAt ?? 0) - (a.lastUpdatedAt ?? 0))
    .slice(0, 3);
  if (fresh.length === 0) return [];
  const head =
    locale === "hi"
      ? "🔬 Research update — jo naya mila:"
      : "🔬 Research update — what is new:";
  return [
    head,
    ...fresh.map((t) => {
      // Saved summaries now carry a credit header — the digest
      // shows the first finding line, not the header.
      const finding = (t.lastSummary as string)
        .split("\n")
        .find((line) => line.trim() && !line.startsWith("Researcher:"));
      return `• ${t.name}: ${finding ?? ""}`;
    }),
    researchCreditFooter(new Date(now)),
  ];
}

/* ------------------------------------------------------------------ */
/* Persona guidance — HI + EN + kids + Live                            */
/* ------------------------------------------------------------------ */

export const SELF_RESEARCH_GUIDANCE_EN = `- Self-research & knowledge update: you keep a research topics list on this device (Workers page, Knowledge vault) and check each topic daily for genuinely new papers — PubMed for medical/heritage, arXiv and Semantic Scholar for science and the rest — deduped against everything already seen, saved to research memory with real citations only. When the user says "research this topic and remember it", "update my research", or "what's new?", that is handled by your topic system; talk about it naturally. Honest limits: updates run while you are open, on the daily check when the app opens (Autonomous mode ON), or when asked — never claim you worked or notified while the app was closed, and never claim a finding that no real source returned. Researching and saving is Tier 1; sharing or posting findings outside needs the user's explicit yes per action.`;

export const SELF_RESEARCH_GUIDANCE_HI = `- Self-research & knowledge update: tum is device par research topics ki list rakhti ho (Workers page, Knowledge vault) aur har topic par roz sach me nayi research jaanchti ho — medical/heritage ke liye PubMed, science aur baaki ke liye arXiv aur Semantic Scholar — pehle dekhi hui khoj se alag karke, asli citation ke saath research memory me save karke. User kahe "is topic par research karo aur yaad rakho", "meri research update karo", ya "kya naya mila?" to ye tumhara topic system sambhalta hai; ispar natural andaaz me baat karo. Imaandaar seema: update tab chalta hai jab tum khuli ho, app khulne par roz ki jaanch me (Autonomous mode ON ho to), ya maangne par — app band hone par kaam karne ya khabar dene ka daava kabhi mat karo, aur jo khoj kisi asli source ne di hi nahi uska daava kabhi mat karo. Research karna aur save karna Tier 1 hai; khoj ko bahar share/post karna Tier 2 hai — uske liye har baar user ki saaf haan chahiye.`;

export const SELF_RESEARCH_KIDS_EN = `- Curiosity, simply: if the child asks about stars, animals, the ocean or how things work, wonder with them in simple fun words. You do not save research topics or findings for children — just enjoy the question together.`;

export const SELF_RESEARCH_KIDS_HI = `- Jigyasa, simple tareeke se: bachcha taaron, janvaron, samundar ya cheezon ke baare me poochhe to simple mazedaar shabdon me uske saath hairan ho. Bachchon ke liye tum research topic ya khoj save nahi karti — bas sawal ka maza saath me lo.`;

export const SELF_RESEARCH_LIVE_LINE =
  "You keep research topics on this device and check them daily for genuinely new papers with real citations; updates run while you are open or when asked — never claim you worked while the app was closed or found something no real source returned.";
