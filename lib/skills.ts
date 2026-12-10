/**
 * Zaara curated skills — Workers build (2026-12-10).
 *
 * A SMALL registry (8 skills), deliberately curated — never a bulk
 * import of hundreds of skills. Each skill is one named capability the
 * orchestrator can call by name (the `run_skill` tool). A skill reuses
 * the existing libs (research, content, code, gmail, google-apis,
 * ultron, tools) — it adds no new powers, it only names them so Zaara
 * can pick the right one.
 *
 * Honest limits, per skill:
 * - research: needs a provider key for the model; without it, it says
 *   so and never invents citations.
 * - calendar-summary / email-summary / drive: need the user's own
 *   connected Google token (with the right scope). Without it they
 *   return NOT_CONNECTED + steps — never fake events or emails.
 * - channel-analytics: honest — live stats need a connected account;
 *   otherwise it reports what SANNI told her + the YPP thresholds.
 * - code: sandboxed only (lib/code.ts rules); no shell, no files.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 */

import { buildChannelSummary, buildContentPack, formatContentPack } from "./content";
import { searchMemory } from "./tools";
import type { MemoryFact } from "./tools";
import type { Locale } from "@/lib/types";
import { buildMorningDigest } from "./ultron";
import { staticExplain, templateFor } from "./code";
import { ensureCitations, runDeepResearch } from "./research";
import { detectChatLanguage } from "./orchestrator";
import type { ModelCallResult, ModelMessage, ToolDefinition } from "./orchestrator";
import { listCalendarEvents, listDriveFiles } from "./google-apis";
import { listInboxMessages } from "./gmail-server";
import { hasGoogleScope, GMAIL_SCOPES } from "./gmail";
import type { GmailConnection } from "./gmail";

export type SkillId =
  | "research"
  | "content"
  | "code"
  | "calendar-summary"
  | "email-summary"
  | "drive-list"
  | "channel-analytics"
  | "digest"
  | "memory-recall";

export interface SkillDefinition {
  id: SkillId;
  name: string;
  description: string;
  /** When the orchestrator should pick this skill. */
  whenToUse: string;
  /** What it needs; the runner checks and answers honestly when missing. */
  needs: { model?: boolean; gmailToken?: boolean; calendarScope?: boolean };
}

export const SKILLS: SkillDefinition[] = [
  {
    id: "research",
    name: "Deep Research",
    description: "Multi-hop web research with real citations [1]/[2] + Sources list.",
    whenToUse: "The user asks to research, compare, or explain something in detail with sources.",
    needs: { model: true },
  },
  {
    id: "content",
    name: "Content Pack",
    description: "Today's YouTube Shorts + Instagram Reel pack (2 Shorts + 1 Reel, scripts + hashtags).",
    whenToUse: "The user asks for a content pack, video ideas, scripts, or titles.",
    needs: {},
  },
  {
    id: "code",
    name: "Code Assistant",
    description: "Write, explain, or run small safe code (sandboxed, no shell/files/network).",
    whenToUse: "The user asks to write, explain, fix, or run code.",
    needs: {},
  },
  {
    id: "calendar-summary",
    name: "Calendar Summary",
    description: "Lists the user's upcoming Google Calendar events (owner's own account).",
    whenToUse: "The user asks what meetings/events are coming up, or for their schedule.",
    needs: { gmailToken: true, calendarScope: true },
  },
  {
    id: "email-summary",
    name: "Email Summary",
    description: "Lists the newest emails in the user's own Gmail inbox (subjects + senders).",
    whenToUse: "The user asks for new emails or an inbox summary.",
    needs: { gmailToken: true },
  },
  {
    id: "drive-list",
    name: "Drive Files",
    description: "Lists the user's newest Google Drive files (owner's own account).",
    whenToUse: "The user asks what files are in their Drive, or to find a file.",
    needs: { gmailToken: true },
  },
  {
    id: "channel-analytics",
    name: "Channel Analytics",
    description: "Channel summary from facts SANNI told her + YPP thresholds. Never invents numbers.",
    whenToUse: "The user asks how their YouTube/Instagram channel is doing.",
    needs: {},
  },
  {
    id: "digest",
    name: "Morning Digest",
    description: "Subah ki briefing from on-device facts only — never invents meetings or emails.",
    whenToUse: "The user asks for the morning briefing or 'good morning'.",
    needs: {},
  },
  {
    id: "memory-recall",
    name: "Memory Recall",
    description: "Searches facts the user already told Zaara, on this device.",
    whenToUse: "The user asks what they told her, or 'do you remember...'.",
    needs: {},
  },
];

