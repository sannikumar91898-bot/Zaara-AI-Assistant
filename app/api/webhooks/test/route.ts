import { NextRequest, NextResponse } from "next/server";
import { isBlockedHost } from "@/lib/browse";
import { rateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/webhooks/test { url } — fire one test event at a custom
 * webhook URL (Zapier / Make / own API). The URL comes from the USER's
 * own device list — the server stores nothing. Private/local addresses
 * are refused (no SSRF through Zaara's server). Returns the target's
 * HTTP status, honestly — a failing webhook is reported, never faked.
 */
function isPublicHttpUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  // Phase 14: reuse the full browse SSRF blocklist (loopback, private,
  // link-local, CGNAT, cloud metadata, metadata.google.internal).
  return !isBlockedHost(u.hostname);
}

export async function POST(req: NextRequest) {
  if (rateLimited(req, "webhook-test", 10)) {
    return NextResponse.json({ error: "rate-limited", message: "Bahut zyada test ho gaye, ek minute ruko." }, { status: 429 });
  }
  let body: { url?: string };
  try {
    body = (await req.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const url = (body.url ?? "").trim();
  if (!url || !isPublicHttpUrl(url)) {
    return NextResponse.json(
      { error: "bad-url", message: "Sirf public http/https URL par test bheja ja sakta hai." },
      { status: 400 },
    );
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "zaara.test",
        text: "Zaara se test — webhook kaam kar raha hai.",
        at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "manual",
    });
  } catch {
    return NextResponse.json(
      { error: "webhook-unreachable", message: "Webhook tak pahunch nahi paya." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: res.ok, status: res.status });
}
