/**
 * Telegram + WhatsApp — SERVER-ONLY helpers (route handlers only).
 * Tokens live only in Vercel env vars, never in code, never logged.
 *
 * - Telegram: bot token from @BotFather (free). The bot can only message
 *   a chat that messaged it first — the user sends /start to the bot,
 *   then Zaara can send alerts to that chat ID.
 * - WhatsApp: Meta WhatsApp Business API — needs a Meta Business app,
 *   a WhatsApp Business number (phone_number_id) and a token. In test
 *   mode only registered recipient numbers work; production needs
 *   Business verification. This is Meta's rule, not Zaara's.
 */

async function timedFetch(url: string, init: RequestInit, ms = 8000): Promise<Response | null> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  } catch {
    return null;
  }
}

/* ------------------------------ Telegram ------------------------------ */

export async function telegramGetMe(): Promise<{ ok: boolean; username?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false };
  const res = await timedFetch(`https://api.telegram.org/bot${token}/getMe`, { method: "GET" });
  if (!res || !res.ok) return { ok: false };
  const data = (await res.json().catch(() => ({}))) as {
    result?: { username?: string };
  };
  return { ok: true, username: data.result?.username };
}

export async function telegramSend(chatId: string, text: string): Promise<{ ok: boolean; status: number }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, status: 0 };
  const res = await timedFetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
  });
  if (!res) return { ok: false, status: 0 };
  return { ok: res.ok, status: res.status };
}

/* ------------------------------ WhatsApp ------------------------------ */

export async function whatsappGetNumber(): Promise<{ ok: boolean; displayNumber?: string }> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false };
  const res = await timedFetch(
    `https://graph.facebook.com/v21.0/${phoneId}?fields=display_phone_number`,
    { method: "GET", headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res || !res.ok) return { ok: false };
  const data = (await res.json().catch(() => ({}))) as { display_phone_number?: string };
  return { ok: true, displayNumber: data.display_phone_number };
}

export async function whatsappSend(to: string, text: string): Promise<{ ok: boolean; status: number }> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, status: 0 };
  const res = await timedFetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: text.slice(0, 4000) },
    }),
  });
  if (!res) return { ok: false, status: 0 };
  return { ok: res.ok, status: res.status };
}
