import { NextRequest, NextResponse } from "next/server";
import { GITHUB_STORAGE_KEY, type GithubConnection } from "@/lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/callback — GitHub redirects here after consent.
 * Verifies state, exchanges the one-time code for a token server-side
 * (client secret never leaves the server), fetches the login, then hands
 * the token to the USER's own browser: a tiny HTML page saves it in
 * localStorage and replaces the URL with /connectors at once.
 * Any failure redirects to /connectors?github=error (no crash, no
 * details leaked).
 */
export async function GET(req: NextRequest) {
  const fail = () => NextResponse.redirect(new URL("/connectors?github=error", req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (req.nextUrl.searchParams.get("error") || !code || !state) return fail();

  const expectedState = req.cookies.get("zaara_github_oauth_state")?.value;
  if (!expectedState || expectedState !== state) return fail();

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail();

  let tokenRes: Response;
  try {
    tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });
  } catch {
    return fail();
  }
  if (!tokenRes.ok) return fail();
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
  const accessToken = tokenData.access_token;
  if (!accessToken) return fail();

  let userRes: Response;
  try {
    userRes = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json" },
    });
  } catch {
    return fail();
  }
  if (!userRes.ok) return fail();
  const user = (await userRes.json()) as { login?: string; avatar_url?: string };
  if (!user.login) return fail();

  const connection: GithubConnection = {
    accessToken,
    login: user.login,
    avatarUrl: user.avatar_url,
  };
  const payload = JSON.stringify(connection).replace(/</g, "\\u003c");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Connecting GitHub…</title></head><body><script>
    try { localStorage.setItem(${JSON.stringify(GITHUB_STORAGE_KEY)}, ${payload}); } catch (e) {}
    location.replace("/connectors?github=connected");
  </script><p>Connecting GitHub…</p></body></html>`;
  const res = new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
  res.cookies.set("zaara_github_oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/github/callback",
    maxAge: 0,
  });
  return res;
}
