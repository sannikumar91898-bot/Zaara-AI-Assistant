import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/user — V1 user profile.
 * The profile lives on the device in V1; the server keeps no user record.
 * This route documents that contract for the client.
 */
export async function GET() {
  return NextResponse.json({
    stored: "local",
    profile: null,
    note: "V1 keeps the user profile on the device. The server stores no user record yet.",
  });
}
