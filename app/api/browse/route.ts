import { NextRequest, NextResponse } from "next/server";
import { fetchPage } from "@/lib/browse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/browse?url=... — Zaara's in-app browser power.
 * Reads a public page server-side (title / description / text
 * excerpt / links, plus YouTube oEmbed for video URLs) and returns
 * it as JSON. Private addresses are refused by lib/browse.ts (SSRF
 * guards), and any fetch failure returns { ok: false, error } —
 * never invented content. No keys, no secrets, nothing logged.
 */
export async function GET(req: NextRequest) {
  const url = (req.nextUrl.searchParams.get("url") ?? "").trim();
  if (!url) {
    return NextResponse.json({ ok: false, error: "no URL given — add ?url=https://... " }, { status: 400 });
  }
  if (url.length > 2000) {
    return NextResponse.json({ ok: false, error: "URL is too long" }, { status: 400 });
  }
  const result = await fetchPage(url);
  return NextResponse.json(result);
}
