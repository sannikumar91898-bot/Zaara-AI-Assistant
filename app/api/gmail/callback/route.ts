import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForTokens, fetchGmailEmail, gmailRedirectUri } from "@/lib/gmail-server";
import {
  GMAIL_STORAGE_KEY,
  googleAuthScopes,
  type GmailConnection,
  type GoogleConnectorKind,
} from "@/lib/gmail";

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

  // Which connector asked for this consent (if any) — its extra scope
  // is now on the token, so the Connectors page can show it connected.
  const rawFor = req.cookies.get("zaara_oauth_for")?.value;
  const forConnector: GoogleConnectorKind | null =
    rawFor === "calendar" || rawFor === "drive" || rawFor === "youtube" || rawFor === "sheets"
      ? rawFor
      : null;

  const connection: GmailConnection = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    email,
    expiresAt: Date.now() + tokens.expires_in * 1000,
    scopes: tokens.scope || googleAuthScopes(forConnector),
  };
  // Escape "<" so no token value can break out of the inline script.
  const payload = JSON.stringify(connection).replace(/</g, "\\u003c");
  const landing = forConnector
    ? `/connectors?gmail=connected&for=${forConnector}`
    : "/connectors?gmail=connected";
  // SINGLE SOURCE OF TRUTH (live failure 2026-12-10): the old page
  // saved the token and redirected to ?gmail=connected unconditionally
  // — a failed save (blocked storage, another app's webview) was
  // silently swallowed, so the banner said "connected" while every row
  // said "Not connected". Now the save is verified by reading it back:
  // only a verified save lands on ?gmail=connected; anything else
  // lands on ?gmail=save-failed, and the Connectors page only shows
  // the success banner when a stored connection really exists.
  const saveFailedLanding = "/connectors?gmail=save-failed";
  // Galti-Free 2026-12-15: merge with the stored connection for the
  // SAME account (union of scopes + keep old refresh token) instead
  // of replacing it — replacing was the false "Not connected" cause
  // after a Gmail-only reconnect dropped the YouTube scope. Mirrors
  // mergeGmailConnection in lib/gmail.ts.
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Connecting Gmail…</title></head><body><script>
    try {
      var next = ${payload};
      var key = ${JSON.stringify(GMAIL_STORAGE_KEY)};
      try {
        var prev = JSON.parse(localStorage.getItem(key) || "null");
        if (prev && prev.email && next.email && prev.email.toLowerCase() === next.email.toLowerCase()) {
          var seen = {};
          ((prev.scopes || "") + " " + (next.scopes || "")).split(/\\s+/).forEach(function (s) { if (s) seen[s] = 1; });
          next.scopes = Object.keys(seen).join(" ");
          if (!next.refreshToken && prev.refreshToken) next.refreshToken = prev.refreshToken;
        }
      } catch (e2) {}
      var merged = JSON.stringify(next);
      localStorage.setItem(key, merged);
      if (localStorage.getItem(key) !== merged) throw new Error("verify failed");
      location.replace(${JSON.stringify(landing)});
    } catch (e) {
      location.replace(${JSON.stringify(saveFailedLanding)});
    }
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
  res.cookies.set("zaara_oauth_for", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/gmail/callback",
    maxAge: 0,
  });
  return res;
}
