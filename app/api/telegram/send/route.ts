import { NextRequest, NextResponse } from "next/server";
import { telegramSend } from "@/lib/messaging-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/telegram/send { chatId, text } — send one Telegram alert
 * through SANNI's own bot (TELEGRAM_BOT_TOKEN in Vercel env).
 * The chat must have messaged the bot first (/start) — Telegram's rule.
 * No token is ever logged or returned.
 */
export async function POST(req: NextRequest) {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    return NextResponse.json(
      { error: "telegram-not-configured", message: "Telegram bot token Vercel me nahi hai." },
      { status: 503 },
    );
  }
  let body: { chatId?: string; text?: string };
  try {
    body = (await req.json()) as { chatId?: string; text?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const chatId = (body.chatId ?? "").trim();
  const text = (body.text ?? "").trim();
  if (!chatId || !text) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const result = await telegramSend(chatId, text);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: "telegram-error",
        message:
          result.status === 400
            ? "Telegram ne mana kar diya — chat ne bot ko /start bheja hai kya? Chat ID check karo."
            : "Telegram ne jawab nahi diya.",
      },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
