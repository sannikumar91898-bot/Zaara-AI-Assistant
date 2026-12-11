/**
 * fal.ai photo/video generation — SERVER ONLY. This file imports
 * @fal-ai/client and reads the key from the server environment, so it
 * must never be imported by a client component (the key would travel
 * to the browser). The API route (app/api/fal/route.ts) is the only
 * caller.
 *
 * Pattern: exactly SANNI's fal.ai snippet — `fal.subscribe` semantics
 * via the queue API (`fal.queue.submit` → poll `fal.queue.status` →
 * `fal.queue.result`), key from `FAL_KEY` (fallback `FAL_API_KEY`).
 * The route submits and returns a request_id at once; the client
 * polls for the result, so a slow video (minutes) never hits the
 * 60s serverless limit.
 *
 * Endpoints (verified against fal.ai docs 2026-12-10):
 * - Image: `fal-ai/pulid` — prompt + reference_images[{image_url}],
 *   id_scale 0.8, num_images 1. Output: { images: [{ url }] }.
 * - Video: `fal-ai/wan/v2.2-5b/image-to-video` — image_url + prompt,
 *   num_frames 81 (~5s), 24fps. Output: { video: { url } }.
 *   The old `fal-ai/wan/turbo/image-to-video` is deprecated — not used.
 * - The photo travels as a base64 data URI. fal.ai's own docs say
 *   file inputs accept "a publicly accessible URL or a Base64 data
 *   URI" (verified 2026-12-11 for Wan image-to-video), so NO storage
 *   upload step is needed — a data URI is a supported input.
 *
 * Failure transparency (LIVE FIX 2026-12-11): SANNI's video failed
 * with a generic "ban nahi paya" and nobody could tell why — the
 * route and the client both dropped fal.ai's real error. Now every
 * failure carries a stable code + a sanitised detail, and the route
 * turns the code into a plain-Hindi reason (credits khatm? key
 * galat? model ne mana kiya? photo bahut badi?). A FAILED queue job
 * also fails fast instead of looking like "processing" for ~5 min.
 *
 * Safety (hard): ONLY the user's own uploaded photo of themselves.
 * No face-swap of other people, no celebrity/politician faces, no
 * deceptive realistic media of anyone else. The UI copy says so
 * ("sirf apni khud ki photo"), and the image prompt is prefixed with
 * "The same person as in the reference photo" so the model keeps the
 * uploader's own face instead of inventing someone else's.
 * Billing: fal.ai charges per generation on SANNI's own account.
 */
import { fal } from "@fal-ai/client";
import { FAL_CONFIG } from "@/lib/config";
import type { FalKind } from "@/lib/fal-intent";

export type { FalKind } from "@/lib/fal-intent";

export type FalSubmitResult =
  | { ok: true; requestId: string; endpoint: string }
  | { ok: false; error: FalErrorCode; detail?: string; noKey?: boolean };

export type FalStatusResult =
  | {
      ok: true;
      status: "processing" | "done" | "failed";
      imageUrl?: string;
      videoUrl?: string;
      /** Machine code for the failure (see FalErrorCode). */
      error?: FalErrorCode | string;
      /** Sanitised fal.ai message — safe to show the user. */
      detail?: string;
    }
  | { ok: false; error: FalErrorCode; detail?: string; noKey?: boolean };

/**
 * Stable failure codes — the route turns these into plain-Hindi
 * reasons (falReasonText) so the user sees WHY it failed instead of
 * a generic "ban nahi paya". The raw fal.ai message travels only in
 * `detail`, sanitised (no keys, no UUIDs, max 160 chars).
 */
export type FalErrorCode =
  | "no-key"
  | "bad-image"
  | "empty-prompt"
  | "image-too-large"
  | "credits"
  | "bad-key"
  | "content-refused"
  | "validation"
  | "network"
  | "no-request-id"
  | "no-media"
  | "fal-failed";

