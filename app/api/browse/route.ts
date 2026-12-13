import { NextRequest, NextResponse } from "next/server";
import { fetchPage, isYouTubeVideoUrl } from "@/lib/browse";
import { searchWithRealSources } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/browse?url=... — Zaara's in-app browser power.
 * Reads a public page server-side (title / description / text
 * excerpt / links, plus YouTube oEmbed for video URLs) and returns
 * it as JSON. Private addresses are refused by lib/browse.ts (SSRF
 * guards), and any fetch failure returns { ok: false, error } —
 * never invented content. No keys, no secrets, nothing logged.
 *
 * GET /api/browse?search=...&kind=web|youtube — browser-agent search
 * (free chain: DuckDuckGo Lite + Wikipedia; Tavily/Serper only when
 * SANNI sets a key in Vercel env). Returns real sources only;
 * kind=youtube keeps only real YouTube video links. Empty = honest
 * ok:false, never an invented result.
 */
export async function GET(req: NextRequest) {
  const search = (req.nextUrl.searchParams.get("search") ?? "").trim();
  if (search) {
    if (search.length > 200) {
      return NextResponse.json({ ok: false, error: "search is too long" }, { status: 400 });
    }
    const kind = req.nextUrl.searchParams.get("kind") === "youtube" ? "youtube" : "web";
    const found = await searchWithRealSources(kind === "youtube" ? `${search} site:youtube.com` : search, {
      keys: { tavily: process.env.TAVILY_API_KEY, serper: process.env.SERPER_API_KEY },
    }).catch(() => null);
    let sources = found?.sources ?? [];
    if (kind === "youtube") sources = sources.filter((s) => isYouTubeVideoUrl(s.url));
    if (sources.length === 0) {
      return NextResponse.json({
        ok: false,
        error:
          kind === "youtube"
            ? "No videos found in search right now — nothing invented. Try different words."
            : "No reliable source found right now — nothing invented. Try different words.",
        sources: [],
      });
    }
    return NextResponse.json({ ok: true, kind, query: search, sources: sources.slice(0, 6) });
  }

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
