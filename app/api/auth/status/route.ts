import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** GET /api/auth/status — Phase 24 email-login door. Booleans only, no secrets. */
export async function GET() {
  const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
  return NextResponse.json({ emailLogin: configured ? "backend-ready" : "coming-soon", configured, guest: true, note: configured ? "Backend door ready; login screen is the next step." : "Email login Coming Soon — guest profile + transfer code is the real path." });
}
