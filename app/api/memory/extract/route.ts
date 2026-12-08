import { NextRequest, NextResponse } from "next/server";
import { GEMINI_CONFIG, OPENROUTER_CONFIG, SITE_URL } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Extraction is a small call — well inside the Hobby window. */
export const maxDuration = 30;

/**
 * Memory extraction — the server extracts lasting facts from one user
 * message and returns them. It stores NOTHING: the client saves the
 * facts on the user's own device (localStorage). Same isolation as the
 * rest of memory — a fresh browser starts with zero facts.
 *
 * Provider: Gemini first (the working backup), OpenRouter next. No new
 * provider, no new key.
 */

interface ExtractRequestBody {
  text?: string;
}

interface ExtractedFact {
  key: string;
  value: string;
}

const MAX_FACTS_PER_MESSAGE = 5;
const MAX_KEY_LENGTH = 64;
const MAX_VALUE_LENGTH = 200;
const KEY_PATTERN = /^[a-z][a-z0-9._-]{0,63}$/;
const CATEGORIES = ["routine", "plan", "pref", "like", "dislike", "fact", "goal", "relationship"];

function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function extractionPrompt(text: string, today: string): string {
  return `Extract lasting personal facts about the user from this message. Today is ${today} (India).
Message: "${text}"
Return ONLY JSON, no other text: {"facts": [{"key": "category:short-topic", "value": "one short sentence"}]}
- category must be one of: ${CATEGORIES.join(", ")}.
- key is lowercase letters, numbers, dot, dash, underscore only, e.g. "routine:morning-food", "plan:2026-12-08-19:00", "pref:food", "like:music", "fact:city".
- value is one short sentence in the user's own words (their language), max 200 characters.
- Save routines with times, dated plans, preferences, likes/dislikes, goals, relationships, and important facts about the user.
- Do NOT save the user's name — it is already remembered separately.
- NEVER save passwords, OTPs, card numbers, addresses, or anything secret.
- If the message states nothing lasting about the user, return {"facts": []}.`;
}

/** Strip ```json fences the model sometimes adds, then parse. */
function parseFactsJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    return null;
  }
}

function validFacts(raw: unknown): ExtractedFact[] {
  if (!raw || typeof raw !== "object") return [];
  const facts = (raw as { facts?: unknown }).facts;
  if (!Array.isArray(facts)) return [];
  const out: ExtractedFact[] = [];
  for (const fact of facts) {
    if (!fact || typeof fact !== "object") continue;
    const key = String((fact as { key?: unknown }).key ?? "")
      .trim()
      .toLowerCase();
    const value = String((fact as { value?: unknown }).value ?? "").trim();
    if (!KEY_PATTERN.test(key) || key.length > MAX_KEY_LENGTH) continue;
    if (!CATEGORIES.includes(key.split(":")[0])) continue;
    if (!value || value.length > MAX_VALUE_LENGTH) continue;
    if (out.some((o) => o.key === key)) continue;
    out.push({ key, value });
    if (out.length >= MAX_FACTS_PER_MESSAGE) break;
  }
  return out;
}

/** One Gemini extraction call. Returns null when the provider failed. */
async function extractWithGemini(apiKey: string, prompt: string): Promise<ExtractedFact[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${GEMINI_CONFIG.apiUrl}/${GEMINI_CONFIG.model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) return null;
    return validFacts(parseFactsJson(text));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** One OpenRouter extraction call. Returns null when the provider failed. */
async function extractWithOpenRouter(apiKey: string, prompt: string): Promise<ExtractedFact[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENROUTER_CONFIG.timeoutMs);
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
        model: OPENROUTER_CONFIG.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 400,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) return null;
    return validFacts(parseFactsJson(text));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  let body: ExtractRequestBody;
  try {
    body = (await req.json()) as ExtractRequestBody;
  } catch {
    return NextResponse.json({ facts: [] });
  }
  const text = body.text?.trim().slice(0, 1000);
  if (!text) return NextResponse.json({ facts: [] });

  const prompt = extractionPrompt(text, todayIST());
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const facts = await extractWithGemini(geminiKey, prompt);
    if (facts !== null) return NextResponse.json({ facts });
  }
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (openRouterKey) {
    const facts = await extractWithOpenRouter(openRouterKey, prompt);
    if (facts !== null) return NextResponse.json({ facts });
  }
  return NextResponse.json({ facts: [] });
}
