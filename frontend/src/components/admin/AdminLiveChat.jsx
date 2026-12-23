import React, { useCallback, useEffect, useRef, useState } from "react";
import { chat as chatApi } from "@/api/apiClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Bot, Loader2, MessageCircle, Send, UserRound } from "lucide-react";

// Admin -> Live chat: customers chatting on the website. Hadia (the shopping assistant, rules only)
// answers until a person replies here; after that only the team answers. Checks every few seconds.

const LANG_NAMES = { en: "English", fa: "Dari", ps: "Pashto", ur: "Urdu" };
const STATUS = {
  waiting: { label: "Wants a person", cls: "bg-rose-600 text-white" },
  open: { label: "You're chatting", cls: "bg-emerald-600 text-white" },
  bot: { label: "With Hadia", cls: "bg-gray-200 text-gray-800" },
  closed: { label: "Ended", cls: "bg-gray-100 text-gray-500" },
};
const ago = (d) => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.round(m / 60)} h`;
  return new Date(d).toLocaleDateString();
};

export default function AdminLiveChat() {
  const [list, setList] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [filter, setFilter] = useState("active");

  const loadList = useCallback(() => {
    chatApi.adminList(filter === "closed" ? "closed" : undefined).then(setList).catch(() => setList([]));
  }, [filter]);
  useEffect(() => {
    loadList();
    const timer = setInterval(loadList, 5000);
    return () => clearInterval(timer);
  }, [loadList]);

  const waiting = (list || []).filter(c => c.status === "waiting").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Live chat</h1>
          <p className="text-sm text-gray-600">
            Customers chatting on the website. Hadia answers questions about clothes, sizes and orders until you reply — then the chat is yours.
            {waiting > 0 && <strong className="text-rose-700"> {waiting} waiting for a person.</strong>}
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-gray-100 p-1 text-sm">
          {[["active", "Active"], ["closed", "Ended"]].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setFilter(k); setOpenId(null); }} className={`rounded-full px-4 py-1.5 font-medium ${filter === k ? "bg-white shadow" : "text-gray-600"}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="grid min-h-[560px] overflow-hidden rounded-xl border bg-white md:grid-cols-[320px_1fr]">
        <aside className={`border-r ${openId ? "max-md:hidden" : ""}`}>
          {list === null ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : list.length === 0 ? (
            <p className="px-4 py-16 text-center text-sm text-gray-500"><MessageCircle className="mx-auto mb-2 h-8 w-8 text-gray-300" />No {filter === "closed" ? "ended" : "active"} chats.</p>
          ) : (
            <ul className="max-h-[640px] divide-y overflow-y-auto">
              {list.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => setOpenId(c.id)} className={`block w-full px-4 py-3 text-left hover:bg-gray-50 ${openId === c.id ? "bg-pink-50" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-gray-900">{c.name || "Visitor"}</span>
                      <span className="shrink-0 text-xs text-gray-500">{ago(c.last_message_at)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-gray-600" dir="auto">{c.last_body}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge className={`${STATUS[c.status]?.cls} text-[10px]`}>{STATUS[c.status]?.label}</Badge>
                      <span className="text-[11px] text-gray-500">{LANG_NAMES[c.language] || c.language}</span>
                      {c.unread_admin > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">{c.unread_admin}</span>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <section className={`${openId ? "" : "max-md:hidden"} flex min-h-[560px] flex-col`}>
          {openId ? <Conversation id={openId} onBack={() => setOpenId(null)} onChanged={loadList} /> : (
            <p className="m-auto text-sm text-gray-500">Choose a chat on the left.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Conversation({ id, onBack, onChanged }) {
  const [info, setInfo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const listRef = useRef(null);

  const load = useCallback(async (fresh = false) => {
    try {
      const r = await chatApi.adminGet(id, fresh ? 0 : last.current);
      setInfo(r);
      if (r.messages.length) {
        last.current = Math.max(last.current, ...r.messages.map(m => m.id));
        setMessages(prev => (fresh ? r.messages : [...prev, ...r.messages.filter(m => !prev.some(p => p.id === m.id))]));
      }
    } catch {
      toast.error("Couldn't load the chat");
    }
  }, [id]);

  useEffect(() => {
    last.current = 0;
    setMessages([]);
    load(true);
    const timer = setInterval(() => load(), 3000);
    return () => clearInterval(timer);
  }, [id, load]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    try {
      await chatApi.adminSend(id, reply.trim());
      setReply("");
      await load();
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.error || "Couldn't send");
    } finally {
      setBusy(false);
    }
  };
  const setStatus = async (status) => {
    try {
      await chatApi.adminSetStatus(id, status);
      toast.success(status === "closed" ? "Chat ended" : "Hadia is answering again");
      await load();
      onChanged();
    } catch {
      toast.error("Couldn't change the chat");
    }
  };

  if (!info) return <div className="m-auto"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;
  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <button type="button" onClick={onBack} className="md:hidden" aria-label="Back to chats"><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900">{info.name || "Visitor"} <span className="text-xs font-normal text-gray-500">· {LANG_NAMES[info.language] || info.language}</span></p>
          <p className="truncate text-xs text-gray-500">{info.email || "No email given"}{info.page ? ` · started on ${info.page}` : ""}</p>
        </div>
        <Badge className={STATUS[info.status]?.cls}>{STATUS[info.status]?.label}</Badge>
        {info.status !== "closed" && (
          <div className="flex gap-2">
            {info.status !== "bot" && <Button size="sm" variant="outline" onClick={() => setStatus("bot")}><Bot className="mr-1 h-4 w-4" />Back to Hadia</Button>}
            <Button size="sm" variant="outline" onClick={() => setStatus("closed")}>End chat</Button>
          </div>
        )}
      </header>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-4">
        {messages.map(m => (
          m.sender === "system" ? (
            <p key={m.id} className="mx-auto max-w-[85%] text-center text-xs text-gray-500" dir="auto">{m.body}</p>
          ) : (
            <div key={m.id} className={`flex ${m.sender === "customer" ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${m.sender === "customer" ? "bg-white shadow-sm" : m.sender === "admin" ? "bg-pink-600 text-white" : "bg-gray-200 text-gray-800"}`}>
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">{m.sender === "customer" ? (info.name || "Customer") : m.sender === "admin" ? "You (Kamistor)" : "Hadia (automatic)"}</p>
                {m.body && <p className="whitespace-pre-line" dir="auto">{m.body}</p>}
                {m.cards?.length > 0 && <p className="mt-1 text-xs opacity-80">Showed: {m.cards.map(c => `${c.name} ($${c.price})`).join(", ")}</p>}
                <p className="mt-1 text-[10px] opacity-60">{new Date(m.created_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
              </div>
            </div>
          )
        ))}
      </div>
      {info.status !== "closed" ? (
        <form onSubmit={send} className="flex items-end gap-2 border-t p-3">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e); } }}
            rows={2} maxLength={2000} placeholder={info.status === "bot" ? "Write to take over from Hadia…" : "Write a reply…"} className="flex-1 resize-none rounded-lg border px-3 py-2 text-sm" dir="auto" />
          <Button type="submit" disabled={busy || !reply.trim()} className="bg-pink-600 hover:bg-pink-700">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="mr-1 h-4 w-4" />Send</>}</Button>
        </form>
      ) : (
        <p className="border-t p-3 text-center text-sm text-gray-500"><UserRound className="mr-1 inline h-4 w-4" />This chat has ended.</p>
      )}
    </>
  );
}
