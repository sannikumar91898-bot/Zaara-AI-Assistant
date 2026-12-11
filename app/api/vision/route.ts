import { NextRequest, NextResponse } from "next/server";
import { GEMINI_CONFIG } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** ~500KB of base64 — a 480px JPEG at 0.6 quality is far smaller. */
const MAX_IMAGE_CHARS = 700_000;

/**
 * POST /api/vision { image } -> { description } — what Zaara can see.
 * The client sends one small JPEG frame from the call camera (only while a
 * call is active and the camera is on). Gemini describes it briefly; the
 * description travels back to the client and is attached to the next chat
 * reply as context, so Zaara can talk about what she sees. Nothing is
 * stored — the frame is described and dropped. Without GEMINI_API_KEY this
 * answers 503 and the chat simply replies without vision.
 */
export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "vision-unavailable" }, { status: 503 });
  }
  let body: { image?: string };
  try {
    body = (await req.json()) as { image?: string };
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const image = (body.image ?? "").trim();
  if (!image.startsWith("data:image/jpeg;base64,") || image.length > MAX_IMAGE_CHARS) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const base64 = image.slice("data:image/jpeg;base64,".length);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_CONFIG.timeoutMs);
  try {
    const res = await fetch(`${GEMINI_CONFIG.apiUrl}/${GEMINI_CONFIG.model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: "image/jpeg", data: base64 } },
              {
                text: "In one or two short sentences in English, note only what is visible: the person's expression and mood (happy, tired, sad, excited, calm), where they seem to be, and what they seem to be doing. Plain facts only, no guessing beyond what is visible. Never identify the person — do not guess a name, age, or identity.",
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.4, maxOutputTokens: 200 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return NextResponse.json({ error: "vision-failed" }, { status: 502 });
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const description = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!description) {
      return NextResponse.json({ error: "vision-failed" }, { status: 502 });
    }
    return NextResponse.json({ description: description.slice(0, 500) });
  } catch {
    return NextResponse.json({ error: "vision-failed" }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
