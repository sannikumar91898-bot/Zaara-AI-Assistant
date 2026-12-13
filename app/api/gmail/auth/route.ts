import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { gmailAuthUrl } from "@/lib/gmail-server";
import type { GoogleConnectorKind } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/gmail/auth[?for=calendar|drive|youtube|sheets] — start Google OAuth.
 * Redirects the user to Google's consent screen (scopes: gmail.readonly
 * + gmail.send, plus the extra scope the connector asked for, so one
 * token can cover Gmail + Calendar + Drive + YouTube after re-consent).
 * access_type=offline so a refresh token is issued.
 * Without GOOGLE_CLIENT_ID configured, a browser navigation is sent back
 * to /connectors?gmail=not-configured (friendly Hindi message there,
 * never raw JSON); machines asking for JSON keep the 503 JSON error.
 * A random state is kept in a short-lived httpOnly cookie and checked
 * by the callback (CSRF protection). The `for` value rides in a second
 * short-lived cookie so the callback knows which scopes were granted.
 */
const FOR_VALUES: GoogleConnectorKind[] = ["calendar", "drive", "youtube", "sheets"];

export async function GET(req: NextRequest) {
  const state = randomUUID();
  const rawFor = req.nextUrl.searchParams.get("for");
  const forConnector: GoogleConnectorKind | null = FOR_VALUES.includes(
    rawFor as GoogleConnectorKind,
  )
    ? (rawFor as GoogleConnectorKind)
    : null;
  const url = gmailAuthUrl(req, state, forConnector);
  if (!url) {
    // A browser navigation (user tapped Connect) must NEVER see raw JSON —
    // send them back to the Connectors page, which shows a friendly
    // Hindi message. Machines asking for JSON keep the 503 JSON error.
    // FIX (live failure 2026-12-10): some in-app webviews send Accept:
    // */* (or none) instead of text/html — that used to get the raw
    // JSON black screen. Only an explicit application/json ask gets JSON.
    const accept = req.headers.get("accept") ?? "";
    if (!accept.includes("application/json")) {
      const back = new URL("/connectors", req.url);
      back.searchParams.set("gmail", "not-configured");
      if (forConnector) back.searchParams.set("for", forConnector);
      return NextResponse.redirect(back);
    }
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
  if (forConnector) {
    res.cookies.set("zaara_oauth_for", forConnector, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/gmail/callback",
      maxAge: 600,
    });
  }
  return res;
}
