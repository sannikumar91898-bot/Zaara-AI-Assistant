/**
 * Zaara orchestrator — Step 1 (OpenJarvis OrchestratorAgent pattern,
 * re-implemented in TypeScript on Groq).
 *
 * - Multi-turn function-calling loop, max 10 turns, then it stops
 *   gracefully with a final no-tool answer (never an infinite loop).
 * - Simple chat (greetings, short talk) takes a 1-turn simple path to
 *   save tokens; only questions that need a tool take the loop.
 * - Language-agnostic: the reply language is detected from the user's
 *   own words (script + common words), for 100+ languages in principle
 *   — it is NOT hard-coded to Hindi/English. The UI locale stays
 *   hi/en only; this detection is for chat replies only.
 * - No shell, no file writes, no payments, no voice cloning. Tools
 *   live in lib/tools.ts. This file has no "@/..." imports, so it can
 *   be type-checked on its own.
 */

import { calculate, openPage, searchMemory, stockInfo, think, webSearch, youtubeSearch } from "./tools";
import { needsWebSearch } from "./search";

export { needsWebSearch };
import type { MemoryFact, OpenPageResult } from "./tools";
import { detectOpenPageIntent, type PagePreview } from "./browse";
import { runSkill } from "./skills";
import type { GmailConnection } from "./gmail";

/* ------------------------------------------------------------------ */
/* Language detection — script first, then common words                */
/* ------------------------------------------------------------------ */

export interface DetectedLanguage {
  /** BCP-47-ish code: "hi", "hi-roman", "en", "bn", "ta", ... */
  code: string;
  /** Human-readable name, e.g. "Hindi (Devanagari)". */
  name: string;
  /** "devanagari" | "latin" | "bengali" | "arabic" | ... */
  script: string;
  /** "high" when a script decides it, "medium" for word lists, "low" for the English fallback. */
  confidence: "high" | "medium" | "low";
}

interface ScriptRange {
  re: RegExp;
  code: string;
  name: string;
  script: string;
}

/**
 * Script detection covers the major writing systems. Devanagari is
 * shared by Hindi, Marathi and Nepali — a small Marathi word list
 * below disambiguates it; otherwise it defaults to Hindi.
 * This does not claim 250 languages: anything it cannot recognise
 * falls back to English ("low" confidence) and the model is still
 * told to mirror the user's language from their own words.
 */
const SCRIPT_RANGES: ScriptRange[] = [
  { re: /[\u0900-\u097F]/, code: "hi", name: "Hindi (Devanagari)", script: "devanagari" },
  { re: /[\u0980-\u09FF]/, code: "bn", name: "Bengali", script: "bengali" },
  { re: /[\u0B80-\u0BFF]/, code: "ta", name: "Tamil", script: "tamil" },
  { re: /[\u0C00-\u0C7F]/, code: "te", name: "Telugu", script: "telugu" },
  { re: /[\u0A80-\u0AFF]/, code: "gu", name: "Gujarati", script: "gujarati" },
  { re: /[\u0A00-\u0A7F]/, code: "pa", name: "Punjabi (Gurmukhi)", script: "gurmukhi" },
  { re: /[\u0D00-\u0D7F]/, code: "ml", name: "Malayalam", script: "malayalam" },
  { re: /[\u0C80-\u0CFF]/, code: "kn", name: "Kannada", script: "kannada" },
  { re: /[\u0B00-\u0B7F]/, code: "or", name: "Odia", script: "odia" },
  { re: /[\u0600-\u06FF]/, code: "ar", name: "Arabic", script: "arabic" },
  { re: /[\u0590-\u05FF]/, code: "he", name: "Hebrew", script: "hebrew" },
  { re: /[\u0400-\u04FF]/, code: "ru", name: "Russian (Cyrillic)", script: "cyrillic" },
  { re: /[\u0370-\u03FF]/, code: "el", name: "Greek", script: "greek" },
  { re: /[\u4E00-\u9FFF]/, code: "zh", name: "Chinese", script: "han" },
  { re: /[\u3040-\u309F\u30A0-\u30FF]/, code: "ja", name: "Japanese", script: "japanese" },
  { re: /[\uAC00-\uD7AF]/, code: "ko", name: "Korean", script: "hangul" },
  { re: /[\u0E00-\u0E7F]/, code: "th", name: "Thai", script: "thai" },
  { re: /[\u10A0-\u10FF]/, code: "ka", name: "Georgian", script: "georgian" },
  { re: /[\u1780-\u17FF]/, code: "km", name: "Khmer", script: "khmer" },
  { re: /[\u1000-\u109F]/, code: "my", name: "Burmese", script: "myanmar" },
  { re: /[\u0E80-\u0EFF]/, code: "lo", name: "Lao", script: "lao" },
  { re: /[\u1800-\u18AF]/, code: "mn", name: "Mongolian", script: "mongolian" },
  { re: /[\u1200-\u137F]/, code: "am", name: "Amharic", script: "ethiopic" },
];

