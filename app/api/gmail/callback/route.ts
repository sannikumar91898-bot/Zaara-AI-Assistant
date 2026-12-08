import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForTokens, fetchGmailEmail, gmailRedirectUri } from "@/lib/gmail-server";
import { GMAIL_STORAGE_KEY, type GmailConnection } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/gmail/callback — Google redirects here after consent.
 * Verifies the state cookie, exchanges the one-time code for tokens
 * server-side, then hands the tokens to the USER's own browser: a tiny
 * HTML page saves them in localStorage and replaces the URL with
 * /connectors at once, where the Connected state shows. Tokens are never
 * logged, never written to a file, and never sent anywhere except the
 * browser that just consented.
 * Any failure redirects to /connectors?gmail=error (no crash, no details
 * leaked).
 */
export async function GET(req: NextRequest) {
  const fail = () => NextResponse.redirect(new URL("/connectors?gmail=error", req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (req.nextUrl.searchParams.get("error") || !code || !state) return fail();

  const expectedState = req.cookies.get("zaara_gmail_oauth_state")?.value;
  if (!expectedState || expectedState !== state) return fail();

  const tokens = await exchangeCodeForTokens(code, gmailRedirectUri(req));
  if (!tokens) return fail();
  const email = await fetchGmailEmail(tokens.access_token);
  if (!email) return fail();

  const connection: GmailConnection = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    email,
    expiresAt: Date.now() + tokens.expires_in * 1000,
  };
  // Escape "<" so no token value can break out of the inline script.
  const payload = JSON.stringify(connection).replace(/</g, "\\u003c");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Connecting Gmail…</title></head><body><script>
    try { localStorage.setItem(${JSON.stringify(GMAIL_STORAGE_KEY)}, ${payload}); } catch (e) {}
    location.replace("/connectors?gmail=connected");
  </script><p>Connecting Gmail…</p></body></html>`;
  const res = new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
  res.cookies.set("zaara_gmail_oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/gmail/callback",
    maxAge: 0,
  });
  return res;
}
