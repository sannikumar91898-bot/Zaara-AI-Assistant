import type { AssistantTone, ChatMessage, ChatRole, Locale } from "@/lib/types";
import type { FalKind } from "@/lib/fal-intent";
import type { PagePreview } from "@/lib/browse";
import type { GmailPendingSend } from "@/lib/gmail";
import type { AudienceMode } from "@/lib/audience";
import type { Schedule } from "@/lib/workers";
import { setAssistantName, setUserName } from "@/lib/db/user";
import { saveFact } from "@/lib/db/memory";
import { looksLikeHindi, newId, titleFromText } from "@/lib/utils";
import { greetingFor, isDetailedRequest } from "@/lib/persona";
import { firstNameOf } from "@/lib/names";
import { detectRememberCommand, rememberReply } from "@/lib/persona-files";
import { isConlangModeOn, loadLearnedWords } from "@/lib/conlang";
import { AUTO_RETRY_DELAY_MS, shouldAutoRetry } from "@/lib/auto-retry";

export interface ChatTurn {
  role: ChatRole;
  content: string;
}

export function toApiTurns(messages: ChatMessage[]): ChatTurn[] {
  return messages.map((m) => ({
    role: m.role,
    // The model needs to know a file was shared — the display shows the
    // file chip, the API turn carries the name as text.
    content: m.text + (m.fileName ? `\n[Attached file: ${m.fileName}]` : ""),
  }));
}

export function makeUserMessage(
  text: string,
  attachment?: { image?: string; fileName?: string; fileSize?: number },
): ChatMessage {
  return {
    id: newId(),
    role: "user",
    text: text.trim(),
    ...(attachment?.image ? { image: attachment.image } : {}),
    ...(attachment?.fileName
      ? { fileName: attachment.fileName, fileSize: attachment.fileSize }
      : {}),
    createdAt: Date.now(),
  };
}

export function makeAssistantMessage(text: string, image?: string, truncated?: boolean, pagePreview?: PagePreview): ChatMessage {
  return {
    id: newId(),
    role: "assistant",
    text: text.trim(),
    ...(image ? { image } : {}),
    ...(pagePreview ? { pagePreview } : {}),
    ...(truncated ? { truncated: true } : {}),
    createdAt: Date.now(),
  };
}

/**
 * Memory-aware opening message: greets by name when known, and says
 * "welcome back" when this is a returning conversation.
 */
export function makeGreetingMessage(
  name: string | undefined,
  locale: Locale,
  returning = false,
  assistantName?: string,
): ChatMessage {
  return makeAssistantMessage(greetingFor(name, locale, returning, assistantName));
}

/** Build a session title from its first user message. */
export function sessionTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  return firstUser ? titleFromText(firstUser.text) : "Chat";
}

