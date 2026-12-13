import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** GET /api/push/config — Phase 23 door state. Public key only when set; private never leaves server. */
export async function GET() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
  const configured = Boolean(publicKey && process.env.VAPID_PRIVATE_KEY);
  return NextResponse.json({ configured, publicKey: configured ? publicKey : null, note: configured ? "Push door ready; backend subscription store is the next step." : "Web Push not set up yet — owner adds VAPID keys in Vercel." });
}
