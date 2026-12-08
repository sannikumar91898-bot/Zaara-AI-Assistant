import { NextRequest, NextResponse } from "next/server";
import { listInboxMessages, sendGmailMessage } from "@/lib/gmail-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Gmail calls are quick, but give metadata fetches room on slow networks. */
export const maxDuration = 30;

/**
 * Gmail proxy — forwards the USER's own access token (Authorization:
 * Bearer <token>) to gmail.googleapis.com. The server stores no tokens
 * and knows no passwords; without a token it answers 401 with a clean
 * JSON error. An expired token gets a 401 that tells the client to
 * refresh or reconnect — never a crash, never a leaked token.
 * The actual Gmail calls live in lib/gmail-server.ts, shared with the
 * chat route (voice-first control) — this route is a thin wrapper.
 */
function bearerToken(req: NextRequest): string | null {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/.exec(header);
  return match?.[1] ?? null;
}

function gmailError(status: number): NextResponse {
  if (status === 401) {
    return NextResponse.json(
      { error: "gmail-token-expired", message: "Your Gmail connection expired. Please reconnect Gmail in Settings." },
      { status: 401 },
    );
  }
  if (status === 403) {
    return NextResponse.json(
      { error: "gmail-forbidden", message: "Gmail refused this request. Check the Google Cloud consent and scopes." },
      { status: 403 },
    );
  }
  return NextResponse.json(
    { error: "gmail-error", message: "Gmail did not answer. Please try again." },
    { status: 502 },
  );
}

/**
 * GET /api/gmail/messages?maxResults=10&q=… — list inbox messages
 * (From / Subject / Date / snippet). maxResults is clamped to 1–25.
 * NOTE: `q` is accepted for a future search UI; listing ignores it for
 * now and always returns the newest inbox mail.
 */
export async function GET(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "gmail-not-connected", message: "Connect Gmail in Settings first." },
      { status: 401 },
    );
  }
  const maxResults = Math.min(
    Math.max(Number(req.nextUrl.searchParams.get("maxResults") ?? "10") || 10, 1),
    25,
  );
  const result = await listInboxMessages(token, maxResults);
  if (!result.ok) return gmailError(result.status);
  return NextResponse.json({ messages: result.messages });
}

/**
 * POST /api/gmail/messages { to, subject, body } — send one email.
 * Callers must confirm with the user first (confirmation rule) — this
 * route itself never asks; the chat flow owns the "Bhej dun?" step.
 */
export async function POST(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "gmail-not-connected", message: "Connect Gmail in Settings first." },
      { status: 401 },
    );
  }
  let body: { to?: string; subject?: string; body?: string };
  try {
    body = (await req.json()) as { to?: string; subject?: string; body?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const to = (body.to ?? "").trim();
  const subject = (body.subject ?? "").trim();
  const text = body.body ?? "";
  if (!to || !subject || !text.trim()) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const result = await sendGmailMessage(token, { to, subject, body: text });
  if (!result.ok) return gmailError(result.status);
  return NextResponse.json({ id: result.id });
}