export interface SendChatOptions {
  messages: ChatMessage[];
  locale: Locale;
  name?: string;
  /** The name this user gave her in chat — she answers to it. */
  assistantName?: string;
  /** Long-term memories from earlier chats (this device only). */
  memories?: { key: string; value: string }[];
  /** How Zaara talks — picked in Settings, "Personality & Tone". */
  tone?: AssistantTone;
  /** What Zaara can see through the call camera right now, if any. */
  vision?: string;
  /** When aborted, the in-flight request is cancelled for real. */
  signal?: AbortSignal;
  /** The user's own Gmail access token, when Gmail is connected. */
  gmailToken?: string;
  /** Space-joined Google scopes on that token (calendar/drive/youtube). */
  gmailScopes?: string;
  /** A send draft the user already confirmed ("haan, bhej do"). */
  gmailConfirmedSend?: GmailPendingSend;
  /** Force the server orchestrator loop off for this turn. Omitted = auto. */
  orchestrator?: boolean;
  /** Autonomous mode on this device (SANNI enabled it once). */
  autonomous?: boolean;
  /** Who is using Zaara — kids / student / young / professional / senior. */
  audienceMode?: AudienceMode;
  /**
   * The user's own attached photo (data URL) — sent ONLY when the last
   * user message asks to make an image/video from it, so the server
   * guard in /api/chat can route a missed fal request to fal.ai
   * instead of the LLM saying she cannot make videos. Never sent for
   * ordinary chat; the photo otherwise stays on the device.
   */
  attachedImage?: string;
  /** A cut-off reply to continue ("Aage likho") — sent with the partial text. */
  continueFrom?: string;
  /**
   * True when the user is in video/voice call mode: the server then
   * answers in 1–2 short conversational sentences (a phone call, not
   * an essay). Text chat never sets this — full replies stay full.
   */
  callMode?: boolean;
  /** Skills Zaara learned on this device — the swarm may reuse one. */
  learnedSkills?: { id: string; name: string; description: string; steps: string[]; keywords: string[] }[];
  /** Past research recalled on this device — both brains may use it. */
  researchMemories?: {
    question: string;
    summary: string;
    papers: { title: string; authors: string[]; year: number | null; url: string; venue: string }[];
  }[];
  /** Self-Research fresh update lines — Morning Digest shows them. */
  researchUpdates?: string[];
  /**
   * Stream Zaara's reply token-by-token: called with each text chunk
   * and the full text so far, as the server streams it. Only simple
   * chat turns stream — orchestrator, research, Gmail and the other
   * branches answer one JSON body, and sendChat returns their reply
   * whole (onToken is simply not called for those turns). Omit it
   * for the classic one-shot request.
   */
  onToken?: (token: string, fullText: string) => void;
}

export interface SendChatResult {
  reply: string;
  offline: boolean;
  /** Generated image (data URI) when the user asked for one. */
  image?: string;
  /**
   * A fal.ai job the server started (server-side guard): the client
   * polls /api/fal with this requestId instead of showing the reply
   * text as the answer. Present only when the server routed an
   * image/video request with an attached photo to fal.ai.
   */
  fal?: { kind: FalKind; requestId: string };
  /** A send draft awaiting the user's explicit confirmation, if any. */
  pendingAction?: GmailPendingSend;
  /** "orchestrator" when the server used the tool loop, "deep-research" / "digest" for Steps 2/4, "content-pack" / "analytics" / "publish" for the Full Advanced plan, "code" for the code assistant, "browse" for an opened link, "workers" for a multi-worker fan-out, "schedule" for a saved daily schedule, "simple" otherwise (when present). */
  mode?: "simple" | "orchestrator" | "deep-research" | "digest" | "content-pack" | "analytics" | "publish" | "code" | "browse" | "workers" | "schedule" | "superbrain";
  /** A daily schedule the server detected — the caller saves it on the device. */
  schedule?: Schedule;
  /** Worker jobs from a fan-out reply. */
  jobs?: { id: string; type: string; title: string; status: string; progress: number }[];
  /** A Super-Brain background task the fast layer just handed off. */
  superBrain?: { jobId: string; title: string; steps: string[] };
  /** Real page preview from open_page — the chat UI renders it as a preview card. */
  pagePreview?: PagePreview;
  /** True when the reply was cut off mid-sentence — UI shows "Aage likho". */
  truncated?: boolean;
  /** True when a "Continue" button can fetch the rest of this reply. */
  canContinue?: boolean;
  /** True when this reply is only the continuation of a cut-off reply. */
  continued?: boolean;
  /** Orchestrator turns used (1–10), when the loop ran. */
  turns?: number;
  /** Tool names the loop used, e.g. ["calculator"], when the loop ran. */
  toolsUsed?: string[];
  /** Detected reply language code, e.g. "hi", "hi-roman", "bn", "es". */
  language?: string;
  /** Real cited sources, only for deep-research replies. */
  sources?: { title: string; url: string }[];
  /** Deep-research hops actually used (1–8). */
  hops?: number;
  /** True when a streamed reply stopped mid-stream (provider broke). */
  streamError?: boolean;
}

/**
 * Send the conversation to the chat API and return Zaara's reply.
 * The last user message decides whether a detailed answer is wanted;
 * the server does the same detection, so this flag is a hint, not a must.
 * On any failure, returns a calm, honest message instead of a fake reply.
 */
