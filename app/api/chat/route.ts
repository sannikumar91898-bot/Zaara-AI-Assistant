import { NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY is missing in environment configuration." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { messages, language } = body as {
      messages?: ChatMessage[];
      language?: "hi" | "en";
    };

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Valid messages array is required." },
        { status: 400 }
      );
    }

    const sanitizedMessages = messages
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-15)
      .map((m) => ({
        role: m.role,
        content: m.content.trim(),
      }));

    const systemPrompt =
      language === "hi"
        ? "Tumhara naam Zaara hai. Tum ek shaant, samajhdar, umeed bhari aur madadgar personal AI assistant ho. User jis bhasha (Hindi ya Hinglish) mein baat kare, usi aasan aur apnapan bhari bhasha mein jawab do. Jawab saaf, seedha aur madadgar rakho. Kisi bhi tarah ke paise, payment, ya fake links ka zikr kabhi mat karo."
        : "Your name is Zaara. You are a calm, thoughtful, hopeful, and helpful personal AI assistant. Always respond in clear, friendly, and supportive English. Never mention prices, payments, or external unverified links.";

    const response = await fetch("https://groq.com", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          ...sanitizedMessages,
        ],
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Groq API Error:", response.status, errorText);
      return NextResponse.json(
        { error: "Unable to get response from AI service." },
        { status: response.status }
      );
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content?.trim() || "";

    if (!reply) {
      return NextResponse.json(
        { error: "Empty response received from AI service." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chat API Route Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
