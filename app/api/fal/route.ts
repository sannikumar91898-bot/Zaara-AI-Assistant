import { NextRequest, NextResponse } from "next/server";
import { falReasonText, getFalJob, submitFalJob } from "@/lib/fal";
import type { FalKind } from "@/lib/fal-intent";
import { FAL_CONFIG } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Submit + status checks are quick — the queue does the slow work. */
export const maxDuration = 60;

type Locale = "hi" | "en";

function noKeyMessage(locale: Locale): string {
  return locale === "hi"
    ? "fal.ai ki key nahi mili — Vercel env me FAL_KEY daalo, phir main tumhari photo se image/video bana paungi. Key tumhare apne fal.ai account ki hai; main use kabhi chat me nahi maangti."
    : "No fal.ai key found — add FAL_KEY in the Vercel env, then I can make images/videos from your photo. The key is from your own fal.ai account; I never ask for it in chat.";
}

/**
 * LIVE FIX 2026-12-11: failures used to return only the generic
 * "ban nahi paya", hiding the real cause (credits? bad key? model
 * refusal?). The reason is now the `error` itself, with the stable
 * `code` alongside — the client shows it, so the next failure is
 * diagnosable from the phone itself. The fal.ai detail is sanitised
 * in lib/fal.ts (no keys, no UUIDs) before it ever leaves the server.
 */
function failBody(locale: Locale, code: string, detail?: string) {
  return {
    error: falReasonText(code, locale),
    code,
    ...(detail ? { detail } : {}),
  };
}

function isFalKind(value: unknown): value is FalKind {
  return value === "image" || value === "video";
}

function localeFrom(value: unknown): Locale {
  return value === "en" ? "en" : "hi";
}

/**
 * POST /api/fal { kind: "image"|"video", prompt, image (data URL), locale? }
 * → 202 { requestId, status: "processing", kind }
 * The photo must be the user's OWN photo of themself; the key comes
 * only from the server env (FAL_KEY). No key → 503 with an honest
 * message, nothing is queued, nothing is charged.
 */
export async function POST(req: NextRequest) {
  let body: { kind?: unknown; prompt?: unknown; image?: unknown; locale?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const locale = localeFrom(body.locale);
  if (!isFalKind(body.kind)) {
    return NextResponse.json({ error: 'kind must be "image" or "video".' }, { status: 400 });
  }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return NextResponse.json({ error: "No prompt provided." }, { status: 400 });
  }
  if (prompt.length > FAL_CONFIG.maxPromptChars) {
    return NextResponse.json({ error: "Prompt is too long." }, { status: 400 });
  }
  const image = typeof body.image === "string" ? body.image : "";
  if (!image.startsWith("data:image/")) {
    return NextResponse.json({ error: "No photo attached — attach your own photo first." }, { status: 400 });
  }
  if (image.length > FAL_CONFIG.maxImageChars) {
    return NextResponse.json({ error: "Photo is too large — please send a smaller one." }, { status: 400 });
  }

  const result = await submitFalJob(body.kind, prompt, image);
  if (!result.ok) {
    if (result.noKey) {
      return NextResponse.json({ error: noKeyMessage(locale), noKey: true }, { status: 503 });
    }
    return NextResponse.json(failBody(locale, result.error, result.detail), { status: 502 });
  }
  return NextResponse.json(
    { requestId: result.requestId, status: "processing", kind: body.kind },
    { status: 202 },
  );
}

/**
 * GET /api/fal?request_id=...&kind=image|video
 * → { status: "processing"|"done"|"failed", imageUrl?, videoUrl?, error? }
 * The client polls this every few seconds until done/failed.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const locale = localeFrom(params.get("locale"));
  const requestId = params.get("request_id") ?? "";
  const kindParam = params.get("kind") ?? "";
  if (!requestId || !isFalKind(kindParam)) {
    return NextResponse.json({ error: "request_id and kind are required." }, { status: 400 });
  }
  const result = await getFalJob(kindParam, requestId);
  if (!result.ok) {
    if (result.noKey) {
      return NextResponse.json({ error: noKeyMessage(locale), noKey: true }, { status: 503 });
    }
    return NextResponse.json(failBody(locale, result.error, result.detail), { status: 502 });
  }
  if (result.status === "failed") {
    // The real reason, not the generic line — e.g. credits khatm,
    // key galat, ya model ne mana kiya.
    const code = typeof result.error === "string" ? result.error : "fal-failed";
    return NextResponse.json({
      status: "failed",
      ...failBody(locale, code, result.detail),
    });
  }
  if (result.status === "done") {
    return NextResponse.json({
      status: "done",
      ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
      ...(result.videoUrl ? { videoUrl: result.videoUrl } : {}),
    });
  }
  return NextResponse.json({ status: "processing" });
}