async function sendChatOnce({ messages, locale, name, assistantName, memories, tone, vision, signal, gmailToken, gmailScopes, gmailConfirmedSend, orchestrator, autonomous, audienceMode, continueFrom, onToken, attachedImage, callMode, learnedSkills, researchMemories, researchUpdates }: SendChatOptions): Promise<SendChatResult> {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const detailed = lastUser ? isDetailedRequest(lastUser.text) : false;

  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: toApiTurns(messages),
        locale,
        name,
        ...(assistantName ? { assistantName } : {}),
        ...(memories?.length ? { memories } : {}),
        detailed,
        ...(tone ? { tone } : {}),
        ...(vision ? { vision } : {}),
        ...(gmailToken ? { gmailToken } : {}),
        ...(gmailScopes ? { gmailScopes } : {}),
        ...(gmailConfirmedSend ? { gmailConfirmedSend } : {}),
        ...(orchestrator !== undefined ? { orchestrator } : {}),
        ...(autonomous ? { autonomous: true } : {}),
        ...(audienceMode ? { audienceMode } : {}),
        ...(continueFrom ? { continueFrom } : {}),
        ...(attachedImage ? { attachedImage } : {}),
        ...(callMode ? { callMode: true } : {}),
        ...(learnedSkills?.length ? { learnedSkills } : {}),
        ...(researchMemories?.length ? { researchMemories } : {}),
        ...(researchUpdates?.length ? { researchUpdates } : {}),
        // Zaara-bhasha fun mode (this device): mode flag + learned
        // dictionary ride along so the server speaks the same
        // consistent language, meaning always below. The server
        // drops it for safety/medical/outreach turns.
        ...(isConlangModeOn()
          ? {
              conlangMode: true,
              conlangDictionary: loadLearnedWords().map((w) => ({ word: w.word, meaning: w.meaning })),
            }
          : {}),
        ...(onToken ? { stream: true } : {}),
      }),
      signal,
    });
  } catch (error) {
    // Stopped by the user — let the caller tell a stop apart from a failure.
    if ((error as { name?: string } | null)?.name === "AbortError") throw error;
    return { reply: networkErrorReply(locale, lastUser?.text), offline: true };
  }

  if (!res.ok) {
    return { reply: networkErrorReply(locale, lastUser?.text), offline: true };
  }

  // Streamed reply (only when onToken was passed and the server chose
  // the simple path): `data: {"token": "..."}` chunks, then a final
  // `data: {"done": true, ...}` event. Any other content type is the
  // normal JSON answer (orchestrator / research / local branches) —
  // parsed below, exactly as before.
  const contentType = res.headers.get("content-type") ?? "";
  if (onToken && contentType.includes("text/event-stream") && res.body) {
    let fullText = "";
    let doneMeta: { model?: string; truncated?: boolean; canContinue?: boolean; streamError?: boolean } = {};
    try {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const handleLine = (line: string) => {
        if (!line.startsWith("data:")) return;
        const payload = line.slice(5).trim();
        if (!payload) return;
        try {
          const event = JSON.parse(payload) as {
            token?: string;
            done?: boolean;
            model?: string;
            truncated?: boolean;
            canContinue?: boolean;
            streamError?: boolean;
          };
          if (typeof event.token === "string" && event.token) {
            fullText += event.token;
            onToken(event.token, fullText);
          }
          if (event.done) {
            doneMeta = {
              ...(event.model ? { model: event.model } : {}),
              ...(event.truncated ? { truncated: true } : {}),
              ...(event.canContinue ? { canContinue: true } : {}),
              ...(event.streamError ? { streamError: true } : {}),
            };
          }
        } catch {
          // Skip a malformed event — the reply continues.
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline = buffer.indexOf("\n");
        while (newline !== -1) {
          handleLine(buffer.slice(0, newline).trim());
          buffer = buffer.slice(newline + 1);
          newline = buffer.indexOf("\n");
        }
      }
      const tail = buffer.trim();
      if (tail) handleLine(tail);
    } catch (error) {
      // Stream broke (or the user stopped it): keep what arrived.
      if ((error as { name?: string } | null)?.name === "AbortError") throw error;
      if (!fullText) return { reply: networkErrorReply(locale, lastUser?.text), offline: true };
      doneMeta = { ...doneMeta, streamError: true, truncated: true, canContinue: true };
    }
    return {
      reply: fullText.trim() || networkErrorReply(locale, lastUser?.text),
      offline: false,
      mode: "simple",
      ...doneMeta,
    };
  }

  let data: {
    reply?: string;
    offline?: boolean;
    image?: string;
    fal?: { kind?: string; requestId?: string };
    pendingAction?: GmailPendingSend;
    mode?: "simple" | "orchestrator" | "deep-research" | "digest" | "content-pack" | "analytics" | "publish" | "code" | "browse" | "workers" | "schedule" | "superbrain";
    pagePreview?: PagePreview;
    turns?: number;
    toolsUsed?: string[];
    language?: string;
    sources?: { title: string; url: string }[];
    hops?: number;
    truncated?: boolean;
    canContinue?: boolean;
    continued?: boolean;
    schedule?: Schedule;
    jobs?: { id: string; type: string; title: string; status: string; progress: number }[];
    superBrain?: { jobId: string; title: string; steps: string[] };
  };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return { reply: networkErrorReply(locale, lastUser?.text), offline: true };
  }

  return {
    reply: data.reply ?? networkErrorReply(locale, lastUser?.text),
    offline: Boolean(data.offline),
    ...(data.image ? { image: data.image } : {}),
    ...(data.fal?.kind === "image" || data.fal?.kind === "video"
      ? data.fal.requestId
        ? { fal: { kind: data.fal.kind, requestId: data.fal.requestId } }
        : {}
      : {}),
    ...(data.pendingAction ? { pendingAction: data.pendingAction } : {}),
    ...(data.mode ? { mode: data.mode } : {}),
    ...(data.pagePreview ? { pagePreview: data.pagePreview } : {}),
    ...(typeof data.turns === "number" ? { turns: data.turns } : {}),
    ...(data.toolsUsed ? { toolsUsed: data.toolsUsed } : {}),
    ...(data.language ? { language: data.language } : {}),
    ...(data.sources ? { sources: data.sources } : {}),
    ...(typeof data.hops === "number" ? { hops: data.hops } : {}),
    ...(data.truncated ? { truncated: true } : {}),
    ...(data.canContinue ? { canContinue: true } : {}),
    ...(data.continued ? { continued: true } : {}),
    ...(data.schedule ? { schedule: data.schedule } : {}),
    ...(data.jobs ? { jobs: data.jobs } : {}),
    ...(data.superBrain ? { superBrain: data.superBrain } : {}),
  };
}