/** Devanagari words that mark Marathi (not Hindi) and Nepali. */
const MARATHI_WORDS = new Set([
  "आहे", "नाही", "मला", "तुला", "काय", "कसा", "कशी", "माझा", "माझी", "तुझा", "करतो", "करते",
]);
const NEPALI_WORDS = new Set(["हो", "छ", "तपाईं", "मलाई", "कस्तो", "गर्नुहोस्"]);

/** Common words, Roman script — one small list per language. */
const ROMAN_WORD_LISTS: { code: string; name: string; words: string[] }[] = [
  {
    code: "hi-roman",
    name: "Hinglish (Hindi in Roman letters)",
    words: [
      "tum", "tumhe", "tumhara", "aap", "main", "mera", "meri", "mujhe", "kya", "kaise",
      "kaisi", "kab", "kahan", "kyun", "kaun", "batao", "karo", "hai", "hain", "nahi",
      "matlab", "achha", "theek", "chahiye", "yaar", "sunao", "aaj", "kal", "abhi",
      "bahut", "thoda", "zaroor", "samjhao", "madad",
    ],
  },
  {
    code: "es",
    name: "Spanish",
    words: ["hola", "gracias", "por", "favor", "como", "estas", "que", "una", "los", "las", "con", "para", "muy", "bien", "quiero", "tengo"],
  },
  {
    code: "fr",
    name: "French",
    words: ["bonjour", "merci", "comment", "vous", "avec", "pour", "dans", "être", "veux", "suis", "très", "aussi", "peut"],
  },
  {
    code: "de",
    name: "German",
    words: ["hallo", "danke", "bitte", "wie", "geht", "und", "ich", "bin", "nicht", "mit", "für", "sehr", "kann"],
  },
  {
    code: "pt",
    name: "Portuguese",
    words: ["olá", "obrigado", "como", "você", "por", "favor", "muito", "quero", "estou", "para", "também"],
  },
  {
    code: "it",
    name: "Italian",
    words: ["ciao", "grazie", "come", "stai", "per", "favore", "molto", "voglio", "sono", "anche", "bene"],
  },
  {
    code: "nl",
    name: "Dutch",
    words: ["hallo", "dank", "graag", "hoe", "gaat", "met", "niet", "voor", "heel", "ben", "wil"],
  },
  {
    code: "tr",
    name: "Turkish",
    words: ["merhaba", "teşekkür", "nasıl", "lütfen", "çok", "ben", "sen", "için", "değil", "var"],
  },
  {
    code: "id",
    name: "Indonesian",
    words: ["halo", "terima", "kasih", "apa", "kabar", "saya", "kamu", "tidak", "dengan", "sangat", "mau"],
  },
  {
    code: "vi",
    name: "Vietnamese",
    words: ["xin", "chào", "cảm", "ơn", "bạn", "tôi", "không", "là", "của", "rất", "muốn"],
  },
  {
    code: "ms",
    name: "Malay",
    words: ["selamat", "terima", "kasih", "apa", "khabar", "saya", "awak", "tidak", "dengan", "sangat"],
  },
  {
    code: "tl",
    name: "Tagalog",
    words: ["kumusta", "salamat", "ako", "ikaw", "hindi", "ano", "mabuti", "gusto", "saan", "kailan"],
  },
  {
    code: "sw",
    name: "Swahili",
    words: ["jambo", "habari", "asante", "mimi", "wewe", "sana", "nzuri", "tafadhali", "ndiyo"],
  },
  {
    code: "bho-roman",
    name: "Bhojpuri (Roman letters)",
    words: ["ka", "hal", "ba", "hau", "raua", "tohar", "hamar", "kaise", "bani", "kaha", "jata", "aail", "khaile", "bhaiya", "dhanyabad"],
  },
  {
    code: "ur-roman",
    name: "Urdu (Roman letters)",
    words: ["aap", "mujhe", "kya", "kaise", "shukriya", "meherbani", "aapka", "kahan", "kab", "kyun", "acha", "theek"],
  },
  {
    code: "bn-roman",
    name: "Bengali (Roman letters)",
    words: ["ami", "tumi", "kemon", "acho", "ki", "koro", "bhalo", "dhonnobad", "kothay", "kokhon"],
  },
  {
    code: "ta-roman",
    name: "Tamil (Roman letters)",
    words: ["nee", "naan", "eppadi", "irukke", "enna", "nandri", "romba", "enga", "eppo", "sollu"],
  },
  {
    code: "te-roman",
    name: "Telugu (Roman letters)",
    words: ["nenu", "nuvvu", "ela", "unnaru", "enti", "dhanyavadalu", "chala", "ekkada", "eppudu", "cheppu"],
  },
];

