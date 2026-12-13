/**
 * Phase 9 — Photo-to-video reliability (2026-12-13).
 * Pure progress/retry wording, no network. Generation is real
 * fal.ai only — never a fake video, never another person's face.
 * Own photo only; failure always says the real reason (server
 * falReasonText) plus how to retry.
 */
import type { FalKind } from "@/lib/fal-intent";

export type FalProgressStage = "queued" | "rendering" | "almost" | "done" | "failed" | "timeout" | "stopped";

export function falStageForElapsed(elapsedSec: number): FalProgressStage {
  if (elapsedSec < 15) return "queued";
  if (elapsedSec < 90) return "rendering";
  return "almost";
}

export function falProgressText(kind: FalKind, elapsedSec: number, hi: boolean): string {
  const stage = falStageForElapsed(elapsedSec);
  const t = elapsedSec > 0 ? (hi ? ` (${elapsedSec} second ho gaye)` : ` (${elapsedSec}s so far)`) : "";
  if (kind === "video") {
    if (hi) {
      if (stage === "queued") return `⏳ Tumhari photo se video ki baari aa gayi hai… sirf apni khud ki photo se banati hun.${t}`;
      if (stage === "rendering") return `⏳ Video ban raha hai fal.ai par… thoda waqt lagega, chat band mat karo.${t}`;
      return `⏳ Bas thoda aur… video lagbhag taiyaar hone wala hai.${t}`;
    }
    if (stage === "queued") return `⏳ Your video is queued… only from your own photo.${t}`;
    if (stage === "rendering") return `⏳ Rendering your video on fal.ai… keep this chat open.${t}`;
    return `⏳ Almost there… your video is nearly ready.${t}`;
  }
  return hi
    ? `⏳ Tumhari photo se image ban rahi hai… sirf apni khud ki photo se banati hun.${t}`
    : `⏳ Making an image from your photo… only from your own photo.${t}`;
}

export function falRetryText(kind: FalKind, hi: boolean): string {
  return hi
    ? `Dobara koshish ke liye bas phir se "${kind === "video" ? "video banao" : "image banao"}" likh do — wahi photo use hogi.`
    : `To retry, just write "${kind === "video" ? "video banao" : "image banao"}" again — the same photo will be used.`;
}

export function falTimeoutText(kind: FalKind, hi: boolean): string {
  const base = hi
    ? "Banane me bahut waqt lag gaya — ho sakta hai fal.ai par bheed ho."
    : "That took too long — fal.ai may be busy right now.";
  return `${base} ${falRetryText(kind, hi)}`;
}

export const FAL_OWN_PHOTO_NOTE_HI =
  "Sirf apni khud ki photo bhejo — kisi aur ke chehre ka video/image main nahi banati.";
export const FAL_OWN_PHOTO_NOTE_EN =
  "Send only your own photo — I never make a video/image of someone else's face.";
