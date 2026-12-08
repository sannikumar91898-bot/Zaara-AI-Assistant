import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { gmailAuthUrl } from "@/lib/gmail-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/gmail/auth — start Google OAuth for Gmail.
 * Redirects the user to Google's consent screen (scopes: gmail.readonly
 * + gmail.send, access_type=offline so a refresh token is issued).
 * Without GOOGLE_CLIENT_ID configured, answers a clean 503 JSON error
 * instead of redirecting anywhere. A random state is kept in a short-lived
 * httpOnly cookie and checked by the callback (CSRF protection).
 */
export async function GET(req: NextRequest) {
  const state = randomUUID();
  const url = gmailAuthUrl(req, state);
  if (!url) {
    return NextResponse.json(
      {
        error: "gmail-not-configured",
        message:
          "Gmail connect is not set up yet. The site owner needs to add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
      },
      { status: 503 },
    );
  }
  const res = NextResponse.redirect(url);
  res.cookies.set("zaara_gmail_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/gmail/callback",
    maxAge: 600,
  });
  return res;
}