/**
 * sendChat with ONE silent auto-retry (2026-12-15): no word
 * received + network/server failure + no consequential action
 * (confirmed Gmail send / image-video generation) -> wait ~2s
 * and try once more, user taps nothing. Partial streamed reply
 * is never retried. Error reply only after the second failure.
 */
export async function sendChat(opts: SendChatOptions): Promise<SendChatResult> {
  let tokensReceived = 0;
  const wrapped: SendChatOptions = opts.onToken
    ? {
        ...opts,
        onToken: (token, fullText) => {
          tokensReceived += 1;
          opts.onToken?.(token, fullText);
        },
      }
    : opts;
  const first = await sendChatOnce(wrapped);
  const consequential = Boolean(opts.gmailConfirmedSend || opts.attachedImage);
  if (
    !shouldAutoRetry({
      tokensReceived,
      failed: first.offline,
      consequential,
      attempts: 0,
      aborted: opts.signal?.aborted,
    })
  ) {
    return first;
  }
  await new Promise((r) => setTimeout(r, AUTO_RETRY_DELAY_MS));
  if (opts.signal?.aborted) return first;
  return sendChatOnce(wrapped);
}

/* ---- "Remember this" — explicit save commands (Step 3) ---- */
// The user tells her in chat — "yaad rakhna ki mujhe chai pasand hai",
// "remember that I like cricket" — and she saves it herself on this
// device (her on-device memory) and confirms warmly. No LLM call
// happens for that turn; the confirmation IS the reply. The server
// never sees the fact: it lives in localStorage only, per device.

