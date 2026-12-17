import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth, customOrders, upload } from "@/api/apiClient";
import { User, CustomOrder } from "@/api/entities";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, LogOut, Printer, ArrowLeft, RefreshCw, Camera, X, Truck, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import Seo from "../components/Seo";
import { createPageUrl } from "@/utils";
import { STAGES, TAILOR_NEXT, MEASUREMENT_FIELDS, stageOf, stageIndex, humanize, daysUntil } from "@/lib/atelier";
import { usePortalApp } from "@/lib/pwa";
import PortalAppCard from "../components/partner/PortalAppCard";
import NotificationBell from "../components/partner/NotificationBell";
import DocumentsPanel from "../components/partner/DocumentsPanel";
import TailorDesigns from "../components/partner/TailorDesigns";
import MonthlyStatement, { money } from "../components/partner/MonthlyStatement";

const QUEUES = [
  // Orders for the tailor's own designs arrive here first; Kamistor confirms payment before work starts
  { key: 'new', label: 'New', statuses: ['pending', 'confirmed'] },
  { key: 'todo', label: 'To start', statuses: ['assigned'] },
  { key: 'progress', label: 'Sewing', statuses: ['cutting', 'stitching', 'finishing', 'quality_check'] },
  { key: 'ship', label: 'To ship', statuses: ['ready_to_ship'] },
  { key: 'done', label: 'Sent', statuses: ['shipped', 'delivered'] }
];

const TABS = [['orders', 'Orders'], ['designs', 'My designs'], ['earnings', 'My pay'], ['documents', 'Documents']];
// Measured on the finished garment for the Fit Promise quality check
const QC_FIELDS = [
  { key: 'qad_height', label: 'Kameez length' },
  { key: 'baghal_chest', label: 'Chest' },
  { key: 'asteen_sleeve', label: 'Sleeve' }
];
const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL', 'Hand delivered'];

const PRODUCTION_STAGES = STAGES.filter(s => ['assigned', 'cutting', 'stitching', 'finishing', 'quality_check', 'ready_to_ship', 'shipped'].includes(s.key));

// Tailor app: sign in once (stays signed in), see assigned orders with the customer's
// measurements and delivery address, send finished photos for quality check, ship, and see pay.
export default function Atelier() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const checkUser = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      setChecking(false);
      return;
    }
    try {
      const me = await User.me();
      setUser(['tailor', 'admin'].includes(me.role) ? me : null);
    } catch (error) {
      setUser(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { checkUser(); }, [checkUser]);

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  return (
    <div className="min-h-screen bg-cream text-ink">
      <Seo title="Atelier | Kamistor" description="Kamistor tailor workroom." path="/Atelier" noindex />
      {checking ? (
        <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
      ) : user ? (
        <Workroom user={user} onSignOut={signOut} />
      ) : (
        <StaffLogin onSignedIn={checkUser} />
      )}
    </div>
  );
}

