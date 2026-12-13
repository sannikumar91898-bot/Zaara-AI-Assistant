import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/rate-limit";
import { checkSendAuth } from "@/lib/auth-doors";
import { whatsappSend } from "@/lib/messaging-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/send { to, text } — send one WhatsApp message
 * through SANNI's own Business number (WHATSAPP_TOKEN +
 * WHATSAPP_PHONE_NUMBER_ID in Vercel env). `to` must be in E.164 format
 * (e.g. 919876543210). In Meta test mode only registered numbers work.
 * No token is ever logged or returned.
 */
export async function POST(req: NextRequest) {
  // Phase 14: slow abuse of SANNI's own bot/number (per-IP, in-memory).
  // Phase 16: owner-token door when ZAARA_SEND_TOKEN is set.
  if (!checkSendAuth(req, process.env).ok) {
    return NextResponse.json({ error: "unauthorized", message: "Send token galat ya missing hai." }, { status: 401 });
  }
  if (rateLimited(req, "whatsapp-send", 10)) {
    return NextResponse.json({ error: "rate-limited", message: "Bahut zyada message ho gaye, ek minute ruko." }, { status: 429 });
  }
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    return NextResponse.json(
      { error: "whatsapp-not-configured", message: "WhatsApp Business token Vercel me nahi hai." },
      { status: 503 },
    );
  }
  let body: { to?: string; text?: string };
  try {
    body = (await req.json()) as { to?: string; text?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const to = (body.to ?? "").trim().replace(/[^0-9]/g, "");
  const text = (body.text ?? "").trim().slice(0, 2000);
  if (!to || !text) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const result = await whatsappSend(to, text);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: "whatsapp-error",
        message:
          result.status === 400
            ? "WhatsApp ne mana kar diya — test mode me sirf registered number par jata hai."
            : "WhatsApp ne jawab nahi diya.",
      },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
