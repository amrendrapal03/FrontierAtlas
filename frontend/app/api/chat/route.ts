import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = String(body?.message ?? "").trim();
    if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Missing OPENROUTER_API_KEY on server" }, { status: 500 });

    const model = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.1-8b-instruct:free";

    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "FrontierAtlas AI Chat",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are FrontierAtlas AI research assistant. Answer concisely about AI papers, tasks, methods, benchmarks, models." },
          { role: "user", content: message },
        ],
        max_tokens: 600,
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      return NextResponse.json({ error: `OpenRouter ${resp.status}: ${txt.slice(0, 300)}` }, { status: 500 });
    }
    const data = await resp.json();
    const reply = data?.choices?.[0]?.message?.content || "No response from model.";
    return NextResponse.json({ reply });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "chat failed" }, { status: 500 });
  }
}