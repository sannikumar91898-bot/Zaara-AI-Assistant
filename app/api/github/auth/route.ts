import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/auth — start GitHub OAuth for the Connectors page.
 * Needs a GitHub OAuth App (free, github.com/settings/developers):
 * GITHUB_CLIENT_ID + GITHUB_CLIENT_SECRET in Vercel env, with the
 * callback URL https://<site>/api/github/callback registered.
 * Without the client ID, a browser navigation goes back to
 * /connectors?github=not-configured (friendly message there, never raw
 * JSON); machines asking for JSON keep the 503 JSON error.
 * State is kept in a short-lived httpOnly cookie (CSRF protection).
 */
export async function GET(req: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    // Same fix as /api/gmail/auth: only an explicit application/json
    // ask gets JSON — browsers and in-app webviews (Accept: */* or
    // none) go back to the Connectors page with a friendly message.
    const accept = req.headers.get("accept") ?? "";
    if (!accept.includes("application/json")) {
      return NextResponse.redirect(new URL("/connectors?github=not-configured", req.url));
    }
    return NextResponse.json(
      {
        error: "github-not-configured",
        message:
          "GitHub connect is not set up yet. The site owner needs to add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.",
      },
      { status: 503 },
    );
  }
  const state = randomUUID();
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const redirectUri = `${base.replace(/\/$/, "")}/api/github/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "public_repo read:user",
    state,
  });
  const res = NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`,
  );
  res.cookies.set("zaara_github_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/github/callback",
    maxAge: 600,
  });
  return res;
}
