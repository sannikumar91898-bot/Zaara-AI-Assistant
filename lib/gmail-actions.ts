/**
 * Gmail actions for the chat route — SERVER ONLY (imports gmail-server).
 * Voice-first control: the user speaks, the chat route acts.
 *
 * Rules enforced here:
 * - Reading/listing needs NO confirmation — it just runs.
 * - Sending ALWAYS needs confirmation — this returns a pending action
 *   and asks "Bhej dun?"; the mail is sent only when the client passes
 *   the draft back as `confirmedSend` after an explicit yes.
 * - No token, no Gmail: an honest "not connected" reply, never a fake
 *   inbox or a fake "sent" claim.
 */
import type { Locale } from "@/lib/types";
import type { GmailPendingSend } from "@/lib/gmail";
import { fetchGmailEmail, listInboxMessages, sendGmailMessage } from "@/lib/gmail-server";
import {
  detectGmailIntent,
  gmailAskBodyReply,
  gmailAskConfirmReply,
  gmailAskRecipientReply,
  gmailNotConnectedReply,
  gmailReadEmptyReply,
  gmailReadFailedReply,
  gmailReadReply,
  gmailSendFailedReply,
  gmailSentReply,
  gmailTokenExpiredReply,
  parseSendDraft,
} from "@/lib/gmail-intents";

export interface GmailActionResult {
  reply: string;
  pendingAction?: GmailPendingSend;
}

export async function handleGmailChat(
  text: string,
  locale: Locale,
  opts: { token?: string; confirmedSend?: GmailPendingSend },
): Promise<GmailActionResult | null> {
  // The user already said yes to a pending draft — send it now.
  if (opts.confirmedSend) {
    if (!opts.token) return { reply: gmailNotConnectedReply(locale) };
    const res = await sendGmailMessage(opts.token, opts.confirmedSend);
    if (res.ok) return { reply: gmailSentReply(locale, opts.confirmedSend.to) };
    if (res.status === 401) return { reply: gmailTokenExpiredReply(locale) };
    return { reply: gmailSendFailedReply(locale) };
  }

  const intent = detectGmailIntent(text);
  if (!intent) return null;
  if (!opts.token) return { reply: gmailNotConnectedReply(locale) };

  if (intent === "read") {
    const [list, email] = await Promise.all([
      listInboxMessages(opts.token, 5),
      fetchGmailEmail(opts.token),
    ]);
    if (!list.ok) {
      if (list.status === 401) return { reply: gmailTokenExpiredReply(locale) };
      return { reply: gmailReadFailedReply(locale) };
    }
    if (list.messages.length === 0) return { reply: gmailReadEmptyReply(locale, email) };
    return { reply: gmailReadReply(locale, email, list.messages) };
  }

  // Send: draft it, then ask — never send on the first message.
  const draft = parseSendDraft(text);
  if (!draft.to) return { reply: gmailAskRecipientReply(locale) };
  if (!draft.body.trim()) return { reply: gmailAskBodyReply(locale, draft.to) };
  const pendingAction: GmailPendingSend = {
    to: draft.to,
    subject: draft.subject,
    body: draft.body,
  };
  return { reply: gmailAskConfirmReply(locale, pendingAction), pendingAction };
}
