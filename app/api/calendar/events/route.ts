import { NextRequest, NextResponse } from "next/server";
import { listCalendarEvents } from "@/lib/google-apis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/calendar/events — upcoming events for the USER's own token. */
function bearerToken(req: NextRequest): string | null {
  const match = /^Bearer\s+(.+)$/.exec(req.headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "calendar-not-connected", message: "Google Account connect karo pehle." },
      { status: 401 },
    );
  }
  const result = await listCalendarEvents(token, 5);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.status === 401 ? "calendar-token-expired" : "calendar-error",
        message:
          result.status === 401
            ? "Calendar session khatam ho gaya — dobara connect karo."
            : "Calendar ne jawab nahi diya — scope check karo (calendar.readonly).",
      },
      { status: result.status === 401 ? 401 : 502 },
    );
  }
  return NextResponse.json({ events: result.items });
}
