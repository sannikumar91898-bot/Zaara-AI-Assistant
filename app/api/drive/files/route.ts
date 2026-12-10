import { NextRequest, NextResponse } from "next/server";
import { listDriveFiles } from "@/lib/google-apis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/drive/files?q=… — the USER's Drive files (read-only). */
function bearerToken(req: NextRequest): string | null {
  const match = /^Bearer\s+(.+)$/.exec(req.headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "drive-not-connected", message: "Google Drive connect karo pehle." },
      { status: 401 },
    );
  }
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const result = await listDriveFiles(token, q, 10);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.status === 401 ? "drive-token-expired" : "drive-error",
        message:
          result.status === 401
            ? "Drive session khatam ho gaya — dobara connect karo."
            : "Drive ne jawab nahi diya — scope check karo (drive.readonly).",
      },
      { status: result.status === 401 ? 401 : 502 },
    );
  }
  return NextResponse.json({ files: result.items });
}