function StaffLogin({ onSignedIn }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await auth.login({ login: login.trim(), password });
      if (!['tailor', 'admin'].includes(result.user?.role)) {
        localStorage.removeItem('token');
        setError("This account doesn't have workroom access.");
        return;
      }
      onSignedIn();
    } catch (err) {
      setError(err.response?.data?.error === 'Invalid credentials' ? "Wrong username or password." : (err.response?.data?.error || "Couldn't sign in. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="eyebrow">Kamistor</p>
        <h1 className="mt-2 font-display text-5xl">Atelier</h1>
        <p className="mt-2 text-sm text-ink-muted">The tailor app. Sign in with your email or username.</p>

        <label htmlFor="login" className="mt-8 block text-sm font-medium">Username or email</label>
        <input
          id="login"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
          className="mt-2 h-12 w-full border border-ink/20 bg-white px-4 text-base focus:border-ink focus:outline-none"
        />
        <label htmlFor="password" className="mt-5 block text-sm font-medium">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
          className="mt-2 h-12 w-full border border-ink/20 bg-white px-4 text-base focus:border-ink focus:outline-none"
        />
        {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
        <Link to="/ResetPassword" className="mt-3 inline-block text-sm text-ink-soft underline underline-offset-4">Forgot password?</Link>
        <button type="submit" disabled={busy} className="btn-ink mt-8 w-full disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Sign in"}
        </button>
        <p className="mt-8 text-center text-sm text-ink-soft">
          Are you a tailor? <Link to={createPageUrl("Join?type=tailor")} className="font-semibold text-rose-700 underline underline-offset-4">Apply to sew for Kamistor</Link>
        </p>
      </form>
    </main>
  );
}

function Workroom({ user, onSignOut }) {
  const location = useLocation();
  const navigate = useNavigate();
  const app = usePortalApp("/atelier.webmanifest");
  const params = new URLSearchParams(location.search);
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'orders';
  const setTab = (key) => navigate(key === 'orders' ? '/Atelier' : `/Atelier?tab=${key}`, { replace: true });

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState('todo');
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await CustomOrder.assigned();
      setOrders(list);
      // Open on the queue that needs the tailor most
      setQueue(q => {
        if (q !== 'todo' || list.some(o => o.status === 'assigned')) return q;
        if (list.some(o => o.status === 'ready_to_ship')) return 'ship';
        if (list.some(o => ['pending', 'confirmed'].includes(o.status))) return 'new';
        return q;
      });
    } catch (error) {
      if (error.response?.status === 403 || error.response?.status === 401) {
        onSignOut();
        return;
      }
      toast.error("Couldn't load your orders.");
    } finally {
      setLoading(false);
    }
  }, [onSignOut]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const replaceOrder = (updated) => setOrders(prev => prev.map(o => (o.id === updated.id ? updated : o)));
  const counts = Object.fromEntries(QUEUES.map(q => [q.key, orders.filter(o => q.statuses.includes(o.status)).length]));
  const visible = orders.filter(o => QUEUES.find(q => q.key === queue).statuses.includes(o.status));
  const open = orders.find(o => o.id === openId);

  const goTo = (url) => {
    if (!url) return;
    setOpenId(null);
    if (url.startsWith('/Atelier')) { navigate(url); load(); } else window.location.href = url;
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur print:hidden" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl">Atelier</span>
            <span className="hidden text-sm text-ink-muted sm:inline">{user.full_name}</span>
          </div>
          <div className="flex items-center">
            <button type="button" onClick={load} className="p-3 text-ink-soft hover:text-ink" aria-label="Refresh orders">
              <RefreshCw className="h-5 w-5" />
            </button>
            <NotificationBell onNavigate={goTo} />
            <button type="button" onClick={onSignOut} className="flex items-center gap-2 p-3 text-sm text-ink-soft hover:text-ink" aria-label="Sign out">
              <LogOut className="h-5 w-5" aria-hidden="true" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        {!open && (
          <nav className="mx-auto flex max-w-5xl gap-6 px-4" aria-label="Atelier sections">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={tab === key ? 'page' : undefined}
                className={`border-b-2 pb-3 text-sm font-semibold ${tab === key ? 'border-ink text-ink' : 'border-transparent text-ink-muted'}`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28">
        {open ? (
          <OrderSheet order={open} onBack={() => setOpenId(null)} onUpdated={replaceOrder} />
        ) : tab === 'designs' ? (
          <TailorDesigns />
        ) : tab === 'earnings' ? (
          <TailorPay />
        ) : tab === 'documents' ? (
          <DocumentsPanel partnerType="tailor" />
        ) : (
          <>
            <PortalAppCard app={app} appName="Atelier" />
            <div role="tablist" aria-label="Order queues" className="mt-6 grid grid-cols-5 border border-ink/15">
              {QUEUES.map(q => (
                <button
                  key={q.key}
                  role="tab"
                  type="button"
                  aria-selected={queue === q.key}
                  onClick={() => setQueue(q.key)}
                  className={`px-1 py-4 text-center transition-colors ${queue === q.key ? 'bg-ink text-cream' : 'bg-white text-ink hover:bg-cream-deep'}`}
                >
                  <span className="block font-display text-3xl tabular-nums leading-none">{counts[q.key]}</span>
                  <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.12em]">{q.label}</span>
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
            ) : visible.length === 0 ? (
              <p className="py-20 text-center text-ink-muted">
                {queue === 'new' ? "No new orders. When a customer orders one of your designs it shows here first, while Kamistor confirms it." : queue === 'todo' ? "Nothing new to start. New orders appear here — and on your phone — when they're assigned to you." : "No orders here."}
              </p>
            ) : (
              <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
                {visible.map(order => <OrderRow key={order.id} order={order} onOpen={() => setOpenId(order.id)} />)}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  );
}

function TailorPay() {
  const [data, setData] = useState(null);
  useEffect(() => { customOrders.earnings().then(setData).catch(() => toast.error("Couldn't load your pay.")); }, []);
  if (!data) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const t = data.totals;
  const stats = [
    ['Made this month', t.made_this_month],
    ['Earned this month', money(t.this_month)],
    ['Garments made', t.garments_made],
    ['Waiting to be paid', money(t.balance)]
  ];
  return (
    <div className="pt-6">
      <dl className="grid grid-cols-2 border-l border-t border-ink/15">
        {stats.map(([label, value]) => (
          <div key={label} className="border-b border-r border-ink/15 bg-white px-4 py-4">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-1 font-display text-3xl tabular-nums leading-none">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-soft">A garment counts once Kamistor approves it at quality check. You're paid for each month after it ends.</p>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">By month</h2>
      <MonthlyStatement months={data.months} countLabel="garments" />

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Garments</h2>
      <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
        {data.lines.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-muted">No garments yet.</li>}
        {data.lines.map(l => (
          <li key={l.order_id} className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{l.garment_name}</span>
              <span className="text-xs text-ink-muted">
                {l.order_number} · {l.completed_date ? `approved ${new Date(l.completed_date).toLocaleDateString()}` : stageOf(l.status).label}
              </span>
            </span>
            <span className={`tabular-nums ${l.counts ? 'font-semibold' : 'text-ink-muted'}`}>{money(l.fee)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DueLabel({ date }) {
  const days = daysUntil(date);
  if (days === null) return <span className="text-ink-muted">No due date</span>;
  const label = new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (days < 0) return <span className="font-semibold text-rose-600">Overdue · {label}</span>;
  if (days <= 2) return <span className="font-semibold text-gold">Due {days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}</span>;
  return <span className="text-ink-soft">Due {label}</span>;
}

function OrderRow({ order, onOpen }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 py-5 text-left hover:bg-white/60">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-2xl leading-tight">{order.garment_name || humanize(order.clothing_style)}</span>
            <span className="text-xs tabular-nums text-ink-muted">{order.order_number}</span>
          </div>
          <p className="mt-1 text-sm text-ink-soft capitalize">
            {humanize(order.fabric_type)} · {order.color} · for {order.ship_to?.name || order.customer_first_name}
          </p>
          <p className="mt-1 text-sm">
            {order.awaiting_confirmation
              ? <span className="font-semibold text-amber-700">Waiting for Kamistor to confirm — don't cut yet</span>
              : order.status === 'ready_to_ship'
              ? <span className="font-semibold text-emerald-700">Approved — ship to {order.ship_to?.city}</span>
              : <DueLabel date={order.due_date} />}
            {order.tailor_fee > 0 && <span className="text-ink-muted"> · {money(order.tailor_fee)}</span>}
          </p>
        </div>
        <span className="shrink-0 border border-ink/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]">
          {stageOf(order.status).label}
        </span>
      </button>
    </li>
  );
}

function ShipTo({ to }) {
  if (!to) return null;
  const lines = [to.street, to.apartment || to.address2, [to.city, to.state, to.zip || to.zipCode || to.postal_code].filter(Boolean).join(', '), to.country].filter(Boolean);
  return (
    <section className="mt-8" aria-labelledby="ship-heading">
      <h2 id="ship-heading" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Customer · deliver to</h2>
      <div className="mt-3 border border-ink/15 bg-white px-4 py-4">
        <p className="text-lg font-semibold">{to.name}</p>
        <p className="mt-1 flex items-start gap-2 text-ink-soft">
          <MapPin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{lines.map(l => <span key={l} className="block">{l}</span>)}</span>
        </p>
        {to.phone && (
          <a href={`tel:${to.phone}`} className="mt-2 flex items-center gap-2 text-rose-700 print:text-ink">
            <Phone className="h-4 w-4" aria-hidden="true" /> {to.phone}
          </a>
        )}
      </div>
    </section>
  );
}

function PhotoPicker({ photos, setPhotos }) {
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const add = async (files) => {
    setBusy(true);
    try {
      for (const file of [...files].slice(0, 6 - photos.length)) {
        const { url } = await upload.single(file);
        setPhotos(p => [...p, url]);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Photo upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {photos.map(url => (
          <div key={url} className="relative h-24 w-20">
            <img src={url} alt="Finished garment" className="h-full w-full border border-ink/15 object-cover" />
            <button type="button" onClick={() => setPhotos(p => p.filter(x => x !== url))} className="absolute -right-2 -top-2 rounded-full bg-ink p-1 text-cream" aria-label="Remove photo">
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < 6 && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-24 w-20 flex-col items-center justify-center gap-1 border border-dashed border-ink/30 bg-white text-xs text-ink-soft">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Camera className="h-5 w-5" aria-hidden="true" />}
            Add photo
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => e.target.files?.length && add(e.target.files)} />
    </div>
  );
}

function OrderSheet({ order, onBack, onUpdated }) {
  const [notes, setNotes] = useState(order.production_notes || "");
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [finished, setFinished] = useState({});
  const qcReady = photos.length > 0 && QC_FIELDS.every(f => Number(finished[f.key]) > 0);
  const [carrier, setCarrier] = useState("USPS");
  const [tracking, setTracking] = useState("");
  const next = TAILOR_NEXT[order.status];
  const unit = order.measurements?.unit || 'cm';
  const current = stageIndex(order.status);

  const advance = async (to, extra = {}) => {
    setBusy(true);
    try {
      const updated = await customOrders.setStatus(order.id, to, undefined, extra);
      onUpdated(updated);
      toast.success(to === 'quality_check' ? 'Sent to Kamistor for quality check' : to === 'shipped' ? 'Marked as shipped — the customer has been emailed' : `Moved to ${stageOf(to).label.toLowerCase()}`);
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't update the order.");
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async () => {
    try {
      await CustomOrder.saveNotes(order.id, notes);
      onUpdated({ ...order, production_notes: notes });
      toast.success("Notes saved");
    } catch (error) {
      toast.error("Couldn't save notes.");
    }
  };

  const c = order.customizations || {};
  const details = [
    ['Collar', c.collar_style],
    ['Sleeves', c.sleeve_style],
    ['Embroidery', c.embroidery ? (c.embroidery_details || 'Yes') : null],
  ].filter(([, v]) => v);

  return (
    <article className="pt-6">
      <div className="flex items-center justify-between print:hidden">
        <button type="button" onClick={onBack} className="flex items-center gap-2 py-2 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All orders
        </button>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-2 py-2 text-sm text-ink-soft hover:text-ink">
          <Printer className="h-4 w-4" aria-hidden="true" /> Print sheet
        </button>
      </div>

      <header className="mt-4 border-b border-ink pb-5">
        <p className="text-xs tabular-nums text-ink-muted">{order.order_number}</p>
        <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">{order.garment_name || humanize(order.clothing_style)}</h1>
        <p className="mt-2 text-ink-soft capitalize">{humanize(order.fabric_type)} · {order.color}</p>
        <p className="mt-1 text-sm"><DueLabel date={order.due_date} />{order.tailor_fee > 0 && <span className="text-ink-soft"> · Your pay {money(order.tailor_fee)}</span>}</p>
      </header>

      {order.awaiting_confirmation && (
        <p className="mt-5 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>New order for your design.</strong> Kamistor is checking the measurements and payment with the customer.
          Please don't cut the cloth yet — you'll get a message when it's confirmed, with the delivery address and due date.
        </p>
      )}
      {order.status === 'cancelled' && (
        <p className="mt-5 border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900"><strong>Cancelled.</strong> Please don't work on this order.</p>
      )}

      <ol className="mt-5 flex gap-1 print:hidden" aria-label="Progress">
        {PRODUCTION_STAGES.map((s) => {
          const i = stageIndex(s.key);
          return (
            <li key={s.key} className="flex-1">
              <span className={`block h-1.5 ${i <= current ? 'bg-ink' : 'bg-ink/15'}`} />
              <span className={`mt-2 hidden text-[11px] font-medium uppercase tracking-wide sm:block ${i === current ? 'text-ink' : 'text-ink-muted'}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-sm font-semibold sm:hidden">{stageOf(order.status).label}</p>

      <section className="mt-8" aria-labelledby="measurements-heading">
        <h2 id="measurements-heading" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Measurements ({unit})</h2>
        <dl className="mt-3 grid grid-cols-2 border-l border-t border-ink/15 sm:grid-cols-4">
          {MEASUREMENT_FIELDS.map(f => (
            <div key={f.key} className="border-b border-r border-ink/15 bg-white px-4 py-4">
              <dt className="text-xs text-ink-muted">{f.label}</dt>
              <dd className="mt-1 font-display text-4xl tabular-nums leading-none">
                {order.measurements?.[f.key] ?? <span className="text-xl text-ink-muted">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {(details.length > 0 || c.special_instructions) && (
        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Design</h2>
          {details.length > 0 && (
            <dl className="mt-3 divide-y divide-ink/10 border-y border-ink/10">
              {details.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-right font-medium capitalize">{humanize(v)}</dd>
                </div>
              ))}
            </dl>
          )}
          {c.special_instructions && (
            <p className="mt-4 border-l-2 border-gold bg-white px-4 py-3 text-ink">
              <span className="block text-xs font-semibold uppercase tracking-[0.15em] text-ink-muted">Customer note</span>
              {c.special_instructions}
            </p>
          )}
        </section>
      )}

      <ShipTo to={order.ship_to} />

      {order.finished_photos?.length > 0 && (
        <section className="mt-8 print:hidden">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Photos sent for quality check</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {order.finished_photos.map(url => <img key={url} src={url} alt="Finished garment" className="h-24 w-20 border border-ink/15 object-cover" />)}
          </div>
        </section>
      )}

      {['shipped', 'delivered'].includes(order.status) && order.tracking_number && (
        <p className="mt-8 flex items-center gap-2 border border-ink/10 bg-white px-4 py-3 text-sm">
          <Truck className="h-4 w-4" aria-hidden="true" /> Sent by {order.carrier} · {order.tracking_number}
        </p>
      )}

      <section className="mt-8 print:hidden">
        <label htmlFor="notes" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Workroom notes</label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Fabric issues, questions for the manager…"
          className="mt-3 rounded-none border-ink/20 bg-white"
        />
        <button type="button" onClick={saveNotes} disabled={notes === (order.production_notes || "")} className="mt-2 text-sm font-medium text-ink underline underline-offset-4 disabled:text-ink-muted disabled:no-underline">
          Save notes
        </button>
      </section>

      {order.status === 'finishing' && (
        <section className="mt-8 print:hidden">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Photos of the finished garment</h2>
          <p className="mt-1 text-sm text-ink-soft">Front, back and any embroidery. Kamistor checks them before you ship.</p>
          <div className="mt-3"><PhotoPicker photos={photos} setPhotos={setPhotos} /></div>

          <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Measure the finished garment ({unit})</h2>
          <p className="mt-1 text-sm text-ink-soft">Lay it flat and measure. Kamistor compares these with the order.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {QC_FIELDS.map(f => (
              <label key={f.key} className="block text-sm">
                <span className="block text-ink-soft">{f.label}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0"
                  value={finished[f.key] || ""}
                  onChange={(e) => setFinished(m => ({ ...m, [f.key]: e.target.value }))}
                  className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base tabular-nums"
                />
                <span className="mt-0.5 block text-xs text-ink-muted">Ordered: {order.measurements?.[f.key] ?? '—'}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {order.status === 'ready_to_ship' && (
        <section className="mt-8 border-2 border-emerald-600/40 bg-white p-4 print:hidden">
          <h2 className="font-semibold text-emerald-800">Approved — post it to the customer</h2>
          <p className="mt-1 text-sm text-ink-soft">Pack it carefully, send it to the address above, then enter the tracking number.</p>
          <label htmlFor="carrier" className="mt-4 block text-sm font-medium">Carrier</label>
          <select id="carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base">
            {CARRIERS.map(c => <option key={c}>{c}</option>)}
          </select>
          <label htmlFor="tracking" className="mt-3 block text-sm font-medium">Tracking number</label>
          <input id="tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} autoCapitalize="characters" className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base" />
        </section>
      )}

      {next || order.status === 'ready_to_ship' ? (
        <div className="fixed inset-x-0 bottom-0 border-t border-ink/10 bg-cream/95 p-4 backdrop-blur print:hidden" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
          <div className="mx-auto max-w-5xl">
            {order.status === 'ready_to_ship' ? (
              <button type="button" onClick={() => advance('shipped', { carrier, tracking_number: tracking.trim() })} disabled={busy || !tracking.trim()} className="btn-ink h-14 w-full text-base disabled:opacity-60">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : 'Shipped — tell the customer'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => advance(next.to, next.to === 'quality_check' ? { photos, finished_measurements: finished } : {})}
                disabled={busy || (next.to === 'quality_check' && !qcReady)}
                className="btn-ink h-14 w-full text-base disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : next.to === 'quality_check' && !qcReady ? 'Add a photo and the 3 measurements' : next.action}
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-10 border border-ink/10 bg-white px-4 py-4 text-sm text-ink-soft print:hidden">
          {order.status === 'quality_check' ? "Kamistor is checking your photos. You'll get a notification when it's approved to ship, or if it needs changes." : `This order is ${stageOf(order.status).label.toLowerCase()}.`}
        </p>
      )}
    </article>
  );
}
