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
    // Coming-soon connectors: env-key PRESENCE only (booleans). Even
    // when keys exist the state stays Coming Soon in the UI until the
    // OAuth flow itself is built — keys alone never mean Connected.
    envConfigured: {
      facebook: Boolean(process.env.FACEBOOK_PAGE_ACCESS_TOKEN && process.env.FACEBOOK_PAGE_ID),
      messenger: Boolean(process.env.MESSENGER_PAGE_ACCESS_TOKEN),
      threads: Boolean(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID),
      spotify: Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET),
      canva: Boolean(process.env.CANVA_CLIENT_ID && process.env.CANVA_CLIENT_SECRET),
      dropbox: Boolean(process.env.DROPBOX_APP_KEY && process.env.DROPBOX_APP_SECRET),
      zoom: Boolean(process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET),
      "meta-business": Boolean(process.env.META_BUSINESS_ACCESS_TOKEN && process.env.META_BUSINESS_ID),
      peloton: Boolean(process.env.PELOTON_ACCESS_TOKEN),
      "eight-sleep": Boolean(process.env.EIGHT_SLEEP_ACCESS_TOKEN),
    },
    whatsapp: {
      configured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      connected: whatsapp.ok,
      number: whatsapp.displayNumber ?? null,
    },
  });
}