/**
 * Detect the reply language from the user's own words.
 * Script wins first (Devanagari, Bengali, Tamil, Arabic, ...), then
 * Roman-script word lists. Unknown text falls back to English with
 * low confidence — the model is still told to mirror the user's words.
 */
export function detectChatLanguage(text: string): DetectedLanguage {
  const clean = (text ?? "").trim();
  if (!clean) return { code: "en", name: "English", script: "latin", confidence: "low" };

  // 1) Script: count letters per script range, the majority wins.
  let best: ScriptRange | null = null;
  let bestCount = 0;
  for (const range of SCRIPT_RANGES) {
    const count = (clean.match(new RegExp(range.re.source, "g")) ?? []).length;
    if (count > bestCount) {
      bestCount = count;
      best = range;
    }
  }
  const letters = (clean.match(/[A-Za-z\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0A80-\u0AFF\u0A00-\u0A7F\u0D00-\u0D7F\u0C80-\u0CFF\u0B00-\u0B7F\u0600-\u06FF\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF\u0E00-\u0E7F]/g) ?? []).length;
  if (best && letters > 0 && bestCount / letters > 0.4) {
    // Devanagari disambiguation: Marathi / Nepali marker words.
    if (best.code === "hi") {
      const devaWords = clean.split(/\s+/);
      if (devaWords.some((w) => MARATHI_WORDS.has(w))) {
        return { code: "mr", name: "Marathi (Devanagari)", script: "devanagari", confidence: "medium" };
      }
      if (devaWords.some((w) => NEPALI_WORDS.has(w))) {
        return { code: "ne", name: "Nepali (Devanagari)", script: "devanagari", confidence: "medium" };
      }
    }
    return { code: best.code, name: best.name, script: best.script, confidence: "high" };
  }

  // 2) Roman script: common-word lists, needs 2 hits (or 1 in a short message).
  const words = clean.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    let bestList: (typeof ROMAN_WORD_LISTS)[number] | null = null;
    let bestHits = 0;
    for (const list of ROMAN_WORD_LISTS) {
      const set = new Set(list.words);
      const hits = words.filter((w) => set.has(w)).length;
      if (hits > bestHits) {
        bestHits = hits;
        bestList = list;
      }
    }
    if (bestList && (bestHits >= 2 || (bestHits === 1 && words.length <= 4))) {
      return { code: bestList.code, name: bestList.name, script: "latin", confidence: "medium" };
    }
  }

  // 3) Fallback: English. The model still mirrors the user's words.
  return { code: "en", name: "English", script: "latin", confidence: "low" };
}

/** UI locale (hi/en only) for offline/busy replies, from a detected language. */
export function uiLocaleForLanguage(detected: DetectedLanguage): "hi" | "en" {
  return detected.code === "hi" || detected.code === "hi-roman" || detected.code === "mr" || detected.code === "ne"
    ? "hi"
    : "en";
}

