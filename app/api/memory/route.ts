import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Memory API — V1 is local-first, so the server stores nothing.
 * This route validates a memory entry and confirms the shape the
 * client keeps on the device. A later version can persist these rows.
 * DELETE is honest too: there is nothing on the server to delete, so
 * it says so and tells the client to clear the device instead.
 */
interface MemoryRequestBody {
  key?: string;
  value?: string;
}

const MAX_KEY_LENGTH = 64;
const MAX_VALUE_LENGTH = 500;
const KEY_PATTERN = /^[A-Za-z0-9._-]+$/;

const LOCAL_NOTE = "V1 keeps memory on the user's device. The server does not store it.";

function invalid(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  let body: MemoryRequestBody;
  try {
    body = (await req.json()) as MemoryRequestBody;
  } catch {
    return invalid("Invalid request body.");
  }

  const key = body.key?.trim();
  const value = body.value?.trim();
  if (!key || !value) {
    return invalid("Both key and value are required.");
  }
  if (!KEY_PATTERN.test(key)) {
    return invalid("Key may only use letters, numbers, dot, dash and underscore.");
  }
  if (key.length > MAX_KEY_LENGTH || value.length > MAX_VALUE_LENGTH) {
    return invalid("Entry is too long.");
  }

  return NextResponse.json({
    ok: true,
    stored: "local",
    serverStored: false,
    key,
    note: LOCAL_NOTE,
  });
}

export async function GET() {
  return NextResponse.json({
    stored: "local",
    serverStored: false,
    note: LOCAL_NOTE,
  });
}

export async function DELETE() {
  return NextResponse.json({
    ok: true,
    stored: "local",
    serverStored: false,
    deletedOnServer: false,
    note: "The server stores nothing, so there is nothing to delete here. Clear memory from Settings on your device.",
  });
}
