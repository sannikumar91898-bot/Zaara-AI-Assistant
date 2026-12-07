import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/login — V1 guest login.
 * A display name only; no password in V1. Returns a local session token
 * the client keeps on the device. Real accounts come later.
 */
interface LoginRequestBody {
  name?: string;
}

export async function POST(req: NextRequest) {
  let body: LoginRequestBody;
  try {
    body = (await req.json()) as LoginRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  if (name.length > 60) {
    return NextResponse.json({ error: "Name is too long." }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    guest: name === "",
    name: name || null,
    sessionToken: randomUUID(),
    note: "V1 guest session — stored on this device only. No password, no server account yet.",
  });
}
