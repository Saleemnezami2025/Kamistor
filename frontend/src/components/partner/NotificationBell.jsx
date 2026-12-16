import React, { useEffect, useRef, useState, useCallback } from "react";
import { Bell } from "lucide-react";
import { notifications } from "@/api/apiClient";

const timeAgo = (date) => {
  const mins = Math.round((Date.now() - new Date(date)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

// Bell with unread count; checks for new notifications every minute and when the app comes back into view
export default function NotificationBell({ onNavigate }) {
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const panel = useRef(null);

  const load = useCallback(() => notifications.list().then(setData).catch(() => {}), []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => panel.current && !panel.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const toggle = () => {
    setOpen(o => !o);
    if (!open && data.unread > 0) {
      notifications.readAll().catch(() => {});
      setData(d => ({ ...d, unread: 0 }));
    }
  };

  return (
    <div className="relative" ref={panel}>
      <button type="button" onClick={toggle} className="relative p-3 text-ink-soft hover:text-ink" aria-label={`Notifications${data.unread ? `, ${data.unread} new` : ""}`} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {data.unread > 0 && (
          <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-rose-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white">
            {data.unread > 9 ? "9+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-[min(22rem,calc(100vw-2rem))] border border-ink/15 bg-white shadow-lg">
          <p className="border-b border-ink/10 px-4 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-ink-muted">Notifications</p>
          {data.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">Nothing yet.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-ink/10 overflow-y-auto">
              {data.items.map(n => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => { setOpen(false); onNavigate?.(n.url); }}
                    className={`block w-full px-4 py-3 text-left hover:bg-cream ${n.read_at ? "" : "bg-rose-50/60"}`}
                  >
                    <span className="block text-sm font-semibold text-ink">{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-sm text-ink-soft">{n.body}</span>}
                    <span className="mt-1 block text-xs text-ink-muted">{timeAgo(n.created_date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
