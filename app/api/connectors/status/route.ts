import { NextResponse } from "next/server";
import { instagramStatus, youtubeStatus } from "@/lib/publish";
import { telegramGetMe, whatsappGetNumber } from "@/lib/messaging-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/connectors/status — honest, secret-free connection status
 * for the Connectors page. Returns only booleans + human-readable
 * reasons/steps; tokens and client secrets never leave the server.
 * YouTube/Instagram are "connected" only when their OAuth tokens are
 * actually present in server env vars — never faked from the client.
 * Telegram/WhatsApp are checked live (getMe / phone number) when their
 * tokens exist; a bad token reports "configured but unreachable".
 */
export async function GET() {
  const [telegram, whatsapp] = await Promise.all([telegramGetMe(), whatsappGetNumber()]);
  return NextResponse.json({
    gmailConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
    githubConfigured: Boolean(process.env.GITHUB_CLIENT_ID),
    youtube: youtubeStatus(),
    instagram: instagramStatus(),
    telegram: {
      configured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      connected: telegram.ok,
      username: telegram.username ?? null,
    },
    whatsapp: {
      configured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      connected: whatsapp.ok,
      number: whatsapp.displayNumber ?? null,
    },
  });
}
