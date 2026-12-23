import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MessageCircle, X, Send, Loader2, UserRound } from "lucide-react";
import { chat as chatApi } from "@/api/apiClient";
import { SITE } from "@/config/site";
import { WHATSAPP_PATH } from "./Consultation";

// Live chat: Hadia, the shopping assistant (answers from the product list — rules, no AI),
// and the Kamistor team, who can take over the chat at any time.
// The chat (id + private key) is kept in this browser so it continues across pages and visits.

const AVATAR = "/images/hadia.webp";
const STORE = "kamistorChat";
const LANGS = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "fa", name: "دری", dir: "rtl" },
  { code: "ps", name: "پښتو", dir: "rtl" },
  { code: "ur", name: "اردو", dir: "rtl" },
];
const T = {
  open: ["Chat with Hadia", "گفتگو با هادیه", "له هادیې سره خبرې", "ہادیہ سے بات کریں"],
  role: ["Shopping assistant · automatic replies", "دستیار خرید · پاسخ خودکار", "د پېرودلو مرستیاله · اتومات ځوابونه", "شاپنگ اسسٹنٹ · خودکار جوابات"],
  team: ["Kamistor team", "تیم کامیستور", "د کامیستور ټیم", "کامیسٹور ٹیم"],
  waitingTeam: ["Waiting for our team to reply…", "در انتظار جواب تیم ما…", "زموږ د ټیم ځواب ته انتظار…", "ٹیم کے جواب کا انتظار…"],
  placeholder: ["Ask about clothes, sizes, orders…", "درباره لباس، سایز، سفارش بپرسید…", "د جامو، سایز، فرمایش په اړه وپوښتئ…", "کپڑوں، سائز، آرڈر کے بارے میں پوچھیں…"],
  send: ["Send", "ارسال", "لېږل", "بھیجیں"],
  close: ["Close chat", "بستن", "بندول", "بند کریں"],
  person: ["Talk to a person", "صحبت با همکار ما", "له همکار سره خبرې", "نمائندے سے بات کریں"],
  name: ["Your name", "نام شما", "ستاسو نوم", "آپ کا نام"],
  email: ["Email (optional — so we can answer if you leave)", "ایمیل (اختیاری — تا اگر رفتید جواب بدهیم)", "برېښنالیک (اختیاري — که لاړئ ځواب درکړو)", "ای میل (اختیاری — اگر آپ چلے جائیں تو جواب دیں)"],
  connect: ["Connect me", "وصل شوم", "ما ونښلوئ", "مجھے ملائیں"],
  cancel: ["Cancel", "لغو", "لغوه", "منسوخ"],
  view: ["View", "دیدن", "کتل", "دیکھیں"],
  sizes: ["Sizes", "سایزها", "سایزونه", "سائز"],
  error: ["Couldn't send. Please try again.", "ارسال نشد. دوباره کوشش کنید.", "ونه لېږل شو. بیا هڅه وکړئ.", "نہیں بھیجا جا سکا۔ دوبارہ کوشش کریں۔"],
  ended: ["This chat has ended.", "این گفتگو پایان یافت.", "دا خبرې پای ته ورسېدې.", "یہ چیٹ ختم ہو گئی۔"],
  newChat: ["Start a new chat", "شروع گفتگوی جدید", "نوې خبرې پیل کړئ", "نئی چیٹ شروع کریں"],
  language: ["Language", "زبان", "ژبه", "زبان"],
};
const idx = { en: 0, fa: 1, ps: 2, ur: 3 };

const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || "null"); } catch { return null; } };
const save = (v) => localStorage.setItem(STORE, JSON.stringify(v));
const guessLang = () => {
  const saved = load()?.lang || localStorage.getItem("kamistorLang");
  if (saved && idx[saved] !== undefined) return saved;
  const n = (navigator.language || "").toLowerCase();
  return n.startsWith("fa") ? "fa" : n.startsWith("ps") ? "ps" : n.startsWith("ur") ? "ur" : "en";
};

function Avatar({ size = 40 }) {
  const [broken, setBroken] = useState(false);
  return broken ? (
    <span className="grid shrink-0 place-items-center rounded-full bg-rose-100 font-display text-rose-700" style={{ width: size, height: size }}>H</span>
  ) : (
    <img src={AVATAR} alt="Hadia" width={size} height={size} onError={() => setBroken(true)} className="shrink-0 rounded-full border-2 border-white object-cover shadow-sm" style={{ width: size, height: size }} />
  );
}

