/**
 * Live Screen Guide (2026-12-15, SANNI: "Live screen wala karo
 * screen sharing") — Zaara guides, never controls.
 *
 * Design (lag + privacy safe):
 * - Starts ONLY from the user's explicit tap + browser permission
 *   (getDisplayMedia). A warning is shown before start.
 * - One small frame every LIVE_SCREEN_INTERVAL_MS (5s), plus an
 *   on-demand "Look now" tap. If a guidance reply is still in
 *   flight, the next frame is skipped — never a queue, never lag
 *   pile-up, quota stays small.
 * - Frames are RAM-only: captured to a canvas, sent for one vision
 *   guidance reply, then dropped. Never recorded, never saved to
 *   chat/session/localStorage/disk.
 * - Stop (big button, or the browser's own stop) ends every track
 *   immediately.
 * - Kids mode: OFF. Password/OTP/bank screens: warned before start,
 *   and guidance must never repeat secrets.
 * - Guide only: Zaara says "ye wala button dabao" — she cannot
 *   click, open apps, or control the phone/computer, and never
 *   claims she can.
 */
import { screenShareSupported } from "./screen-share";

export const LIVE_SCREEN_INTERVAL_MS = 5000;
export const LIVE_SCREEN_MAX_WIDTH = 960;

export const LIVE_SCREEN_WARNING_EN =
  "Live screen guide: Zaara will look at one frame of your screen every few seconds and guide you step by step. Frames are never recorded or saved. Never show a password, OTP or bank screen. You can stop anytime.";
export const LIVE_SCREEN_WARNING_HI =
  "Live screen guide: Zaara har kuch second me tumhari screen ka ek frame dekh kar step-by-step guide karegi. Frame kabhi record ya save nahi hota. Password, OTP ya bank wali screen kabhi mat dikhao. Kabhi bhi band kar sakte ho.";

export const LIVE_SCREEN_GUIDANCE_EN =
  "Live screen guide: only while the user has started Live screen guide and the LIVE indicator is on, you receive one screen frame every few seconds. Guide briefly, one step at a time, in the user's language (\"tap this button\" style). You cannot click, open apps or control their phone/computer — never claim you can. If a frame shows a password, OTP, bank or private detail, do not repeat it; warn them to stop sharing that screen. When they tap Stop, you can no longer see the screen — say so plainly if asked.";
export const LIVE_SCREEN_GUIDANCE_HI =
  "Live screen guide: sirf jab user ne Live screen guide shuru kiya ho aur LIVE nishan on ho, tumhe har kuch second me screen ka ek frame milta hai. Chhota guide karo, ek step ek baar me, user ki bhasha me (\"ye wala button dabao\" andaaz me). Tum click, app kholna ya phone/computer chalana nahi kar sakti — kabhi aisa dawa mat karo. Frame me password, OTP, bank ya private cheez dikhe to dohrao mat; chetaavni do ki wo screen band karein. Stop dabate hi tum screen nahi dekh sakti — poochha jaye to saaf bolo.";

/** Vision prompt for one live frame — short guidance, no secrets. */
export function liveScreenPrompt(locale: "hi" | "en"): string {
  const lang =
    locale === "hi"
      ? "Reply in warm Hinglish (Hindi in Roman script, simple words)"
      : "Reply in warm, simple English";
  return `You are Zaara guiding the user live from ONE frame of their screen. ${lang}. Give ONE short next step only (1-2 sentences), like "ye wala neela button dabao" / "tap the blue button at the bottom". Name the exact button/text visible. If the screen looks complete or unclear, say what you see briefly and ask what they want to do. NEVER repeat any password, OTP, bank detail, account number or private text — if such a screen is visible, only warn warmly to stop sharing it. Never claim you can click or control the device. No markdown, no lists.`;
}

export type LiveScreenHandle = {
  stop: () => void;
  lookNow: () => void;
  active: () => boolean;
};

/**
 * Start a live screen session. MUST be called from a user tap.
 * onFrame receives a JPEG data URL (RAM-only; caller drops it after
 * the guidance reply). onEnded fires when sharing stops for any
 * reason. Returns null on refusal/unsupported — caller explains
 * warmly. No storage anywhere in this module.
 */
export async function startLiveScreen(opts: {
  onFrame: (frameDataUrl: string) => void;
  onEnded: () => void;
}): Promise<LiveScreenHandle | null> {
  if (!screenShareSupported()) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { max: 5 } },
      audio: false,
    });
  } catch {
    return null; // permission denied / cancelled — honest null
  }
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    return null;
  }

  let stopped = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const grab = () => {
    if (stopped || !video.videoWidth) return;
    const scale = Math.min(1, LIVE_SCREEN_MAX_WIDTH / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    opts.onFrame(canvas.toDataURL("image/jpeg", 0.7));
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearInterval(timer);
    timer = null;
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    opts.onEnded();
  };

  // Browser's own "Stop sharing" ends us too — immediately.
  stream.getVideoTracks().forEach((t) =>
    t.addEventListener("ended", stop),
  );

  // First frame quickly, then every interval.
  setTimeout(grab, 400);
  timer = setInterval(grab, LIVE_SCREEN_INTERVAL_MS);

  return { stop, lookNow: grab, active: () => !stopped };
}
