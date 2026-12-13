import { NextResponse } from "next/server";
import { engineStatuses } from "@/lib/backup-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/health — liveness + engine connected booleans. No secrets. */
export async function GET() {
  const engines = engineStatuses(process.env);
  return NextResponse.json({
    ok: true,
    app: "Zaara",
    version: "1.0.0",
    chatServiceConnected: engines.some((e) => e.connected),
    engines: engines.map((e) => ({ id: e.id, label: e.label, role: e.role, connected: e.connected })),
    time: new Date().toISOString(),
  });
}