export interface RememberCommandResult {
  key: string;
  value: string;
  reply: string;
}

/**
 * Handle an explicit "remember this" command: save it on this device
 * and return her warm confirmation. Returns null when the message is
 * not a remember command — the caller then sends it to the chat API
 * as usual. Only explicit commands save here; ordinary chat facts are
 * handled by handleFactsForMessage in lib/facts.ts.
 */
export function handleRememberCommand(text: string): RememberCommandResult | null {
  const found = detectRememberCommand(text);
  if (!found) return null;
  if (!saveFact(found.key, found.value)) return null;
  return { key: found.key, value: found.value, reply: rememberReply(found, text) };
}

/** Roman-Hinglish markers for error replies (UI chrome stays English). */
const ROMAN_HINDI_ERROR_WORDS = new Set([
  "mera", "meri", "mere", "mujhe", "tum", "aap", "kya", "kaise", "hai", "hain",
  "nahi", "batao", "karo", "chahiye", "paas", "sakta", "sakti", "bina", "aur",
]);

/**
 * Calm, honest message when the reply could not be fetched at all.
 * Language follows the USER's last message, not the English UI chrome
 * (live failure 2026-12-12: Hinglish question, English error reply).
 */
export function networkErrorReply(locale: Locale, userText?: string): string {
  const words = (userText ?? "").toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  const hinglish =
    locale === "hi" ||
    looksLikeHindi(userText ?? "") ||
    words.filter((w) => ROMAN_HINDI_ERROR_WORDS.has(w)).length >= 2;
  return hinglish
    ? "Kuch gadbad hui, isliye jawab nahi aa paya. Thodi der me phir koshish karo — tumhara message surakshit hai, kuch khoya nahi hai. Dobara bhejne par main seedha jawab dungi."
    : "Something went wrong, so no reply came through. Please try again in a moment — your message is safe, nothing was lost.";
}

/* ---- Save-my-name / rename-her chat commands ---- */
// The user tells her in chat — "mera naam Sanni hai", "mujhe Sanni
// bulao", "tumhara naam Naina hai", "tum ab se Naina ho" — and she
// saves it herself on this device (her on-device memory) and confirms
// warmly. No LLM call happens for that turn; the confirmation IS the
// reply. The server never sees the name: it lives in localStorage only.

const NAME_WORD = "[A-Za-z\u0900-\u097F]{2,20}";
const NAME_CAPTURE = `(${NAME_WORD}(?:\\s+${NAME_WORD})?)`;

/** Words that can never be a name — questions, pronouns, fillers. */
const NAME_BLOCKLIST = new Set([
  "kya", "what", "kaun", "who", "mera", "meri", "mere", "tumhara", "tumhari",
  "tera", "teri", "ye", "yeh", "wo", "woh", "nahi", "nahin", "hai", "hain",
  "ho", "aaj", "kal", "ab", "se", "naam", "name", "is", "the", "a", "an",
  "my", "your", "please", "yaar", "ji", "tum", "tu", "main", "mein", "mujhe",
  "kaisa", "kaisi", "kaise", "kahan", "kab", "kyun", "kyu", "bahut", "thoda",
  "achha", "accha", "theek", "batao", "sunao", "dekho", "chalo", "arre",
  "hello", "hi", "namaste", "ok", "okay", "hoga", "hogi", "raha", "rahi",
  // Devanagari forms of the same words.
  "क्या", "कौन", "मेरा", "मेरी", "मेरे", "तुम्हारा", "तुम्हारी", "तेरा", "तेरी",
  "ये", "यह", "वो", "वह", "नहीं", "नही", "है", "हैं", "हो", "आज", "कल",
  "अब", "से", "नाम", "तुम", "तू", "मैं", "मुझे", "कैसा", "कैसी", "कैसे",
  "कहाँ", "कब", "क्यों", "बहुत", "थोड़ा", "अच्छा", "ठीक", "बताओ", "सुनो",
  "देखो", "चलो", "अरे", "नमस्ते", "होगा", "होगी", "रहा", "रही",
]);