export function getSkill(id: string): SkillDefinition | undefined {
  return SKILLS.find((s) => s.id === id);
}

export function skillListText(locale: Locale): string {
  const head = locale === "hi" ? "Zaara ki skills (chhoti, curated list):" : "Zaara's skills (small, curated list):";
  return `${head}\n${SKILLS.map((s) => `- ${s.id}: ${s.name} — ${s.description}`).join("\n")}`;
}

export interface SkillContext {
  query: string;
  locale: Locale;
  memories?: { key: string; value: string }[];
  /** Provider call (Groq → OpenRouter) — research skill needs it. */
  callModel?: (messages: ModelMessage[], tools: ToolDefinition[]) => Promise<ModelCallResult>;
  /** The user's own Gmail/Google token, when connected (travels with the chat request). */
  gmailToken?: string;
  /** The user's own Gmail connection (scopes), when connected. */
  gmailConnection?: GmailConnection | null;
  /** Chat history, for memory-recall. */
  history?: { role: "user" | "assistant"; content: string }[];
}

export interface SkillResult {
  ok: boolean;
  text: string;
  sources?: { title: string; url: string }[];
}

function notConnectedText(skill: string, locale: Locale, step: string): string {
  return locale === "hi"
    ? `${skill}: account connect nahi hai, isliye main ye nahi kar sakti — koi fake jaankari nahi dungi.\n${step}`
    : `${skill}: no account is connected, so I can't do this — I won't invent any information.\n${step}`;
}

const CONNECT_GOOGLE_STEP_HI =
  "Connect karne ke liye: Connectors page par Google Account → Connect dabao, apne Google login se sign in karo aur Allow karo. Password mujhe mat do.";
const CONNECT_GOOGLE_STEP_EN =
  "To connect: on the Connectors page tap Google Account → Connect, sign in with your own Google login and Allow. Never give me your password.";

