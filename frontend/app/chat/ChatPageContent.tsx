"use client";
import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";

type Msg = { role: "user" | "ai"; text: string };
type Chat = { id: string; title: string; msgs: Msg[] };

const PROMPTS = [
  "Find latest papers on RAG for QA",
  "Explain MCP servers simply",
  "Top benchmarks for LLM reasoning?",
  "Summarize a paper from arXiv URL",
];

export default function ChatPageContent() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [model, setModel] = useState("auto");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("fa_chats");
      if (raw) {
        const parsed = JSON.parse(raw);
        setChats(parsed);
        if (parsed[0]) setActiveId(parsed[0].id);
        return;
      }
    } catch {}
    const first: Chat = { id: "c1", title: "Welcome", msgs: [{ role: "ai", text: "Hi! I'm Frontier Atlas AI Chat (v1.1). Pick a prompt below or type your own. Backend API scaffold done today, real AI next." }] };
    setChats([first]); setActiveId(first.id);
  }, []);

  useEffect(() => {
    try { localStorage.setItem("fa_chats", JSON.stringify(chats)); } catch {}
  }, [chats]);

  const active = chats.find(c => c.id === activeId);

  function newChat() {
    const id = "c" + Date.now();
    setChats(c => [{ id, title: "New chat", msgs: [] }, ...c]);
    setActiveId(id);
  }

  async function send(text?: string) {
    const t = (text ?? input).trim();
    if (!t || sending || !active) return;
    setSending(true); setInput("");
    const updated = chats.map(c => c.id === activeId
      ? { ...c, title: c.msgs.length === 0 ? t.slice(0, 32) : c.title, msgs: [...c.msgs, { role: "user" as const, text: t }] }
      : c);
    setChats(updated);
    // Try backend first, fallback to placeholder if backend not running yet
    let reply = "";
    try {
      const { fetchApi } = await import("@/lib/api");
      const data: any = await fetchApi("api/v1/chat", { method: "POST", body: JSON.stringify({ message: t }) });
      reply = data?.data?.reply || data?.reply || "";
    } catch { reply = ""; }
    if (!reply) reply = `Got it (${model}): "${t}"\n\nBackend /api/v1/chat scaffold created today (provider-neutral). Real Groq + DB history next.`;
    setChats(c => c.map(x => x.id === activeId ? { ...x, msgs: [...x.msgs, { role: "ai" as const, text: reply }] } : x));
    setSending(false);
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8F7F2] text-[#111111]">
      <Navbar />
      <div className="flex-1 overflow-hidden">
        <div className="h-full w-full max-w-[1200px] mx-auto px-4 py-4 flex gap-4">
          <div className="hidden md:flex w-[240px] flex-col bg-white rounded-2xl border p-3">
            <button onClick={newChat} className="rounded-xl bg-black text-white text-[13px] font-semibold py-2 mb-3">+ New chat</button>
            <div className="text-[12px] font-semibold text-gray-500 mb-2">History (browser, DB next)</div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {chats.map(c => (
                <button key={c.id} onClick={() => setActiveId(c.id)}
                  className={`w-full text-left text-[13px] rounded-lg px-3 py-2 ${c.id === activeId ? "bg-black text-white" : "hover:bg-gray-100"}`}>
                  <div className="truncate">{c.title}</div>
                </button>
              ))}
            </div>
            <div className="mt-3 text-[11px] text-gray-400">Model</div>
            <select value={model} onChange={e => setModel(e.target.value)} className="mt-1 text-[13px] border rounded-lg px-2 py-1.5">
              <option value="auto">Auto</option>
              <option value="groq">Groq (Phase 2)</option>
              <option value="openai">OpenAI (Phase 2)</option>
            </select>
          </div>
          <div className="flex-1 flex flex-col bg-white rounded-2xl border p-4 overflow-hidden">
            <h1 className="text-[20px] font-bold">AI Chat <span className="text-[12px] font-normal text-gray-500">v1.1 by Aniket</span></h1>
            <div className="flex flex-wrap gap-2 my-3">
              {PROMPTS.map(p => (
                <button key={p} onClick={() => send(p)} className="text-[12px] border rounded-full px-3 py-1.5 hover:bg-black hover:text-white">{p}</button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 py-2">
              {(active?.msgs || []).length === 0 && <div className="text-[13px] text-gray-500 text-center mt-10">Start with a prompt above ↑</div>}
              {(active?.msgs || []).map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14px] ${m.role === "user" ? "bg-black text-white" : "bg-[#F1EFE9]"}`}>{m.text}</div>
                </div>
              ))}
              {sending && <div className="text-[13px] text-gray-500">Typing…</div>}
            </div>
            <div className="flex gap-2 pt-3">
              <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") send(); }}
                placeholder="Type a message… (Enter to send)" className="flex-1 rounded-xl border px-4 py-2.5 text-[14px] outline-none focus:border-black" />
              <button onClick={() => send()} disabled={sending} className="rounded-xl bg-black text-white px-5 text-[14px] font-semibold disabled:opacity-50">Send</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}