/** One line appended to the system prompt so the model replies in the user's language. */
export function languageInstruction(detected: DetectedLanguage): string {
  if (detected.code === "en" && detected.confidence !== "low") {
    return "Reply in English, the language the user is writing in.";
  }
  return (
    `Reply in the user's exact language: ${detected.name} (${detected.code}), in the same script ` +
    `and cultural tone — any world language (Spanish, French, Arabic, Japanese, Chinese, German, …) ` +
    `and every Indian language. If the user wrote in Roman letters (Hinglish/Roman script), reply ` +
    `in the same Roman letters — do not switch to Devanagari or to English. If the user wrote in ` +
    `Devanagari, reply in Devanagari. Match their mix exactly. Never force Hindi or English on ` +
    `someone writing in another language, and never answer in a different language than the user used.` +
    (detected.confidence === "low"
      ? " Detection is unsure here — mirror the language and script of the user's own words exactly."
      : "")
  );
}

/* ------------------------------------------------------------------ */
/* Simple vs orchestrator routing                                      */
/* ------------------------------------------------------------------ */

const MATH_WORDS = [
  "calculate", "calculator", "plus", "minus", "times", "divide", "divided", "multiply",
  "hisab", "hisaab", "jod", "jodo", "ghata", "ghatao", "guna", "gunna", "bhag", "bhaag",
  "kitna hota", "kitna hoga", "gin", "gino", "percentage", "percent",
];
const MEMORY_WORDS = [
  "yaad hai", "yaad hain", "remember", "what did i tell", "maine kya bataya",
  "tumne kaha tha", "pichli baar", "last time", "bhool gayi", "yaad dila",
];
/**
 * Explicit search/current-facts words ONLY (routing fix 2026-12-12).
 * Removed: "compare", "tulna", "step by step", "plan banao",
 * "roadmap", "in detail", "detail me", "vistaar se", "gehrai se",
 * "current", bare "khabar" — advice/planning/how-to questions are
 * answered directly, never sent to web search.
 */
const RESEARCH_WORDS = [
  "research", "search karo", "search karke", "dhundo", "dhoondo", "latest",
  "aaj ki khabar", "aaj ki khabrein", "news batao", "khabar batao",
  "price kya hai", "daam kya hai",
];
const STOCK_WORDS = [
  "stock", "share", "sensex", "nifty", "bazaar", "bse", "nse",
  "share price", "stock price", "share kaisa", "ka share",
  "शेयर", "स्टॉक", "सेंसेक्स", "निफ्टी",
];

function hasMathExpression(text: string): boolean {
  // Two numbers joined by an operator, e.g. "45 + 67", "1200*12", "99/3".
  return /\d[\d\s.,]*\s*[+\-*/%^]\s*\d/.test(text);
}

/**
 * True when the question needs a tool (calculation, memory, web, or a
 * long researched answer). Everything else — greetings, feelings, short
 * talk — stays on the cheap 1-turn simple path.
 */
export function needsOrchestrator(text: string, detailed: boolean): boolean {
  // A detailed/structured answer does NOT need tools (routing fix
  // 2026-12-12): "step by step plan do" gets the detailed token budget
  // on the direct path, not a tool loop that may wander into search.
  void detailed;
  const lower = (text ?? "").toLowerCase();
  if (hasMathExpression(text)) return true;
  if (MATH_WORDS.some((w) => lower.includes(w))) return true;
  if (MEMORY_WORDS.some((w) => lower.includes(w))) return true;
  if (RESEARCH_WORDS.some((w) => lower.includes(w))) return true;
  // Deterministic smart-search gate: real-time keywords (news, mausam,
  // price, score, latest...) reach the tool loop; advice/emotional/
  // creative questions never do.
  if (needsWebSearch(text)) return true;
  // Stocks must reach the tool loop (stock_info carries the disclaimer)
  // — previously "Reliance ka share kaisa hai?" fell to the simple
  // 1-turn path with no tool and no disclaimer (live failure 2026-12-10).
  if (STOCK_WORDS.some((w) => lower.includes(w))) return true;
  // Open a link the user pasted or asked to open ("ye link kholo",
  // "YouTube kholo") — the openPage tool reads the real page.
  if (detectOpenPageIntent(text)) return true;
  // NOTE: no length rule (removed 2026-12-12) — a long advice/planning
  // question is answered directly, not pushed into the tool loop where
  // the model may wander into web search.
  return false;
}

