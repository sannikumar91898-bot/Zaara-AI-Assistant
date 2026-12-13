/**
 * Image creation for Zaara — Gemini image model first (Nano Banana,
 * same GEMINI_API_KEY as chat/vision, so no new setup for SANNI), then
 * OpenRouter FLUX (free) as fallback. Returns a data URI the chat can
 * show inline. Nothing is stored on the server.
 */
import { GEMINI_CONFIG, IMAGE_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "@/lib/config";
import { detectNasaCommand } from "@/lib/nasa-intent";
import { mediaTokens } from "@/lib/fal-intent";

export type ImageGenResult = { ok: true; image: string } | { ok: false; detail: string };

/** One Gemini image call. */
async function callGeminiImage(apiKey: string, prompt: string): Promise<ImageGenResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), IMAGE_CONFIG.timeoutMs);
  try {
    const res = await fetch(
      `${GEMINI_CONFIG.apiUrl}/${IMAGE_CONFIG.geminiModel}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return { ok: false, detail: `gemini:${res.status}:${errBody.slice(0, 160)}` };
    }
    const data = (await res.json()) as {
      candidates?: {
        content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
      }[];
    };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const img = parts.find((p) => p.inlineData?.data);
    if (!img?.inlineData?.data) return { ok: false, detail: "gemini:no-image" };
    const mime = img.inlineData.mimeType ?? "image/png";
    return { ok: true, image: `data:${mime};base64,${img.inlineData.data}` };
  } catch {
    return { ok: false, detail: "gemini:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/** One OpenRouter image call (FLUX schnell, free) — chat completions with image modality. */
async function callOpenRouterImage(apiKey: string, prompt: string): Promise<ImageGenResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), IMAGE_CONFIG.timeoutMs);
  try {
    const res = await fetch(OPENROUTER_CONFIG.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": SITE_URL,
        "X-Title": "Zaara",
      },
      body: JSON.stringify({
        model: IMAGE_CONFIG.openRouterModel,
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return { ok: false, detail: `openrouter:${res.status}:${errBody.slice(0, 160)}` };
    }
    const data = (await res.json()) as {
      choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[];
    };
    const url = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!url) return { ok: false, detail: "openrouter:no-image" };
    return { ok: true, image: url };
  } catch {
    return { ok: false, detail: "openrouter:network" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generate one image from the user's words. Gemini first, then OpenRouter.
 * The prompt is the user's own message, trimmed — no invented details.
 */
export async function generateImage(prompt: string): Promise<ImageGenResult> {
  const clean = prompt.trim().slice(0, 500);
  if (!clean) return { ok: false, detail: "empty-prompt" };
  const details: string[] = [];
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const result = await callGeminiImage(geminiKey, clean);
    if (result.ok) return result;
    details.push(result.detail);
  } else {
    details.push("gemini:no-key");
  }
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (openRouterKey) {
    const result = await callOpenRouterImage(openRouterKey, clean);
    if (result.ok) return result;
    details.push(result.detail);
  } else {
    details.push("openrouter:no-key");
  }
  return { ok: false, detail: details.join(" ") };
}

/** Image nouns (English, Roman Hindi, Devanagari). */
const IMAGE_NOUNS = [
  "image", "images", "tasveer", "tasvir", "photo", "photos", "picture", "pictures",
  "pic", "pics", "painting", "sketch", "poster", "wallpaper", "drawing", "illustration",
  "फोटो", "तस्वीर", "इमेज", "चित्र", "पोस्टर",
];

/** Creation verbs (English, Roman Hindi, Devanagari). */
const IMAGE_VERBS = [
  "banao", "bana", "banado", "bnao", "bnado", "create", "make", "draw", "generate",
  "dikhao", "dikhado", "बनाओ", "बना", "दिखाओ",
];

/**
 * Does the user want Zaara to create an image? Needs an image noun AND a
 * creation verb, so "meri photo kaisi hai" (a question) does not trigger it.
 */
export function wantsImage(text: string): boolean {
  // ROUTING FIX 2026-12-13: "aaj ki NASA photo dikhao" asks for
  // NASA's real APOD, not a generated image — NASA intent wins.
  if (detectNasaCommand(text)) return false;
  // LIVE FIX 2026-12-13: pasted/explanatory text mentioning a photo
  // and, many words later, a make-word is a statement, not a
  // request — quoted orders are reported speech, and the verb must
  // sit near the image noun, same guard as fal intent.
  const tokens = mediaTokens(text);
  const nounPos = tokens.flatMap((t, i) => (IMAGE_NOUNS.includes(t) ? [i] : []));
  if (nounPos.length === 0) return false;
  const verbPos = tokens.flatMap((t, i) => (IMAGE_VERBS.includes(t) ? [i] : []));
  // Phrases split across tokens: "bana do", "bana kar", "bana ke".
  for (let i = 0; i + 1 < tokens.length; i++) {
    if (tokens[i] === "bana" && ["do", "kar", "ke"].includes(tokens[i + 1])) verbPos.push(i);
  }
  return verbPos.some((v) => nounPos.some((n) => Math.abs(v - n) <= 12));
}
