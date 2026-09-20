"use client";
import { useState } from "react";
import Navbar from "@/components/Navbar";

type Msg = { role: "user" | "ai"; text: string };

export default function ChatPageContent() {
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "ai", text: "Hi! I'm Frontier Atlas AI Chat (v1 placeholder). Ask about papers, tasks, methods. Real AI + history coming next." }
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  function send() {
    const t = input.trim();
    if (!t || sending) return;
    setSending(true);
    setMsgs(m => [...m, { role: "user", text: t }]);
    setInput("");
    setTimeout(() => {
      setMsgs(m => [...m, { role: "ai", text: `Got it: "${t}"\n\nv1 placeholder reply. Next: connect to /api/v1/chat + Postgres history + Groq.` }]);
      setSending(false);
    }, 700);
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8F7F2] text-[#111111]">
      <Navbar />
      <div className="flex-1 overflow-y-auto">
        <div className="w-full max-w-[1000px] mx-auto px-4 py-6">
          <h1 className="text-[26px] font-bold tracking-tight">AI Chat</h1>
          <p className="text-[14px] text-[#555] mb-4">Ask about AI research. v1 UI demo by Aniket — backend next.</p>
          <div className="bg-white rounded-2xl border p-4 min-h-[400px] flex flex-col">
            <div className="flex-1 space-y-3 mb-4">
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14px] ${m.role === "user" ? "bg-black text-white" : "bg-[#F1EFE9]"}`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && <div className="text-[13px] text-gray-500">Typing…</div>}
            </div>
            <div className="flex gap-2">
              <input value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") send(); }}
                placeholder="Type a message… (Enter to send)"
                className="flex-1 rounded-xl border px-4 py-2.5 text-[14px] outline-none focus:border-black" />
              <button onClick={send} disabled={sending}
                className="rounded-xl bg-black text-white px-5 text-[14px] font-semibold disabled:opacity-50">Send</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}