/** Strip anything key-like (UUIDs, long tokens) from a raw error string. */
function sanitizeDetail(msg: string): string {
  return msg
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
    .replace(/\b[A-Za-z0-9_\-]{32,}\b/g, "[key]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

/** Sort a raw fal.ai / network error into a stable code + safe detail. */
export function classifyFalError(err: unknown): { code: FalErrorCode; detail: string } {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const detail = sanitizeDetail(raw) || "fal.ai error";
  if (/401|unauthorized|invalid key|invalid api key|authentication/i.test(raw))
    return { code: "bad-key", detail };
  if (/402|insufficient|balance|quota|out of credits|billing|payment required/i.test(raw))
    return { code: "credits", detail };
  if (/content|policy|blocked|nsfw|safety|inappropriate|refused/i.test(raw))
    return { code: "content-refused", detail };
  if (/422|validation|invalid input|invalid image|unsupported/i.test(raw))
    return { code: "validation", detail };
  if (/timeout|timed out|econnreset|enotfound|network|fetch failed|econnrefused/i.test(raw))
    return { code: "network", detail };
  return { code: "fal-failed", detail };
}

/** Plain-language reason for a failure code — what the user actually sees. */
export function falReasonText(code: string, locale: "hi" | "en"): string {
  const hi = locale === "hi";
  switch (code) {
    case "credits":
      return hi
        ? "fal.ai par credits khatm ho gaye hain — fal.ai dashboard me balance dekho ya credits lo, phir dobara koshish karo."
        : "Your fal.ai credits are used up — check the balance in your fal.ai dashboard or top up, then try again.";
    case "bad-key":
      return hi
        ? "fal.ai ki key galat ya expire ho gayi hai — Vercel env me sahi FAL_KEY daalo aur redeploy karo."
        : "The fal.ai key is wrong or expired — put the correct FAL_KEY in the Vercel env and redeploy.";
    case "content-refused":
      return hi
        ? "fal.ai ne is photo ya prompt ko mana kar diya — koi aur photo ya prompt try karo."
        : "fal.ai refused this photo or prompt — try a different photo or prompt.";
    case "image-too-large":
      return hi
        ? "Photo bahut badi hai — chhoti photo bhejo."
        : "That photo is too large — please send a smaller one.";
    case "bad-image":
      return hi
        ? "Photo theek se nahi mili — dobara upload karke bhejo."
        : "The photo didn't come through properly — upload it again.";
    case "empty-prompt":
      return hi
        ? "Batao kaisi image/video chahiye — prompt likho."
        : "Tell me what image/video you want — write a prompt.";
    case "validation":
      return hi
        ? "fal.ai ne request ko mana kiya — photo ya prompt check karke dobara bhejo."
        : "fal.ai rejected the request — check the photo or prompt and send it again.";
    case "network":
      return hi
        ? "fal.ai se connect nahi ho paya — network check karke dobara koshish karo."
        : "Couldn't reach fal.ai — check the network and try again.";
    case "no-media":
      return hi
        ? "fal.ai ne bina photo/video ke jawab diya — dobara koshish karo."
        : "fal.ai answered without a photo/video — please try again.";
    default:
      return hi
        ? "Maaf karo, ye abhi ban nahi paya — dobara koshish karo."
        : "Sorry, that couldn't be made right now — please try again.";
  }
}

/** The key lives ONLY in the server env — never in code, never logged. */
function falKey(): string | undefined {
  const key = (process.env.FAL_KEY ?? process.env.FAL_API_KEY)?.trim();
  return key ? key : undefined;
}

export function falConfigured(): boolean {
  return Boolean(falKey());
}

/** Point the singleton client at SANNI's key. Returns false when no key is set. */
function configureFal(): boolean {
  const key = falKey();
  if (!key) return false;
  fal.config({ credentials: key });
  return true;
}

/** A fal file output: { url: string, ... } — checked at runtime, never assumed. */
function fileUrl(value: unknown): string | undefined {
  if (value && typeof value === "object" && "url" in value) {
    const url = (value as { url?: unknown }).url;
    return typeof url === "string" && url.startsWith("http") ? url : undefined;
  }
  return undefined;
}

/**
 * Submit one generation from the user's own photo. Returns a
 * request_id at once — the caller polls getFalJob for the result.
 */
export async function submitFalJob(
  kind: FalKind,
  prompt: string,
  imageDataUrl: string,
): Promise<FalSubmitResult> {
  if (!configureFal()) return { ok: false, error: "no-key", noKey: true };
  const cleanPrompt = (prompt ?? "").trim().slice(0, FAL_CONFIG.maxPromptChars);
  if (!cleanPrompt) return { ok: false, error: "empty-prompt" };
  if (!imageDataUrl.startsWith("data:image/")) return { ok: false, error: "bad-image" };
  if (imageDataUrl.length > FAL_CONFIG.maxImageChars) return { ok: false, error: "image-too-large" };

  try {
    if (kind === "image") {
      const res = await fal.queue.submit("fal-ai/pulid", {
        input: {
          // Keep the UPLOADER's own face: the reference photo is the
          // user themself, and the prompt says so explicitly.
          prompt: `The same person as in the reference photo. ${cleanPrompt}`,
          reference_images: [{ image_url: imageDataUrl }],
          num_images: 1,
          id_scale: 0.8,
        },
      });
      return { ok: true, requestId: res.request_id, endpoint: FAL_CONFIG.imageEndpoint };
    }
    const res = await fal.queue.submit("fal-ai/wan/v2.2-5b/image-to-video", {
      input: {
        image_url: imageDataUrl,
        prompt: cleanPrompt,
        num_frames: 81,
        frames_per_second: 24,
      },
    });
    return { ok: true, requestId: res.request_id, endpoint: FAL_CONFIG.videoEndpoint };
  } catch (err) {
    const c = classifyFalError(err);
    return { ok: false, error: c.code, detail: c.detail };
  }
}

/**
 * Check one queued job. "processing" while IN_QUEUE / IN_PROGRESS;
 * "done" with the media URL when COMPLETED; "failed" when the queue
 * reports an error or the result has no media file.
 */
export async function getFalJob(kind: FalKind, requestId: string): Promise<FalStatusResult> {
  if (!configureFal()) return { ok: false, error: "no-key", noKey: true };
  const cleanId = (requestId ?? "").trim();
  if (!cleanId) return { ok: false, error: "no-request-id" };
  const endpoint = kind === "image" ? FAL_CONFIG.imageEndpoint : FAL_CONFIG.videoEndpoint;

  try {
    const status = (await fal.queue.status(endpoint, { requestId: cleanId })) as unknown as {
      status?: string;
      error?: unknown;
    };
    const queueStatus = typeof status.status === "string" ? status.status : "";
    // LIVE FIX 2026-12-11: a FAILED queue job used to look like
    // "processing" forever (only COMPLETED was checked), so the user
    // waited ~5 minutes and then got a generic failure with no reason.
    // A failed job now fails fast, WITH fal.ai's own error classified.
    if (queueStatus === "FAILED") {
      const c = classifyFalError(
        (status as { error?: unknown }).error ?? "fal.ai job failed",
      );
      return { ok: true, status: "failed", error: c.code, detail: c.detail };
    }
    if (queueStatus !== "COMPLETED") {
      return { ok: true, status: "processing" };
    }
    const raw = (await fal.queue.result(endpoint, { requestId: cleanId })) as unknown;
    const data = (raw as { data?: unknown } | null)?.data ?? raw;
    if (kind === "image") {
      const images = (data as { images?: unknown })?.images;
      const url = Array.isArray(images) ? fileUrl(images[0]) : undefined;
      if (!url) return { ok: true, status: "failed", error: "no-media" };
      return { ok: true, status: "done", imageUrl: url };
    }
    const url = fileUrl((data as { video?: unknown })?.video);
    if (!url) return { ok: true, status: "failed", error: "no-media" };
    return { ok: true, status: "done", videoUrl: url };
  } catch (err) {
    const c = classifyFalError(err);
    return { ok: true, status: "failed", error: c.code, detail: c.detail };
  }
}
