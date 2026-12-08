import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/image-gen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Image generation is slow — allow the full Vercel Hobby window. */
export const maxDuration = 60;

/** POST /api/image { prompt } → { image: data URI } or an honest error. */
export async function POST(req: NextRequest) {
  let body: { prompt?: string };
  try {
    body = (await req.json()) as { prompt?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "No prompt provided." }, { status: 400 });
  }
  if (!process.env.GEMINI_API_KEY && !process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ error: "Image service is not connected yet." }, { status: 503 });
  }
  const result = await generateImage(prompt);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: "The image could not be made right now. Please try again with a different description.",
        detail: result.detail,
      },
      { status: 502 },
    );
  }
  return NextResponse.json({ image: result.image });
}
