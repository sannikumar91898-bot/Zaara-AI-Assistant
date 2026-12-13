import { NextResponse } from "next/server";
import { engineStatuses } from "@/lib/backup-engine";
import { cronSecretConfigured, sendTokenConfigured } from "@/lib/auth-doors";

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
    // Phase 16/17 honest door states — booleans only, never values.
    doors: {
      falConfigured: Boolean(process.env.FAL_KEY || process.env.FAL_API_KEY),
      sendTokenConfigured: sendTokenConfigured(process.env),
      cronSecretConfigured: cronSecretConfigured(process.env),
      // Phases 23/24/29 honest doors — booleans only.
      pushConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
      emailLoginBackendConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
      deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
      qwenConfigured: Boolean(process.env.QWEN_API_KEY),
      // NASA live data door — boolean only, key never leaves server.
      nasaConfigured: Boolean(process.env.NASA_API_KEY),
    },
    time: new Date().toISOString(),
  });
}