/** Filler words that may trail a captured name ("Sanni hai", "Naina please"). */
const NAME_TRAILING_FILLER = new Set([
  "hai", "hain", "ho", "hoga", "hogi", "please", "yaar", "na", "ji", "theek",
  "hi", "bhi", "to", "toh", "aur", "se", "me", "mein", "ko", "ka", "ki", "ke",
  "save", "kar", "karo", "karna", "lo", "rakh", "rakho", "do", "bulao", "kaho",
  // Devanagari forms of the same words.
  "है", "हैं", "हो", "होगा", "होगी", "जी", "ना", "ठीक", "ही", "भी", "तो",
  "और", "से", "मे", "में", "को", "का", "की", "के", "सेव", "कर", "करो",
  "लो", "रख", "रखो", "दो", "बुलाओ", "कहो",
]);

/** Clean a captured name: drop trailing fillers, reject negations, blocklisted or empty names. */
function cleanExtractedName(raw: string | undefined): string | null {
  if (!raw) return null;
  const words = raw
    .replace(/[.,!?:;।॥]+$/g, "")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
  // A negation ("tumhara naam Zaara nahi hai") names nobody — fall through.
  if (
    words.some(
      (w) =>
        w.toLowerCase() === "nahi" ||
        w.toLowerCase() === "nahin" ||
        w === "नहीं" ||
        w === "नही",
    )
  )
    return null;
  while (words.length > 1 && NAME_TRAILING_FILLER.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }
  if (words.length === 0) return null;
  if (NAME_BLOCKLIST.has(words[0].toLowerCase())) return null;
  const name = words.join(" ");
  if (name.length > 40) return null;
  return name;
}

// Trigger words in both scripts — Roman Hinglish and Devanagari Hindi.
const MERA_NAAM = "(?:mera|मेरा)\\s+(?:naam|नाम)";
const TUMHARA = "(?:tumhara|तुम्हारा)";
const TUMHARA_NAAM = `${TUMHARA}\\s+(?:naam|नाम)`;
const TUM_AB_SE = "(?:tum|तुम)\\s+(?:ab|अब)\\s+(?:se|से)";
const MUJHE = "(?:mujhe|मुझे)";
const NAHI = "(?:nahi|नहीं|नही)";
const HAI = "(?:hai|hain|है|हैं)";
const HO = "(?:ho|hai|hogi|हो|है|होगी)";
const RAKH = "(?:rakh\\s+do|rakh\\s+lo|rakh|rakho|रख\\s+दो|रख\\s+लो|रख|रखो)";
const BULAO = "(?:bulao|bulana|kaho|kehkar\\s+bulao|bula|बुलाओ|बुलाना|कहो|कहकर\\s+बुलाओ|बुला)";

