import { NextRequest, NextResponse } from "next/server";
import { parseSpreadsheetId, readSpreadsheet } from "@/lib/google-apis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/sheets/read?id=<spreadsheet link or ID> — read the first
 * rows of ONE sheet the USER chose, with the USER's own token
 * (spreadsheets.readonly). Read-only; server stores nothing.
 */
function bearerToken(req: NextRequest): string | null {
  const match = /^Bearer\s+(.+)$/.exec(req.headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "sheets-not-connected", message: "Google Sheets connect karo pehle." },
      { status: 401 },
    );
  }
  const id = parseSpreadsheetId(req.nextUrl.searchParams.get("id") ?? "");
  if (!id) {
    return NextResponse.json(
      {
        error: "sheets-bad-id",
        message: "Spreadsheet ka sahi link ya ID dalo — Google Sheets kholo, link copy karke yahan paste karo.",
      },
      { status: 400 },
    );
  }
  const result = await readSpreadsheet(token, id);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.status === 401 ? "sheets-token-expired" : "sheets-error",
        message:
          result.status === 401
            ? "Sheets session khatam ho gaya — dobara connect karo."
            : result.status === 403
              ? "Is sheet ki permission nahi mili — wahi Google account use karo jisme sheet hai, aur Sheets API enable check karo."
              : result.status === 404
                ? "Sheet nahi mili — link dobara check karo."
                : "Sheets ne jawab nahi diya — thodi der baad phir try karo.",
      },
      { status: result.status === 401 ? 401 : 502 },
    );
  }
  return NextResponse.json({ sheet: result.sheet });
}
