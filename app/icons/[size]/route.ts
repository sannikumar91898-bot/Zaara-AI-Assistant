import { AVATAR_ICON_PNG_BASE64 } from "@/lib/avatar-icon";

export const runtime = "nodejs";

/** Phase 8 — PWA icon: the existing Zaara avatar as a 512x512 PNG
 *  (lib/avatar-icon.ts, generated from public/avatar/zaara-face.webp).
 *  192/180 requests receive the same PNG; browsers scale it down.
 *  No new face. */
const ALLOWED = new Set([180, 192, 512]);

export async function GET(_req: Request, { params }: { params: { size: string } }) {
  const size = Number(params.size);
  if (!ALLOWED.has(size)) return new Response("Unknown icon size", { status: 404 });
  const png = Buffer.from(AVATAR_ICON_PNG_BASE64, "base64");
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