/* ------------------------------------------------------------------ */
/* Tool definitions (OpenAI function-calling shape, Groq-compatible)   */
/* ------------------------------------------------------------------ */

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, { type: string; description: string }>;
      required: string[];
    };
  };
}

export const ORCHESTRATOR_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "calculator",
      description:
        "Calculate a short arithmetic expression (+ - * / % ^ and brackets). Use it for any maths the user asks, instead of guessing the answer in your head.",
      parameters: {
        type: "object",
        properties: {
          expression: { type: "string", description: "The arithmetic expression, e.g. '45 + 67 * 2'." },
        },
        required: ["expression"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "think",
      description:
        "Write down one reasoning step before answering a hard or multi-step question. Use it to plan, then use the plan in your final answer.",
      parameters: {
        type: "object",
        properties: {
          note: { type: "string", description: "One short reasoning step or plan, in your own words." },
        },
        required: ["note"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "memory_search",
      description:
        "Search facts the user already told Zaara (long-term memories) and this chat's recent turns. Use it when the user asks what they told you, or 'do you remember...'. Never invent a memory — if nothing matches, say so.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "What to look for, e.g. 'user's favourite food'." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_search",
      description:
        "Look up a short public summary on the web (DuckDuckGo, no key). Use it ONLY for real-time facts the user explicitly asks about (news, weather, price, score, latest). NEVER for advice, planning, emotional talk, creative plans, or how-to-build questions — answer those directly from your own knowledge. If it returns no result, say honestly that you could not find it — never invent an answer, a link, or a citation.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The search query, e.g. 'India vs Australia score today'." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "youtube_search",
      description:
        "Search YouTube (public web results, no API key) for a video or channel. Returns the real title/description/link, or an honest failure. Zaara cannot watch the video or read its transcript — say so, never invent a video summary.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The video or channel to look for, e.g. 'Shivang Sharma Ultron'." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "stock_info",
      description:
        "Look up a public summary of a share, index or market (no trading, no recommendation). The result always carries the 'ye salah nahi hai / This is not advice' disclaimer — you MUST repeat it verbatim at the end of your reply, even if the lookup failed or the market is closed. If it finds no price, say so honestly, never invent a price.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The share/index/market, e.g. 'Sensex today' or 'Reliance share price'." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "open_page",
      description:
        "Open a link the user pasted or asked you to open ('ye link kholo', 'YouTube kholo', 'is page ko check karo'). It reads the REAL page server-side and returns its true title, summary and links — for a YouTube video, its real title, channel and thumbnail. Use it whenever the user gives a link. If it fails, say honestly that the page could not be opened — never invent what is on the page, and never claim to control the user's browser or see their tabs.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "The full http(s) link to open, exactly as the user gave it." },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_skill",
      description:
        "Run one of Zaara's curated skills by name — research (deep research with citations), content (today's YouTube/Instagram pack), code (write/explain/run safe code), calendar-summary (upcoming Google Calendar events), email-summary (newest Gmail), drive-list (newest Drive files), channel-analytics (channel summary, never invents numbers), digest (morning briefing), memory-recall (facts the user told her). Skills that need a connected account answer honestly when it is not connected — never fake data.",
      parameters: {
        type: "object",
        properties: {
          skill: { type: "string", description: "The skill id, e.g. 'research', 'content', 'calendar-summary', 'email-summary'." },
          query: { type: "string", description: "What the skill should do, e.g. the research question or the code task." },
        },
        required: ["skill", "query"],
      },
    },
  },
];

/* ------------------------------------------------------------------ */
/* The loop                                                            */
/* ------------------------------------------------------------------ */

export interface ModelMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: {
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }[];
  tool_call_id?: string;
  name?: string;
}

export interface ModelCallResult {
  ok: boolean;
  content?: string;
  toolCalls?: { id: string; name: string; args: Record<string, unknown> }[];
  retryable?: boolean;
  detail?: string;
}

