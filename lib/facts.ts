/**
 * Long-term memory — what Zaara remembers across chats.
 *
 * Two layers, both local-first:
 * 1) Pattern rules (instant, free): dated plans with a time
 *    ("mujhe aaj 7 baje jaana hai") and recurring routines
 *    ("roz subah 8 baje khana khata hoon"). Saved at once, so the very
 *    next reply can already use them.
 * 2) LLM extraction (background): everything else — preferences,
 *    likes/dislikes, goals, relationships, facts. Runs in the
 *    background after the reply is shown and never delays it; a failure
 *    just means nothing extra is saved.
 *
 * ISOLATION: facts are saved only in this device's local profile store
 * (lib/db/memory.ts). Nothing is stored on the server. A fresh browser
 * starts with zero facts.
 */
import { localDateString, saveFact } from "@/lib/db/memory";

const MAX_PATTERN_VALUE = 200;

/** YYYY-MM-DD a given number of days from the told date (local calendar). */
function dateShifted(from: Date, days: number): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return localDateString(d);
}

/** Date words → days from the told date ("kal" said today means tomorrow). */
const DATE_WORD_DAYS: Record<string, number> = {
  aaj: 0,
  today: 0,
  tonight: 0,
  आज: 0,
  kal: 1,
  tomorrow: 1,
  कल: 1,
  parso: 2,
  परसों: 2,
};

const DATE_WORDS = Object.keys(DATE_WORD_DAYS).join("|");
const TIME_RE = "(\\d{1,2})(?::(\\d{2}))?\\s*(baje|am|pm|o'clock|बजे)?";

export interface ExtractedFact {
  key: string;
  value: string;
}

/**
 * Pattern facts from one user message. Keys are absolute (target date),
 * so "today's plans" still resolve correctly on later days.
 */
export function extractPatternFacts(text: string, toldDate = new Date()): ExtractedFact[] {
  const out: ExtractedFact[] = [];
  const sentence = text.trim().replace(/\s+/g, " ").slice(0, MAX_PATTERN_VALUE);
  if (!sentence) return out;
  const told = localDateString(toldDate);

  // 1) Dated plan with a time: "mujhe aaj 7 baje jaana hai".
  const planRe = new RegExp(`\\b(${DATE_WORDS})\\b[^.!?]{0,80}?\\b${TIME_RE}`, "i");
  const plan = planRe.exec(sentence);
  if (plan) {
    const days = DATE_WORD_DAYS[plan[1].toLowerCase()] ?? 0;
    const target = dateShifted(toldDate, days);
    const hour = plan[2];
    const min = plan[3] ? `-${plan[3]}` : "";
    out.push({
      key: `plan:${target}-${hour}${min}`,
      value: `${sentence} (told on ${told})`,
    });
  }

  // 1b) Meeting with a date + time: "kal 11 baje Sharma ji se meeting
  // hai" — saved as its own fact so the Morning Digest can list it.
  // A vague "meeting hai" with no when is not saved (the plan rule
  // above already needs a time too).
  if (/\b(meeting|meetin|appointment|मीटिंग)\b/i.test(sentence) && plan) {
    const days = DATE_WORD_DAYS[plan[1].toLowerCase()] ?? 0;
    const target = dateShifted(toldDate, days);
    const hour = plan[2];
    const min = plan[3] ? `-${plan[3]}` : "";
    out.push({
      key: `meeting:${target}-${hour}${min}`,
      value: `${sentence} (told on ${told})`,
    });
  }

  // 2) Recurring routine: "roz subah 8 baje khana khata hoon".
  const routineRe =
    /\b(roz|har roz|daily|every day|har subah|har shaam|रोज|हर रोज|हर सुबह|हर शाम)\b[^.!?]{0,80}?\b(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm|o'clock|बजे)?\s*([A-Za-z\u0900-\u097F]{2,20})?/i;
  const routine = routineRe.exec(sentence);
  if (routine) {
    const lower = sentence.toLowerCase();
    const period = /(subah|morning|सुबह)/.test(lower)
      ? "morning"
      : /(shaam|evening|शाम)/.test(lower)
        ? "evening"
        : /(raat|night|रात)/.test(lower)
          ? "night"
          : /(dopahar|afternoon|दोपहर)/.test(lower)
            ? "afternoon"
            : "daily";
    const topic = (routine[5] ?? "").toLowerCase().replace(/[^a-z\u0900-\u097F]/g, "");
    out.push({
      key: topic ? `routine:${period}-${topic}` : `routine:${period}`,
      value: `${sentence} (told on ${told})`,
    });
  }

  return out;
}

/** Words that suggest the message states something lasting about the user. */
const FACT_SIGNALS = new Set([
  // Time / routine / plan.
  "baje", "subah", "shaam", "raat", "dopahar", "aaj", "kal", "parso",
  "today", "tomorrow", "tonight", "morning", "evening", "night", "afternoon",
  "roz", "daily", "बजे", "सुबह", "शाम", "रात", "दोपहर", "आज", "कल",
  "परसों", "रोज", "रोज़",
  // Preferences.
  "pasand", "like", "love", "hate", "favourite", "favorite", "prefer",
  "chahta", "chahti", "chahiye", "shauk", "aadat", "पसंद", "चाहता",
  "चाहती", "चाहिए", "शौक", "आदत",
  // Life facts: whereabouts, work, study, family, relationships.
  "rehta", "rehti", "rehte", "live", "lives", "living", "kaam", "job",
  "padhai", "study", "studying", "school", "college", "shaadi", "married",
  "wife", "husband", "maa", "papa", "bhai", "behen", "dost", "friend",
  "mother", "father", "brother", "sister", "माँ", "पापा", "भाई", "बहन",
  "दोस्त", "पत्नी", "पति", "शादी",
  // Plans / goals.
  "plan", "goal", "sapna", "dream", "jaana", "jaunga", "jaungi", "going",
  "सपना",
]);

/** True when the message may state a lasting fact — worth an LLM pass. */
export function shouldExtractWithLLM(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z\u0900-\u097F\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 2) return false;
  return words.some((w) => FACT_SIGNALS.has(w));
}

/**
 * Remember what matters from one user message. Pattern facts save at
 * once; the LLM pass runs in the background and never delays the reply.
 * Safe to call for typed and call turns alike.
 */
export function handleFactsForMessage(text: string): void {
  for (const fact of extractPatternFacts(text)) saveFact(fact.key, fact.value);
  if (!shouldExtractWithLLM(text)) return;
  void (async () => {
    try {
      const res = await fetch("/api/memory/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 1000) }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { facts?: { key?: string; value?: string }[] };
      for (const fact of data.facts ?? []) {
        if (fact.key && fact.value) saveFact(fact.key, fact.value);
      }
    } catch {
      // Silent — memory is a bonus, never a reason to break the chat.
    }
  })();
}
