import { NextRequest, NextResponse } from "next/server";
import { fetchLatestTois } from "@/lib/exoplanet-live";
import { rateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * GET /api/exoplanet?limit=8 — latest TESS Objects of Interest,
 * live from the NASA Exoplanet Archive TAP `toi` table with an
 * ExoFOP-TESS fallback. Public data, no API key. Honest failure:
 * ok:false with the reason, never an invented candidate.
 * A TOI is a candidate, not a discovery.
 */
export async function GET(req: NextRequest) {
  if (rateLimited(req, "exoplanet-toi", 20, 60_000)) {
    return NextResponse.json(
      { ok: false, error: "Too many TOI lookups — wait a minute and try again.", tois: [] },
      { status: 429 },
    );
  }
  const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "8");
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(25, limitParam)) : 8;
  const result = await fetchLatestTois(limit);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