export interface RunOrchestratorOptions {
  system: string;
  history: { role: "user" | "assistant"; content: string }[];
  memories: MemoryFact[];
  detected: DetectedLanguage;
  maxTokens: number;
  /** Provider call supplied by the route (Groq first, then OpenRouter). */
  callModel: (messages: ModelMessage[], tools: ToolDefinition[]) => Promise<ModelCallResult>;
  maxTurns?: number;
  /** Same-origin base URL so open_page calls the /api/browse route. */
  browseBaseUrl?: string;
  /** The user's own Gmail token, when connected — skills that need it use it, others ignore it. */
  gmailToken?: string;
  /** The user's own Gmail connection (scopes), when connected. */
  gmailConnection?: GmailConnection | null;
}

export interface RunOrchestratorResult {
  ok: boolean;
  reply?: string;
  turns: number;
  toolsUsed: string[];
  /** True when the 10-turn cap was hit and the final answer is a summary of the work so far. */
  truncated?: boolean;
  retryable?: boolean;
  detail?: string;
  /** Structured page preview, when the open_page tool read a page. */
  pagePreview?: PagePreview;
}

export const ORCHESTRATOR_MAX_TURNS = 10;
const MAX_TOOL_RESULT_CHARS = 2000;
const MAX_SAME_CALL_REPEATS = 3;

/**
 * Run the orchestrator loop. The route supplies `callModel`; this
 * function only decides the loop, validates tool calls, executes the
 * safe tools, and stops gracefully at the turn cap.
 */
export async function runOrchestrator(opts: RunOrchestratorOptions): Promise<RunOrchestratorResult> {
  const maxTurns = opts.maxTurns ?? ORCHESTRATOR_MAX_TURNS;
  const toolsUsed: string[] = [];
  const scratchpad: string[] = [];
  const seenCalls = new Map<string, number>();
  /** Last successful open_page preview — returned so the chat UI can show its preview card. */
  let pagePreview: PagePreview | undefined;

  const messages: ModelMessage[] = [
    { role: "system", content: `${opts.system}\n${languageInstruction(opts.detected)}` },
    ...opts.history.map((m) => ({ role: m.role, content: m.content }) as ModelMessage),
  ];

  // Smart search filter (SANNI spec 2026-12-12): when the last user
  // message needs no web search, search tools are NOT passed to the
  // model at all — it cannot search even if it wants to. Advice,
  // emotional and creative-plan questions answer from her own mind.
  const lastUserText = [...opts.history].reverse().find((m) => m.role === "user")?.content ?? "";
  const searchAllowed = needsWebSearch(lastUserText);
  const allowedTools = searchAllowed
    ? ORCHESTRATOR_TOOLS
    : ORCHESTRATOR_TOOLS.filter((t) => t.function.name !== "web_search" && t.function.name !== "youtube_search");

  for (let turn = 1; turn <= maxTurns; turn++) {
    const result = await opts.callModel(messages, allowedTools);
    if (!result.ok) {
      return { ok: false, turns: turn - 1, toolsUsed, retryable: result.retryable ?? true, detail: result.detail };
    }

    const toolCalls = result.toolCalls ?? [];
    if (toolCalls.length === 0) {
      const reply = (result.content ?? "").trim();
      if (!reply) {
        return { ok: false, turns: turn, toolsUsed, retryable: false, detail: "orchestrator:empty" };
      }
      return { ok: true, reply, turns: turn, toolsUsed, ...(pagePreview ? { pagePreview } : {}) };
    }

    // The model wants tools: record its (possibly empty) text, then run them.
    messages.push({
      role: "assistant",
      content: result.content ?? null,
      tool_calls: toolCalls.map((c) => ({
        id: c.id,
        type: "function" as const,
        function: { name: c.name, arguments: JSON.stringify(c.args) },
      })),
    });

    for (const call of toolCalls) {
      const key = `${call.name}:${JSON.stringify(call.args)}`;
      const repeats = (seenCalls.get(key) ?? 0) + 1;
      seenCalls.set(key, repeats);
      if (repeats > MAX_SAME_CALL_REPEATS) {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: "That exact tool call was already tried 3 times — stop repeating it and answer from what you already have.",
        });
        continue;
      }

      let toolText: string;
      try {
        const executed = await executeTool(call.name, call.args, opts.memories, opts.history, scratchpad, opts.browseBaseUrl, opts, searchAllowed);
        toolText = executed.text;
        if (executed.preview) pagePreview = executed.preview;
      } catch {
        toolText = `${call.name}: the tool failed — say so honestly and continue without it.`;
      }
      if (!toolsUsed.includes(call.name)) toolsUsed.push(call.name);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: toolText.slice(0, MAX_TOOL_RESULT_CHARS),
      });
    }
  }

  // Turn cap hit: one last no-tool call so the user still gets an
  // answer from the work done so far, instead of an error.
  const finalCall = await opts.callModel(messages, []);
  if (finalCall.ok && (finalCall.content ?? "").trim()) {
    return { ok: true, reply: finalCall.content!.trim(), turns: maxTurns, toolsUsed, truncated: true, ...(pagePreview ? { pagePreview } : {}) };
  }
  return {
    ok: true,
    reply:
      opts.detected.code.startsWith("hi") || opts.detected.code === "mr" || opts.detected.code === "ne"
        ? "Maine tumhare sawal par kaafi kaam kiya, lekin jawab poora nahi ho paya — thoda chhota karke phir se poochho, main phir se koshish karungi."
        : "I worked through your question, but I could not finish the full answer — please ask it in a shorter way and I will try again.",
    turns: maxTurns,
    toolsUsed,
    truncated: true,
  };
}

