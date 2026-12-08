import { NextRequest, NextResponse } from "next/server";
import { refreshAccessToken } from "@/lib/gmail-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/gmail/refresh { refreshToken } -> { accessToken, expiresAt }.
 * The access token lives ~1 hour; the refresh token (issued because the
 * auth flow uses access_type=offline) renews it without asking the user
 * to reconnect. The client secret stays on the server — the browser
 * never sees it. Clean JSON errors, no crash, when anything is missing.
 */
export async function POST(req: NextRequest) {
  let body: { refreshToken?: string };
  try {
    body = (await req.json()) as { refreshToken?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (!body.refreshToken) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const tokens = await refreshAccessToken(body.refreshToken);
  if (!tokens) {
    return NextResponse.json(
      { error: "gmail-refresh-failed", message: "Gmail session could not be renewed. Please reconnect Gmail in Settings." },
      { status: 502 },
    );
  }
  return NextResponse.json({
    accessToken: tokens.access_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
  });
}
