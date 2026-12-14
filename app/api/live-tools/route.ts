import { NextRequest, NextResponse } from "next/server";
import { cleanToolArg } from "@/lib/live-tools";
import { fetchWeather } from "@/lib/weather";
import { needsWebSearch, searchWithRealSources } from "@/lib/search";
import { fetchNasa, formatNasaGuideReply, formatNasaReply } from "@/lib/nasa";
import type { NasaKind } from "@/lib/nasa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/live-tools — executes Gemini Live function calls.
 *
 * LIVE WEATHER/SEARCH FIX 2026-12-13: on a Live call Zaara said
 * she cannot do live search for weather. Now the call carries
 * get_weather (Open-Meteo, keyless) and search_web (the same
 * real-source chain chat uses) as function tools; the browser
 * forwards each toolCall here and returns our JSON to the model
 * as the toolResponse. Search keys, if set, stay in server env.
 *
 * LIVE NASA FIX 2026-12-14: satellite/NASA talk on a call got the
 * model's own-knowledge answer because the call had no NASA tool.
 * get_nasa_data now runs the same server fetchNasa as chat (key in
 * Vercel env only); satellite/menu kinds return the deterministic
 * honest guide. Shorter timeout than chat so a call never hangs.
 *
 * Guards: only the known tools, bounded args, the same
 * needsWebSearch gate as chat (general talk never searches),
 * per-IP rate limit. Failures are honest summaries the model
 * speaks plainly — never invented weather/news/price/score/NASA.
 */

const callLog = new Map<string, number[]>();
const CALL_LIMIT = 30;
const CALL_WINDOW_MS = 10 * 60 * 1000;

function callAllowed(ip: string, now: number): boolean {
  const recent = (callLog.get(ip) ?? []).filter(
    (at) => now - at < CALL_WINDOW_MS,
  );
  if (recent.length >= CALL_LIMIT) {
    callLog.set(ip, recent);
    return false;
  }
  recent.push(now);
  callLog.set(ip, recent);
  return true;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!callAllowed(ip, Date.now())) {
    return NextResponse.json({
      ok: false,
      summary:
        "Bahut zyada live search ho gaya, thodi der ruko — imaandaari se kaho, andaza mat lagao.",
    });
  }

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name : "";
  const args =
    body?.args && typeof body.args === "object" ? body.args : {};

  if (name === "get_weather") {
    const city = cleanToolArg(args.city, 80);
    const result = await fetchWeather(city);
    return NextResponse.json(result);
  }

  if (name === "search_web") {
    const query = cleanToolArg(args.query, 200);
    if (!query || !needsWebSearch(query)) {
      return NextResponse.json({
        ok: false,
        summary:
          "Ye real-time sawal nahi lagta — bina search ke apne dimaag se pyaar se jawab do. Agar user ko taaza jaankari chahiye to chat me exact command likhne ko kaho, jaise \"aaj ki khabar batao\".",
      });
    }
    try {
      const result = await searchWithRealSources(query, {
        keys: {
          tavily: process.env.TAVILY_API_KEY,
          serper: process.env.SERPER_API_KEY,
        },
      });
      if (result.sources.length === 0) {
        return NextResponse.json({
          ok: false,
          summary:
            "Search se koi bharosemand source nahi mila — imaandaari se kaho, khabar/price/score man se mat banao, aur chat me wahi sawal likhne ko kaho.",
        });
      }
      return NextResponse.json({
        ok: true,
        summary: result.text.slice(0, 1800),
        sources: result.sources
          .slice(0, 5)
          .map((s) => ({ title: s.title, url: s.url })),
      });
    } catch {
      return NextResponse.json({
        ok: false,
        summary:
          "Search abhi fail ho gaya — imaandaari se kaho aur chat me wahi sawal likhne ko kaho, andaza mat lagao.",
      });
    }
  }

  if (name === "get_nasa_data") {
    const kind = cleanToolArg(args.kind, 20).toLowerCase();
    if (kind === "satellite" || kind === "menu") {
      return NextResponse.json({
        ok: true,
        summary: formatNasaGuideReply(kind, "hi"),
      });
    }
    if (!["apod", "neows", "donki", "eonet"].includes(kind)) {
      return NextResponse.json({
        ok: false,
        summary: formatNasaGuideReply("menu", "hi"),
      });
    }
    try {
      const result = await fetchNasa(kind as NasaKind, {
        timeoutMs: 12_000,
      });
      return NextResponse.json({
        ok: result.ok,
        summary: formatNasaReply(result, "hi").slice(0, 1800),
        source: result.source,
      });
    } catch {
      return NextResponse.json({
        ok: false,
        summary:
          "NASA se abhi jawab nahi aaya — imaandaari se kaho, andaza mat lagao, aur chat me \"aaj ki NASA photo dikhao\" likhne ko kaho.",
      });
    }
  }

  return NextResponse.json(
    { ok: false, summary: "Unknown tool." },
    { status: 400 },
  );
}