export default function ChatWidget({ user }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(guessLang);
  const [conv, setConv] = useState(() => load()); // { id, key, lang }
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("bot");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [humanForm, setHumanForm] = useState(null); // { name, email }
  const [unread, setUnread] = useState(false);
  const lastId = useRef(0);
  const listRef = useRef(null);
  const t = (k) => T[k][idx[lang]] || T[k][0];
  const dir = LANGS.find(l => l.code === lang)?.dir || "ltr";

  const addMessages = useCallback((list) => {
    if (!list?.length) return;
    setMessages(prev => {
      const known = new Set(prev.map(m => m.id));
      const fresh = list.filter(m => !known.has(m.id));
      if (fresh.length) lastId.current = Math.max(lastId.current, ...fresh.map(m => m.id));
      return fresh.length ? [...prev, ...fresh] : prev;
    });
  }, []);

  // Start a chat the first time it is opened
  const ensureChat = useCallback(async () => {
    if (conv?.id) return conv;
    const started = await chatApi.start({ language: lang, page: window.location.pathname, name: user?.full_name || "" });
    const c = { id: started.id, key: started.key, lang };
    save(c);
    setConv(c);
    setStatus(started.status);
    addMessages(started.messages);
    return c;
  }, [conv, lang, user, addMessages]);

  // Load / check for new messages (every 4 s while open; every 20 s when a person is answering)
  const poll = useCallback(async () => {
    const c = load();
    if (!c?.id) return;
    try {
      const r = await chatApi.messages(c.id, c.key, lastId.current);
      setStatus(r.status);
      if (r.messages.length) {
        addMessages(r.messages);
        if (!open && r.messages.some(m => m.sender === "admin")) setUnread(true);
      }
    } catch (e) {
      if (e.response?.status === 404) { localStorage.removeItem(STORE); setConv(null); setMessages([]); lastId.current = 0; }
    }
  }, [addMessages, open]);

  useEffect(() => { if (open) ensureChat().then(poll).catch(() => setError(t("error"))); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!conv?.id) return;
    const ms = open ? 4000 : (["waiting", "open"].includes(status) ? 20000 : 0);
    if (!ms) return;
    const timer = setInterval(poll, ms);
    return () => clearInterval(timer);
  }, [conv?.id, open, status, poll]);
  useEffect(() => { if (open) setUnread(false); }, [open]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [messages.length, open, humanForm]);
  useEffect(() => { if (conv?.id) save({ ...conv, lang }); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (body) => {
    const msg = String(body ?? text).trim();
    if (!msg || sending) return;
    setSending(true);
    setError("");
    try {
      const c = await ensureChat();
      const r = await chatApi.send(c.id, c.key, msg, lang);
      setStatus(r.status);
      addMessages(r.messages);
      setText("");
    } catch (e) {
      setError(e.response?.data?.error || t("error"));
    } finally {
      setSending(false);
    }
  };

  const askHuman = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const c = await ensureChat();
      const r = await chatApi.human(c.id, c.key, humanForm);
      setStatus(r.status);
      addMessages(r.messages);
      setHumanForm(null);
    } catch (err) {
      setError(err.response?.data?.error || t("error"));
    } finally {
      setSending(false);
    }
  };

  const doAction = (a) => {
    if (a.action === "human") setHumanForm({ name: user?.full_name || "", email: user?.email || "" });
    else if (a.href && /^https?:\/\//.test(a.href)) window.open(a.href, "_blank", "noopener");
    else if (a.href) { navigate(a.href); if (window.innerWidth < 768) setOpen(false); }
    else if (a.say) send(a.say);
  };

  const newChat = () => { localStorage.removeItem(STORE); setConv(null); setMessages([]); lastId.current = 0; setStatus("bot"); ensureChat().catch(() => setError(t("error"))); };
  const human = ["waiting", "open"].includes(status);

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 z-40 flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm font-semibold text-ink shadow-[0_12px_30px_-10px_rgba(74,13,38,0.45)] ring-1 ring-rose-100 transition-transform hover:-translate-y-0.5 bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-6"
          aria-label={t("open")}
        >
          <span className="relative"><Avatar size={36} />{unread && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-rose-600" />}</span>
          <span className="max-sm:hidden">{t("open")}</span>
          <MessageCircle className="h-4 w-4 text-rose-600 sm:hidden" aria-hidden="true" />
        </button>
      )}

      {open && (
        <section
          dir={dir}
          role="dialog"
          aria-label={t("open")}
          className="fixed inset-x-2 z-50 flex flex-col overflow-hidden rounded-2xl border border-rose-100 bg-cream shadow-[0_24px_60px_-20px_rgba(74,13,38,0.5)] bottom-[calc(76px+env(safe-area-inset-bottom))] top-16 sm:inset-x-auto sm:right-4 sm:top-auto sm:h-[600px] sm:max-h-[calc(100vh-120px)] sm:w-[380px] lg:bottom-6"
        >
          <header className="flex items-center gap-3 bg-night px-4 py-3 text-cream">
            {human ? <span className="grid h-10 w-10 place-items-center rounded-full bg-white/15"><UserRound className="h-5 w-5" /></span> : <Avatar size={40} />}
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{human ? t("team") : "Hadia"}</p>
              <p className="truncate text-xs text-cream/75">{status === "waiting" ? t("waitingTeam") : human ? "Kamistor" : t("role")}</p>
            </div>
            <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t("language")} className="h-8 rounded-md border border-white/25 bg-white/10 px-1.5 text-xs text-cream [&>option]:text-ink">
              {LANGS.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
            {SITE.whatsapp && (
              <a href={`https://wa.me/${SITE.whatsapp.replace(/[^\d]/g, "")}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp" className="rounded-full p-1.5 text-[#25D366] hover:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d={WHATSAPP_PATH} /></svg>
              </a>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label={t("close")} className="rounded-full p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
            {messages.map(m => <Bubble key={m.id} m={m} t={t} onAction={doAction} onLink={() => { if (window.innerWidth < 768) setOpen(false); }} />)}
            {humanForm && (
              <form onSubmit={askHuman} className="space-y-2 rounded-xl border border-rose-200 bg-white p-3">
                <input required value={humanForm.name} onChange={(e) => setHumanForm({ ...humanForm, name: e.target.value })} placeholder={t("name")} className="h-10 w-full rounded-md border border-ink/15 px-3 text-sm" maxLength={120} />
                <input type="email" dir="ltr" value={humanForm.email} onChange={(e) => setHumanForm({ ...humanForm, email: e.target.value })} placeholder={t("email")} className="h-10 w-full rounded-md border border-ink/15 px-3 text-sm" maxLength={255} />
                <div className="flex gap-2">
                  <button type="submit" disabled={sending} className="flex-1 rounded-full bg-rose-600 py-2 text-sm font-semibold text-white disabled:opacity-60">{t("connect")}</button>
                  <button type="button" onClick={() => setHumanForm(null)} className="rounded-full px-4 py-2 text-sm text-ink-soft">{t("cancel")}</button>
                </div>
              </form>
            )}
            {status === "closed" && (
              <div className="text-center">
                <p className="text-xs text-ink-muted">{t("ended")}</p>
                <button type="button" onClick={newChat} className="mt-2 rounded-full border border-rose-300 px-4 py-1.5 text-sm font-semibold text-rose-700">{t("newChat")}</button>
              </div>
            )}
          </div>

          {error && <p className="px-4 pb-1 text-xs text-rose-700" role="alert">{error}</p>}
          {status !== "closed" && (
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-rose-100 bg-white p-2.5">
              {!human && !humanForm && (
                <button type="button" onClick={() => doAction({ action: "human" })} className="shrink-0 rounded-full p-2 text-ink-soft hover:bg-rose-50" aria-label={t("person")} title={t("person")}><UserRound className="h-5 w-5" /></button>
              )}
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                maxLength={1000}
                placeholder={t("placeholder")}
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-2xl border border-ink/15 px-3 py-2 text-sm focus:border-rose-400 focus:outline-none"
                aria-label={t("placeholder")}
              />
              <button type="submit" disabled={sending || !text.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-600 text-white disabled:opacity-50" aria-label={t("send")}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}

function Bubble({ m, t, onAction, onLink }) {
  if (m.sender === "system") {
    return <p className="mx-auto max-w-[90%] rounded-lg bg-rose-50 px-3 py-2 text-center text-xs text-ink-soft">{m.body}</p>;
  }
  const mine = m.sender === "customer";
  return (
    <div className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
      {!mine && (m.sender === "bot" ? <Avatar size={28} /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-night text-[11px] font-bold text-cream">K</span>)}
      <div className={`max-w-[85%] space-y-2 ${mine ? "items-end" : ""}`}>
        {m.body && (
          <p className={`whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${mine ? "rounded-br-md bg-rose-600 text-white" : "rounded-bl-md bg-white text-ink shadow-sm ring-1 ring-rose-100"}`}>{m.body}</p>
        )}
        {m.cards?.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {m.cards.map(c => (
              <Link key={c.url} to={c.url} onClick={onLink} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-rose-100 hover:ring-rose-300">
                {c.image && <img src={c.image} alt={c.name} loading="lazy" className="aspect-[3/4] w-full object-cover object-top" />}
                <span className="block px-2 pb-2 pt-1.5">
                  <span className="line-clamp-2 block text-[12px] font-medium leading-tight text-ink" dir="ltr">{c.name}</span>
                  <span className="mt-0.5 flex items-baseline gap-1.5" dir="ltr">
                    <span className="text-sm font-semibold text-rose-600">${c.price}</span>
                    {c.was && <span className="text-[11px] text-ink-muted line-through">${c.was}</span>}
                  </span>
                  {c.sizes?.length > 0 && <span className="block truncate text-[10px] text-ink-muted"><span>{t("sizes")}</span>: <span dir="ltr">{c.sizes.join(" · ")}</span></span>}
                  <span className="mt-1 block text-[11px] font-semibold text-rose-700">{t("view")} →</span>
                </span>
              </Link>
            ))}
          </div>
        )}
        {m.actions?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {m.actions.map((a, i) => (
              <button key={i} type="button" onClick={() => onAction(a)} className="rounded-full border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50">{a.label}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
