/**
 * Rolling Summary Buffer (audit fix 2026-12-14).
 *
 * The chat route sends only the last CHAT_CONFIG.maxMessagesSent
 * messages to the model (token cost + latency). Before this, a
 * fact stated early — an error code, a name, a number — simply
 * vanished once it slid out of that window.
 *
 * This buffer is deterministic and extractive: no extra model
 * call, no invented fact. From the messages OUTSIDE the recent
 * window it keeps, in the user's own words, the identifiers and
 * stated facts most likely to be asked about later, plus the
 * topics touched. The result is injected into this one request's
 * system prompt only; nothing is stored on a server. Kids mode
 * does not use it (no memory injection for a child, same rule as
 * the persona block). True deletion is untouched: delete the
 * chat and its messages — and therefore this summary — are gone.
 */

export interface SummaryMessage {
  role: string;
  content: string;
}

const MAX_SUMMARY_CHARS = 900;
const MAX_FACTS = 10;

/** Identifiers worth keeping verbatim: error codes, IDs, versions. */
const IDENTIFIER_RE =
  /\b(?:error(?:\s*code)?|code|id|otp|pin|version|model|order|ticket|roll(?:\s*no)?)\s*[:#-]?\s*[A-Za-z0-9][A-Za-z0-9_-]{2,}\b|\b[A-Z]{2,}[-_]\d[A-Za-z0-9_-]*\b|\b[A-Za-z]{1,4}\d{3,}[A-Za-z0-9_-]*\b|\b(?:error|gateway|timeout|api)[^0-9]{0,20}\d{3}\b|\b\d{3}\s*(?:gateway|timeout|error)\b/gi;

/** Stated facts: remember-this, my name/age/city, numbers with units. */
const FACT_RE =
  /(yaad rakho|remember|mera naam|my name is|meri umar|my age|main [^,.]{2,30} se hoon|i am from|error code|code hai|code is)/i;

function clean(text: string): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  const t = clean(text);
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Summary of everything before the recent window, or "" when the
 * whole conversation already fits in the window. `windowSize`
 * must match what the route actually sends as history.
 */
export function buildRollingSummary(
  messages: SummaryMessage[],
  windowSize: number,
): string {
  const all = (messages ?? []).filter((m) => m && clean(m.content));
  if (windowSize <= 0 || all.length <= windowSize) return "";
  const older = all.slice(0, all.length - windowSize);
  const olderUser = older.filter((m) => m.role === "user");
  if (!olderUser.length) return "";

  const facts: string[] = [];
  const seen = new Set<string>();
  const push = (fact: string) => {
    const f = clip(fact, 140);
    const key = f.toLowerCase();
    if (f && !seen.has(key) && facts.length < MAX_FACTS) {
      seen.add(key);
      facts.push(f);
    }
  };

  for (const m of olderUser) {
    const text = clean(m.content);
    const ids = text.match(IDENTIFIER_RE) ?? [];
    // A message carrying an identifier or a stated fact is kept
    // in the user's own words (clipped), never paraphrased.
    if (ids.length || FACT_RE.test(text)) push(text);
  }
  // Topics: one short line per older user message, so "kitne
  // topics par baat hui" can be answered from the summary alone
  // (memory-test failure 2026-12-14: early topics + Error 504
  // were forgotten once they slid out of the window).
  for (const m of olderUser.slice(0, 8)) {
    push(`Earlier user topic: ${clip(m.content, 90)}`);
  }

  const body = facts.map((f) => `- ${f}`).join("\n");
  const block =
    `Earlier in this same conversation (rolling summary of ${older.length} older messages outside the recent window — these are the user's own earlier words; keep identifiers/codes exactly as written, and if the user asks about them, answer from here instead of saying you forgot):\n${body}`;
  return block.length <= MAX_SUMMARY_CHARS
    ? block
    : `${block.slice(0, MAX_SUMMARY_CHARS - 1).trimEnd()}…`;
}