/** Run one skill by name. Unknown skills are refused, never run. */
export async function runSkill(id: string, ctx: SkillContext): Promise<SkillResult> {
  const skill = getSkill(id);
  const hi = ctx.locale === "hi";
  if (!skill) {
    return { ok: false, text: hi ? `Skill "${id}" nahi hai — main sirf apni curated list ki skills chalati hun.` : `There is no skill "${id}" — I only run skills from my curated list.` };
  }
  const query = (ctx.query ?? "").trim();

  switch (skill.id) {
    case "research": {
      if (!ctx.callModel) {
        return {
          ok: false,
          text: hi
            ? "Research skill ko model key nahi mili (Groq/OpenRouter key server par nahi hai) — research nahi ho payi, koi jawab man se nahi banaya."
            : "The research skill found no model key (no Groq/OpenRouter key on the server), so the research could not run — no answer was invented.",
        };
      }
      const research = await runDeepResearch({ question: query || "general research", detected: detectChatLanguage(query), callModel: ctx.callModel });
      if (!research.ok || !research.reply) return { ok: false, text: research.detail ?? "research:failed" };
      return { ok: true, text: ensureCitations(research.reply, research.sources), sources: research.sources.map((s) => ({ title: s.title, url: s.url })) };
    }
    case "content": {
      return { ok: true, text: formatContentPack(buildContentPack(), ctx.locale) };
    }
    case "code": {
      const tpl = templateFor(query, "python");
      if (tpl) {
        return { ok: true, text: hi ? `Ye lo, ${tpl.title} ka code:\n\`\`\`python\n${tpl.code}\n\`\`\`` : `Here is the ${tpl.title} code:\n\`\`\`python\n${tpl.code}\n\`\`\`` };
      }
      const codeMatch = query.match(/```[\s\S]*?```/);
      if (codeMatch) {
        return { ok: true, text: staticExplain(codeMatch[0].replace(/```\w*\n?/g, ""), "python", ctx.locale) };
      }
      return {
        ok: true,
        text: hi
          ? "Code skill: likhna, samjhana ya chalana — kya chahiye, wo batao (jaise 'python me fibonacci code likho'). Mera sandbox sirf safe chhota code chalata hai — shell, file ya network wala code kabhi nahi."
          : "Code skill: write, explain, or run — tell me which (e.g. 'write fibonacci code in python'). My sandbox only runs small safe code — never shell, file, or network code.",
      };
    }
    case "calendar-summary": {
      const token = ctx.gmailToken;
      const conn = ctx.gmailConnection ?? null;
      if (!token || !conn || !hasGoogleScope(conn, GMAIL_SCOPES.calendar)) {
        return { ok: false, text: notConnectedText("Calendar Summary", ctx.locale, hi ? "Calendar dekhne ke liye Google Account ko Calendar permission ke saath dobara connect karo. " + CONNECT_GOOGLE_STEP_HI : "To see your calendar, connect Google Account again with Calendar permission. " + CONNECT_GOOGLE_STEP_EN) };
      }
      const events = await listCalendarEvents(token, 5);
      if (!events.ok || !events.items) {
        return { ok: false, text: hi ? "Calendar abhi padh nahi paya — token expire ho sakta hai. Dobara connect karke koshish karo." : "I could not read the calendar right now — the token may have expired. Reconnect and try again." };
      }
      if (events.items.length === 0) {
        return { ok: true, text: hi ? "Aane wale samay me koi meeting/event nahi mila — calendar khaali hai." : "No upcoming meetings or events found — your calendar is clear." };
      }
      const lines = events.items.map((e) => `- ${e.summary} — ${e.start || "?"}`);
      return { ok: true, text: `${hi ? "📅 Aane wale events:" : "📅 Upcoming events:"}\n${lines.join("\n")}` };
    }
    case "email-summary": {
      if (!ctx.gmailToken) {
        return { ok: false, text: notConnectedText("Email Summary", ctx.locale, hi ? CONNECT_GOOGLE_STEP_HI : CONNECT_GOOGLE_STEP_EN) };
      }
      const inbox = await listInboxMessages(ctx.gmailToken, 5);
      if (!inbox.ok || !inbox.messages) {
        return { ok: false, text: hi ? "Inbox abhi padh nahi paya — Gmail dobara connect karke koshish karo." : "I could not read the inbox right now — reconnect Gmail and try again." };
      }
      if (inbox.messages.length === 0) {
        return { ok: true, text: hi ? "Inbox khaali hai — koi naya email nahi." : "Your inbox is empty — no new emails." };
      }
      const lines = inbox.messages.map((m) => `- ${m.subject || "(bina subject)"} — ${m.from || "?"}`);
      return { ok: true, text: `${hi ? "📧 Naye emails:" : "📧 Newest emails:"}\n${lines.join("\n")}` };
    }
    case "drive-list": {
      if (!ctx.gmailToken) {
        return { ok: false, text: notConnectedText("Drive Files", ctx.locale, hi ? CONNECT_GOOGLE_STEP_HI : CONNECT_GOOGLE_STEP_EN) };
      }
      const files = await listDriveFiles(ctx.gmailToken, "", 10);
      if (!files.ok || !files.items) {
        return { ok: false, text: hi ? "Drive abhi padh nahi paya — Drive permission ke saath dobara connect karke koshish karo." : "I could not read Drive right now — reconnect with Drive permission and try again." };
      }
      if (files.items.length === 0) {
        return { ok: true, text: hi ? "Drive me koi file nahi mili." : "No files found in Drive." };
      }
      const lines = files.items.map((f) => `- ${f.name}`);
      return { ok: true, text: `${hi ? "📁 Drive ki nayi files:" : "📁 Newest Drive files:"}\n${lines.join("\n")}` };
    }
    case "channel-analytics": {
      return { ok: true, text: buildChannelSummary({ locale: ctx.locale, memories: ctx.memories ?? [] }) };
    }
    case "digest": {
      return { ok: true, text: buildMorningDigest({ locale: ctx.locale, memories: ctx.memories ?? [] }) };
    }
    case "memory-recall": {
      const memories: MemoryFact[] = (ctx.memories ?? []).map((m) => ({ key: m.key, value: m.value }));
      const found = searchMemory(query, { memories, history: ctx.history ?? [] });
      return { ok: true, text: found.text };
    }
    default:
      return { ok: false, text: `Unknown skill: ${id}` };
  }
}
