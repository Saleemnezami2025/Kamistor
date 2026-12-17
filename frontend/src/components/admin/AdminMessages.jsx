import React, { useEffect, useMemo, useState } from "react";
import { messages as messagesApi } from "@/api/apiClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Inbox, Mail, Reply, Trash2, Search, Loader2, MailOpen } from "lucide-react";
import { toast } from "sonner";

// Messages customers send from the Contact page
export default function AdminMessages() {
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState("unread");
  const [term, setTerm] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = () => messagesApi.inbox().then(setList).catch(() => { setList([]); toast.error("Couldn't load messages"); });
  useEffect(() => { load(); }, []);

  const unread = (list || []).filter(m => !m.is_read).length;
  const shown = useMemo(() => {
    const t = term.trim().toLowerCase();
    return (list || []).filter(m => (filter === "all" || !m.is_read || m.id === openId) && (!t || [m.name, m.email, m.subject, m.message].some(v => v?.toLowerCase().includes(t))));
  }, [list, filter, term, openId]);

  const setRead = async (m, isRead) => {
    try {
      await messagesApi.markRead(m.id, isRead);
      setList(prev => prev.map(x => (x.id === m.id ? { ...x, is_read: isRead } : x)));
    } catch {
      toast.error("Couldn't save");
    }
  };

  const open = (m) => {
    setOpenId(openId === m.id ? null : m.id);
    if (!m.is_read) setRead(m, true);
  };

  const remove = async (m) => {
    if (!window.confirm(`Delete the message from ${m.name}? This can't be undone.`)) return;
    try {
      await messagesApi.removeMessage(m.id);
      setList(prev => prev.filter(x => x.id !== m.id));
      toast.success("Message deleted");
    } catch {
      toast.error("Couldn't delete");
    }
  };

  const replyLink = (m) => `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || "Your message to Kamistor"}`)}&body=${encodeURIComponent(`\n\n---\nOn ${new Date(m.created_date).toLocaleString()}, ${m.name} wrote:\n${m.message}`)}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
        <p className="mt-1 text-sm text-gray-600">What customers send from the Contact page. Reply opens your email app with their message quoted.</p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex gap-2" role="tablist" aria-label="Show">
          {[["unread", `Unread (${unread})`], ["all", `All (${(list || []).length})`]].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === k ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, email or text…" className="pl-10" />
        </div>
      </div>

      {list === null ? (
        <div className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-pink-600" /></div>
      ) : shown.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-gray-500"><Inbox className="mx-auto mb-3 h-10 w-10 text-gray-300" />{filter === "unread" ? "No unread messages." : "No messages yet."}</CardContent></Card>
      ) : (
        <ul className="space-y-3">
          {shown.map(m => (
            <li key={m.id}>
              <Card className={m.is_read ? "" : "border-pink-200 bg-pink-50/40"}>
                <CardContent className="pt-5">
                  <button type="button" onClick={() => open(m)} aria-expanded={openId === m.id} className="flex w-full items-start justify-between gap-4 text-left">
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-900">{m.name}</span>
                        <span className="text-sm text-gray-500">{m.email}</span>
                        {!m.is_read && <Badge className="bg-pink-600 hover:bg-pink-600">New</Badge>}
                      </span>
                      <span className="mt-1 block truncate text-sm font-medium text-gray-800">{m.subject || "(no subject)"}</span>
                      {openId !== m.id && <span className="mt-0.5 block truncate text-sm text-gray-600">{m.message}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-gray-500">{new Date(m.created_date).toLocaleString()}</span>
                  </button>
                  {openId === m.id && (
                    <div className="mt-4 space-y-4">
                      <p className="whitespace-pre-wrap rounded-md bg-white p-4 text-sm leading-relaxed text-gray-800 ring-1 ring-gray-100">{m.message}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild className="bg-pink-600 hover:bg-pink-700"><a href={replyLink(m)}><Reply className="mr-2 h-4 w-4" />Reply by email</a></Button>
                        <Button variant="outline" onClick={() => setRead(m, !m.is_read)}>
                          {m.is_read ? <><Mail className="mr-2 h-4 w-4" />Mark unread</> : <><MailOpen className="mr-2 h-4 w-4" />Mark read</>}
                        </Button>
                        <Button variant="ghost" className="text-red-700" onClick={() => remove(m)}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
