import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/health — liveness check. No secrets are exposed here. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "Zaara",
    version: "1.0.0",
    chatServiceConnected: Boolean(process.env.GROQ_API_KEY),
    time: new Date().toISOString(),
  });
}
