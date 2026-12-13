import { NextRequest, NextResponse } from "next/server";
import { fetchNasa, nasaConfigured, type NasaKind } from "@/lib/nasa";
import { rateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const KINDS: NasaKind[] = ["apod", "neows", "donki", "eonet"];

/**
 * GET /api/nasa?kind=apod|neows|donki|eonet — live NASA data fetched
 * server-side with SANNI's NASA_API_KEY from Vercel env. The key is
 * never returned, logged, or sent anywhere except api.nasa.gov.
 * Without a kind, returns door state only: { configured: boolean }.
 * Honest failure: ok:false with the reason, never invented data.
 */
export async function GET(req: NextRequest) {
  const kindParam = req.nextUrl.searchParams.get("kind");
  if (!kindParam) {
    return NextResponse.json({ ok: true, configured: nasaConfigured(), kinds: KINDS });
  }
  if (!KINDS.includes(kindParam as NasaKind)) {
    return NextResponse.json({ ok: false, error: "Unknown kind. Use apod, neows, donki or eonet." }, { status: 400 });
  }
  if (rateLimited(req, "nasa", 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many NASA lookups — wait a minute and try again." }, { status: 429 });
  }
  const result = await fetchNasa(kindParam as NasaKind);
  return NextResponse.json(result, { status: result.ok ? 200 : result.noKey ? 503 : 502 });
}
