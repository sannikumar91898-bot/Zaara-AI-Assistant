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
  | { ok: false; error: string; noKey?: boolean };

export type FalStatusResult =
  | {
      ok: true;
      status: "processing" | "done" | "failed";
      imageUrl?: string;
      videoUrl?: string;
      error?: string;
    }
  | { ok: false; error: string; noKey?: boolean };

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

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message.slice(0, 200);
  return "unknown error";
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
    return { ok: false, error: `fal-submit:${errorMessage(err)}` };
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
    const status = await fal.queue.status(endpoint, { requestId: cleanId });
    if (status.status !== "COMPLETED") {
      return { ok: true, status: "processing" };
    }
    const raw = (await fal.queue.result(endpoint, { requestId: cleanId })) as unknown;
    const data = (raw as { data?: unknown } | null)?.data ?? raw;
    if (kind === "image") {
      const images = (data as { images?: unknown })?.images;
      const url = Array.isArray(images) ? fileUrl(images[0]) : undefined;
      if (!url) return { ok: true, status: "failed", error: "no-image-in-result" };
      return { ok: true, status: "done", imageUrl: url };
    }
    const url = fileUrl((data as { video?: unknown })?.video);
    if (!url) return { ok: true, status: "failed", error: "no-video-in-result" };
    return { ok: true, status: "done", videoUrl: url };
  } catch (err) {
    return { ok: true, status: "failed", error: `fal:${errorMessage(err)}` };
  }
}