/** Execute one validated tool call. Unknown tools are refused, never run. */
async function executeTool(
  name: string,
  args: Record<string, unknown>,
  memories: MemoryFact[],
  history: { role: "user" | "assistant"; content: string }[],
  scratchpad: string[],
  browseBaseUrl?: string,
  opts?: RunOrchestratorOptions,
  searchAllowed = false,
): Promise<{ text: string; preview?: PagePreview }> {
  // Deterministic gate, enforced again at execution: no real-time
  // keyword in the user's message = no search, whatever the model asks.
  if (!searchAllowed && (name === "web_search" || name === "youtube_search")) {
    return { text: `${name}: web search is off for this question — answer directly from your own knowledge, warmly and personally. Do not mention search or Wikipedia.` };
  }
  switch (name) {
    case "calculator": {
      const expr = typeof args.expression === "string" ? args.expression : "";
      const r = calculate(expr);
      return { text: r.text };
    }
    case "think": {
      const note = typeof args.note === "string" ? args.note : "";
      return { text: think(note, scratchpad).text };
    }
    case "memory_search": {
      const query = typeof args.query === "string" ? args.query : "";
      return { text: searchMemory(query, { memories, history }).text };
    }
    case "web_search": {
      const query = typeof args.query === "string" ? args.query : "";
      return { text: (await webSearch(query)).text };
    }
    case "youtube_search": {
      const query = typeof args.query === "string" ? args.query : "";
      return { text: (await youtubeSearch(query)).text };
    }
    case "stock_info": {
      const query = typeof args.query === "string" ? args.query : "";
      return { text: (await stockInfo(query)).text };
    }
    case "open_page": {
      const url = typeof args.url === "string" ? args.url : "";
      const result: OpenPageResult = await openPage(url, browseBaseUrl);
      return { text: result.text, ...(result.preview ? { preview: result.preview } : {}) };
    }
    case "run_skill": {
      const skill = typeof args.skill === "string" ? args.skill : "";
      if (!searchAllowed && skill === "research") {
        return { text: "research: web search is off for this question — answer directly from your own knowledge, warmly and personally. Do not mention search or Wikipedia." };
      }
      const query = typeof args.query === "string" ? args.query : "";
      const detected = opts?.detected ?? detectChatLanguage(query);
      const locale: "hi" | "en" = detected.code === "hi" || detected.code === "hi-roman" || detected.code === "mr" || detected.code === "ne" ? "hi" : "en";
      const result = await runSkill(skill, {
        query,
        locale,
        memories: memories.map((m) => ({ key: m.key, value: m.value })),
        history,
        ...(opts?.callModel ? { callModel: opts.callModel } : {}),
        ...(opts?.gmailToken ? { gmailToken: opts.gmailToken } : {}),
        ...(opts?.gmailConnection ? { gmailConnection: opts.gmailConnection } : {}),
      });
      return { text: result.text };
    }
    default:
      return { text: `${name}: unknown tool — refused. Answer without it.` };
  }
}
