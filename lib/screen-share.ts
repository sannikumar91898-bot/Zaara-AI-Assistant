/**
 * Phase 11 — Screen understanding with permission (2026-12-13).
 * Honest door: getDisplayMedia runs ONLY from the user's own tap
 * ("Share screen" in the + menu) or explicit typed ask. One frame
 * is grabbed, every track is stopped at once, and the frame waits
 * as a pending attachment — it reaches Zaara only when the user
 * taps Send, through the same deep-visual path as a screenshot
 * photo. No recording, no continuous watching, nothing stored:
 * the pending frame lives in memory and the sent image is stripped
 * before sessions are saved (existing rule). Kids mode: off.
 * Mobile browsers often cannot share a screen — then she says so
 * plainly and asks for a screenshot photo instead.
 */
export const SCREEN_SHARE_NOTE_EN =
  "In the Zaara app and on a computer, Zaara can guide you from your live screen — only after you tap Screen share and approve, and you can stop anytime. Phone browsers cannot share a live screen, so there Zaara guides you from screenshots you send. Frames are never recorded or saved. Never show a password, OTP or bank screen.";
export const SCREEN_SHARE_NOTE_HI =
  "Zaara app aur computer par, Screen share dabakar manzoori dene ke baad Zaara live screen dekh kar guide kar sakti hai, aur tum kabhi bhi band kar sakte ho. Phone browser live screen nahi de sakta, wahan Zaara tumhare bheje screenshot se guide karti hai. Frame record ya save nahi hota. Password, OTP ya bank wali screen kabhi mat dikhao.";

export const SCREEN_GUIDANCE_EN =
  "Screen understanding: you can see the user's screen ONLY as one frame they shared by tapping Share screen and approving — or a screenshot photo they sent. Never claim you are watching their screen live or continuously; you cannot open apps, click, or control their phone/computer. If a shared frame shows a password, OTP, bank or private detail, do not repeat it — gently warn them never to share such screens. Explain what is on the frame simply, step by step, and say plainly when text is unclear instead of guessing.";
export const SCREEN_GUIDANCE_HI =
  "Screen samajhna: user ki screen tum sirf ek frame me dekh sakti ho jo unhone Share screen daba kar manzoori se bheja ho — ya screenshot photo jo unhone bheja ho. Kabhi mat kaho ki tum screen live ya lagataar dekh rahi ho; tum app kholna, click karna ya phone/computer chalana nahi kar sakti. Frame me password, OTP, bank ya private cheez dikhe to use dohrao mat — pyaar se chetaavni do ki aisi screen kabhi na dikhayein. Frame par jo hai use aasan shabdon me step-by-step samjhao, aur text saaf na ho to andaza lagane ke bajaye saaf bolo.";
export const SCREEN_KIDS_EN =
  "Screen sharing is off for children. If a child asks, say a grown-up should help, and talk about the picture they describe instead.";
export const SCREEN_KIDS_HI =
  "Bachchon ke liye screen share band hai. Bachcha kahe to bolo kisi bade ko bulao, aur jo tasveer woh bataye usi par baat karo.";
export const SCREEN_LIVE_LINE =
  "Screen: you cannot see the user's screen on a call, and phone browsers cannot share a live screen at all — never claim live screen on a phone. If they ask, tell them to tap Screen share: on a computer it starts the live guide with their permission; on a phone it opens Screenshot Guide — they send a screenshot with Photos and you guide step by step from each screenshot.";

/** True when this browser can even offer screen capture. */
export function screenShareSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function"
  );
}

export type ScreenCommand = { kind: "share" } | { kind: "guide" };
/** Explicit asks only — ordinary talk never triggers capture. */
export function detectScreenCommand(text: string): ScreenCommand | null {
  const t = text.toLowerCase().trim();
  if (/(screen share|share (my |the )?screen|screen dikha|meri screen dekho|screen samjho|screen par kya)/.test(t)) {
    return { kind: "share" };
  }
  if (/(screen share kaise|how (to|do i) share (my )?screen)/.test(t)) return { kind: "guide" };
  return null;
}

export function screenGuideReply(locale: "hi" | "en", supported: boolean): string {
  if (locale === "hi") {
    return supported
      ? "Chat ke + button me \"Share screen\" dabao — browser manzoori maangega, phir ek frame mere paas attachment ban kar aayega. Apna sawal likh kar Send dabao, main frame dekh kar samjhaungi. Recording nahi hoti, lagataar nahi dekhti, kuch save nahi hota. Password/OTP/bank wali screen kabhi mat dikhana."
      : "Phone browser live screen nahi de sakta — ye browser ki seema hai, main jhooth nahi bolungi. Par main screenshot se guide karungi: Screen share dabao, screenshot lo, Photos se bhejo, main bataungi kya dabana hai. Phir agla screenshot bhejna, step-by-step aage badhenge.";
  }
  return supported
    ? "Tap \"Share screen\" in the chat + menu — the browser will ask your permission, then one frame arrives here as an attachment. Write your question and tap Send; I will look at that frame and explain. No recording, no continuous watching, nothing saved. Never show a password, OTP or bank screen."
    : "Your phone browser cannot share a live screen — that is a browser limit, and I will not pretend otherwise. But I can guide you from screenshots: tap Screen share, take a screenshot, send it with Photos, and I will tell you what to tap. Then send the next screenshot, step by step.";
}

export function screenKidsReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Screen share bachchon ke liye band hai — kisi bade ko bulao, woh madad karenge. Tab tak batao, screen par kya dikh raha hai? Saath me samajhte hain."
    : "Screen sharing is off for children — call a grown-up, they will help. Until then, tell me what you see on the screen and we will understand it together.";
}

/**
 * Capture ONE frame. Must be called from a user tap/ask handler.
 * Every track stops before this returns — nothing keeps watching.
 * Returns a JPEG data URL (max 960px wide) or null on refusal.
 */
export async function captureScreenFrame(): Promise<string | null> {
  if (!screenShareSupported()) return null;
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { max: 5 } },
      audio: false,
    });
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    // Let the first real frame paint before grabbing it.
    await new Promise((r) => setTimeout(r, 350));
    const vw = video.videoWidth || 960;
    const vh = video.videoHeight || 540;
    const scale = Math.min(1, 960 / vw);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return null; // user refused / browser blocked — honest null
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}
