import type { AssistantTone, ChatMessage, ChatRole, Locale } from "@/lib/types";
import type { GmailPendingSend } from "@/lib/gmail";
import { newId, titleFromText } from "@/lib/utils";
import { greetingFor, isDetailedRequest } from "@/lib/persona";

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

export function makeAssistantMessage(text: string, image?: string): ChatMessage {
  return {
    id: newId(),
    role: "assistant",
    text: text.trim(),
    ...(image ? { image } : {}),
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
): ChatMessage {
  return makeAssistantMessage(greetingFor(name, locale, returning));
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
  /** How Zaara talks — picked in Settings, "Personality & Tone". */
  tone?: AssistantTone;
  /** What Zaara can see through the call camera right now, if any. */
  vision?: string;
  /** When aborted, the in-flight request is cancelled for real. */
  signal?: AbortSignal;
  /** The user's own Gmail access token, when Gmail is connected. */
  gmailToken?: string;
  /** A send draft the user already confirmed ("haan, bhej do"). */
  gmailConfirmedSend?: GmailPendingSend;
}

export interface SendChatResult {
  reply: string;
  offline: boolean;
  /** Generated image (data URI) when the user asked for one. */
  image?: string;
  /** A send draft awaiting the user's explicit confirmation, if any. */
  pendingAction?: GmailPendingSend;
}

/**
 * Send the conversation to the chat API and return Zaara's reply.
 * The last user message decides whether a detailed answer is wanted;
 * the server does the same detection, so this flag is a hint, not a must.
 * On any failure, returns a calm, honest message instead of a fake reply.
 */
export async function sendChat({ messages, locale, name, tone, vision, signal, gmailToken, gmailConfirmedSend }: SendChatOptions): Promise<SendChatResult> {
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
        detailed,
        ...(tone ? { tone } : {}),
        ...(vision ? { vision } : {}),
        ...(gmailToken ? { gmailToken } : {}),
        ...(gmailConfirmedSend ? { gmailConfirmedSend } : {}),
      }),
      signal,
    });
  } catch (error) {
    // Stopped by the user — let the caller tell a stop apart from a failure.
    if ((error as { name?: string } | null)?.name === "AbortError") throw error;
    return { reply: networkErrorReply(locale), offline: true };
  }

  if (!res.ok) {
    return { reply: networkErrorReply(locale), offline: true };
  }

  let data: { reply?: string; offline?: boolean; image?: string; pendingAction?: GmailPendingSend };
  try {
    data = (await res.json()) as { reply?: string; offline?: boolean; image?: string; pendingAction?: GmailPendingSend };
  } catch {
    return { reply: networkErrorReply(locale), offline: true };
  }

  return {
    reply: data.reply ?? networkErrorReply(locale),
    offline: Boolean(data.offline),
    ...(data.image ? { image: data.image } : {}),
    ...(data.pendingAction ? { pendingAction: data.pendingAction } : {}),
  };
}

/** Calm, honest message when the reply could not be fetched at all. */
export function networkErrorReply(locale: Locale): string {
  return locale === "hi"
    ? "Kuch gadbad hui, isliye jawab nahi aa paya. Thodi der me phir koshish karein — aapka message surakshit hai, kuch khoya nahi hai."
    : "Something went wrong, so no reply came through. Please try again in a moment — your message is safe, nothing was lost.";
}