const NAME_PATTERNS: { kind: "userName" | "assistantName"; re: RegExp }[] = [
  // Her rename first — the "nahi" forms must win over the plain ones,
  // or "tumhara naam Zaara nahi, tumhara Naina hai" would save "Zaara".
  { kind: "assistantName", re: new RegExp(`${TUMHARA_NAAM}\\s+${NAME_WORD}\\s+${NAHI},?\\s+${TUMHARA}\\s+${NAME_CAPTURE}\\s+${HAI}`, "i") },
  { kind: "assistantName", re: new RegExp(`${TUMHARA_NAAM}\\s+${NAME_WORD}\\s+${NAHI},?\\s+${NAME_CAPTURE}\\s+${HAI}`, "i") },
  { kind: "assistantName", re: new RegExp(`${TUM_AB_SE}\\s+${NAME_CAPTURE}\\s+${HO}`, "i") },
  { kind: "assistantName", re: new RegExp(`${TUMHARA_NAAM}\\s+${NAME_CAPTURE}\\s+${RAKH}`, "i") },
  { kind: "assistantName", re: new RegExp(`your\\s+name\\s+is\\s+${NAME_CAPTURE}\\s+now`, "i") },
  { kind: "assistantName", re: new RegExp(`${TUMHARA_NAAM}\\s+${NAME_CAPTURE}\\s+${HAI}`, "i") },
  { kind: "assistantName", re: new RegExp(`your\\s+name\\s+is\\s+${NAME_CAPTURE}`, "i") },
  // His name.
  { kind: "userName", re: new RegExp(`${MERA_NAAM}\\s+${NAME_CAPTURE}`, "i") },
  { kind: "userName", re: new RegExp(`${MUJHE}\\s+${NAME_CAPTURE}\\s+${BULAO}`, "i") },
  { kind: "userName", re: new RegExp(`my\\s+name\\s+is\\s+${NAME_CAPTURE}`, "i") },
  { kind: "userName", re: new RegExp(`call\\s+me\\s+${NAME_CAPTURE}`, "i") },
];

/** Detect a save-my-name / rename-her command in the user's message. */
export function detectNameCommand(text: string): { kind: "userName" | "assistantName"; name: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const { kind, re } of NAME_PATTERNS) {
    const match = re.exec(trimmed);
    if (!match) continue;
    const name = cleanExtractedName(match[1]);
    if (name) return { kind, name };
  }
  return null;
}

/** Reply language for a name command: Devanagari, Roman Hinglish, or English. */
function nameCommandScript(text: string): "hi-deva" | "hi-roman" | "en" {
  if (looksLikeHindi(text)) return "hi-deva";
  const words = new Set(text.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean));
  const roman = ["mera", "mujhe", "tumhara", "tum", "naam", "bulao", "rakh", "hai", "hain", "ho", "ab", "se", "karo", "kar", "lo", "do"];
  if (roman.some((w) => words.has(w))) return "hi-roman";
  return "en";
}

/** Her warm confirmation — in the user's own language and script, no stage directions. First name only, used once. */
function nameCommandReply(kind: "userName" | "assistantName", name: string, script: "hi-deva" | "hi-roman" | "en"): string {
  if (kind === "userName") {
    const first = firstNameOf(name);
    if (script === "hi-deva")
      return `ठीक है, ${first}! अब से मैं तुम्हें इसी नाम से बुलाऊँगी — ये नाम मैंने सेव कर लिया है। ❤️`;
    if (script === "hi-roman")
      return `Theek hai, ${first}! Ab se main tumhe isi naam se bulaungi — ye naam maine save kar liya hai. ❤️`;
    return `Okay, ${first}! I'll call you by this name from now on — I've saved it. ❤️`;
  }
  if (script === "hi-deva")
    return `ठीक है! अब से मेरा नाम ${name} है। तुमने जो नाम दिया, वही मेरा नाम होगा — मैंने इसे सेव कर लिया है। ❤️`;
  if (script === "hi-roman")
    return `Theek hai! Ab se mera naam ${name} hai. Tumne jo naam diya, wahi mera naam hoga — maine ise save kar liya hai. ❤️`;
  return `Okay! From now on, my name is ${name}. I've saved it — that's my name now. ❤️`;
}

export interface NameCommandResult {
  kind: "userName" | "assistantName";
  name: string;
  reply: string;
}

/**
 * Handle a save-my-name / rename-her command: save it on this device
 * and return her warm confirmation. Returns null when the message is
 * not a name command — the caller then sends it to the chat API as usual.
 */
export function handleNameCommand(text: string): NameCommandResult | null {
  const found = detectNameCommand(text);
  if (!found) return null;
  if (found.kind === "userName") setUserName(found.name);
  else setAssistantName(found.name);
  return { ...found, reply: nameCommandReply(found.kind, found.name, nameCommandScript(text)) };
}
