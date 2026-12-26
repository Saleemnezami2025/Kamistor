import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth, customOrders, upload } from "@/api/apiClient";
import { User, CustomOrder } from "@/api/entities";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, LogOut, Printer, ArrowLeft, RefreshCw, Camera, X, Truck, MapPin, Phone, Scissors, Shirt, Wallet, FileText, ChevronRight, Languages } from "lucide-react";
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
import { PartnerI18n, usePartnerT, LanguagePicker, LANGS, CHOSEN } from "@/lib/i18n/partner";

const QUEUES = [
  // Orders for the tailor's own designs arrive here first; Kamistor confirms payment before work starts
  { key: 'new', statuses: ['pending', 'confirmed'] },
  { key: 'todo', statuses: ['assigned'] },
  { key: 'progress', statuses: ['cutting', 'stitching', 'finishing', 'quality_check'] },
  { key: 'ship', statuses: ['ready_to_ship'] },
  { key: 'done', statuses: ['shipped', 'delivered'] }
];

const TABS = ['orders', 'designs', 'earnings', 'documents'];
const TAB_ICONS = { orders: Scissors, designs: Shirt, earnings: Wallet, documents: FileText };
// Measured on the finished garment for the Fit Promise quality check
const QC_FIELDS = ['qad_height', 'baghal_chest', 'asteen_sleeve'];
const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL', 'Hand delivered'];
const stageName = (t, status) => t(`stage.${status}`);

const PRODUCTION_STAGES = STAGES.filter(s => ['assigned', 'cutting', 'stitching', 'finishing', 'quality_check', 'ready_to_ship', 'shipped'].includes(s.key));

// Tailor app: sign in once (stays signed in), see assigned orders with the customer's
// measurements and delivery address, send finished photos for quality check, ship, and see pay.
export default function Atelier() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [langChosen, setLangChosen] = useState(() => typeof localStorage !== 'undefined' && !!localStorage.getItem(CHOSEN));

  const checkUser = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      setChecking(false);
      return;
    }
    try {
      // A fresh sign-in each time the app opens: tailors stay signed in until they sign out
      await auth.refresh().catch(() => {});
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
    <PartnerI18n user={user}>
    <div className="min-h-screen bg-cream text-ink">
      <Seo title="Atelier | Kamistor" description="Kamistor tailor workroom." path="/Atelier" noindex />
      {checking ? (
        <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
      ) : !langChosen ? (
        <LanguageChooser onDone={() => setLangChosen(true)} />
      ) : user ? (
        <Workroom user={user} onSignOut={signOut} />
      ) : (
        <StaffLogin onSignedIn={checkUser} />
      )}
    </div>
    </PartnerI18n>
  );
}

// First time the app opens on a phone: one big choice, written in each language's own script
function LanguageChooser({ onDone }) {
  const { lang, setLang } = usePartnerT();
  const pick = (code) => {
    setLang(code);
    onDone();
  };
  return (
    <main className="flex min-h-screen flex-col justify-center px-5 py-10" style={{ paddingTop: 'calc(2.5rem + env(safe-area-inset-top))' }}>
      <div className="mx-auto w-full max-w-sm">
        <Languages className="h-8 w-8 text-rose-700" aria-hidden="true" />
        <h1 className="mt-4 font-display text-4xl leading-tight">Atelier</h1>
        <p className="mt-3 text-lg leading-relaxed" dir="rtl" lang="fa-AF">زبان خود را انتخاب کنید</p>
        <p className="text-lg leading-relaxed" dir="rtl" lang="ps-AF">خپله ژبه وټاکئ</p>
        <p className="text-base text-ink-soft">Choose your language</p>
        <div className="mt-8 grid gap-3">
          {['fa', 'ps', 'en', 'ur'].map(code => {
            const l = LANGS.find(x => x.code === code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => pick(code)}
                dir={l.dir}
                className={`flex h-16 items-center justify-between border px-5 text-2xl transition-colors active:bg-ink active:text-cream ${lang === code ? 'border-ink bg-white' : 'border-ink/20 bg-white/70'}`}
              >
                <span className={l.dir === 'rtl' ? 'partner-rtl' : 'font-display'}>{l.name}</span>
                <ChevronRight className="h-5 w-5 text-ink-muted rtl:-scale-x-100" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}

function StaffLogin({ onSignedIn }) {
  const { t } = usePartnerT();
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
        setError(t('login.noAccess'));
        return;
      }
      onSignedIn();
    } catch (err) {
      setError(err.response?.data?.error === 'Invalid credentials' ? t('login.wrong') : (err.response?.data?.error || t('login.failed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="eyebrow">Kamistor</p>
          <LanguagePicker />
        </div>
        <h1 className="mt-2 font-display text-5xl">Atelier</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('login.tagline')}</p>

        <label htmlFor="login" className="mt-8 block text-sm font-medium">{t('login.user')}</label>
        <input
          id="login"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
          className="mt-2 h-12 w-full border border-ink/20 bg-white px-4 text-base focus:border-ink focus:outline-none"
        />
        <label htmlFor="password" className="mt-5 block text-sm font-medium">{t('login.password')}</label>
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
        <Link to="/ResetPassword" className="mt-3 inline-block text-sm text-ink-soft underline underline-offset-4">{t('login.forgot')}</Link>
        <button type="submit" disabled={busy} className="btn-ink mt-8 w-full disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : t('login.submit')}
        </button>
        <p className="mt-3 text-center text-xs text-ink-muted">{t('login.stay')}</p>
        <p className="mt-8 text-center text-sm text-ink-soft">
          {t('login.apply')} <Link to={createPageUrl("Join?type=tailor")} className="font-semibold text-rose-700 underline underline-offset-4">{t('login.applyLink')}</Link>
        </p>
      </form>
    </main>
  );
}

function Workroom({ user, onSignOut }) {
  const { t, lang, setLang } = usePartnerT();
  const location = useLocation();
  const navigate = useNavigate();
  const app = usePortalApp("/atelier.webmanifest");
  const params = new URLSearchParams(location.search);
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'orders';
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
      toast.error(t('orders.loadFail'));
    } finally {
      setLoading(false);
    }
  }, [onSignOut, t]);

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
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-3 sm:h-16 sm:px-4">
          <div className="min-w-0">
            <span className="block font-display text-2xl leading-none">Atelier</span>
            <span className="block truncate text-xs text-ink-muted sm:hidden">{user.full_name}</span>
          </div>
          <div className="flex items-center">
            <span className="hidden text-sm text-ink-muted sm:me-3 sm:inline">{user.full_name}</span>
            <LanguagePicker className="me-1 hidden sm:inline-flex" />
            <button
              type="button"
              onClick={() => { const order = ['fa', 'ps', 'en', 'ur']; setLang(order[(order.indexOf(lang) + 1) % order.length]); }}
              className="flex h-11 items-center gap-1 px-2 text-sm font-semibold text-ink-soft sm:hidden"
              aria-label={t('head.language')}
            >
              <Languages className="h-5 w-5" aria-hidden="true" />
              <span className="partner-rtl">{LANGS.find(l => l.code === lang)?.name}</span>
            </button>
            <button type="button" onClick={load} className="p-3 text-ink-soft hover:text-ink" aria-label={t('head.refresh')}>
              <RefreshCw className="h-5 w-5" />
            </button>
            <NotificationBell onNavigate={goTo} />
            <button type="button" onClick={() => window.confirm(t('head.signOutConfirm')) && onSignOut()} className="flex items-center gap-2 p-3 text-sm text-ink-soft hover:text-ink" aria-label={t('head.signOut')}>
              <LogOut className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" /> <span className="hidden sm:inline">{t('head.signOut')}</span>
            </button>
          </div>
        </div>
        {!open && (
          <nav className="mx-auto hidden max-w-5xl gap-6 px-4 sm:flex" aria-label="Atelier sections">
            {TABS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={tab === key ? 'page' : undefined}
                className={`border-b-2 pb-3 text-sm font-semibold ${tab === key ? 'border-ink text-ink' : 'border-transparent text-ink-muted'}`}
              >
                {t(`tab.${key}`)}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-3 pb-32 sm:px-4 sm:pb-28">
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
            <div
              role="tablist"
              aria-label="Order queues"
              className="-mx-3 mt-4 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-5 sm:gap-0 sm:overflow-visible sm:border sm:border-ink/15 sm:px-0 sm:pb-0"
            >
              {QUEUES.map(q => (
                <button
                  key={q.key}
                  role="tab"
                  type="button"
                  aria-selected={queue === q.key}
                  onClick={() => setQueue(q.key)}
                  className={`flex shrink-0 snap-start items-center gap-2 rounded-full border px-4 py-2.5 transition-colors sm:block sm:rounded-none sm:border-0 sm:px-1 sm:py-4 sm:text-center ${queue === q.key ? 'border-ink bg-ink text-cream' : 'border-ink/15 bg-white text-ink hover:bg-cream-deep'}`}
                >
                  <span className="font-sans text-lg font-semibold leading-none [font-variant-numeric:lining-nums_tabular-nums] sm:block sm:text-3xl">{counts[q.key]}</span>
                  <span className="whitespace-nowrap text-sm font-semibold sm:mt-1 sm:block sm:text-[11px] sm:uppercase sm:tracking-[0.12em] sm:rtl:tracking-normal">{t(`q.${q.key}`)}</span>
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label={t('loading')} /></div>
            ) : visible.length === 0 ? (
              <p className="py-20 text-center text-ink-muted">
                {queue === 'new' ? t('empty.new') : queue === 'todo' ? t('empty.todo') : t('empty.other')}
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:mt-6 sm:gap-0 sm:divide-y sm:divide-ink/10 sm:border-y sm:border-ink/10">
                {visible.map(order => <OrderRow key={order.id} order={order} onOpen={() => setOpenId(order.id)} />)}
              </ul>
            )}
          </>
        )}
      </main>

      {!open && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-ink/10 bg-cream/95 backdrop-blur sm:hidden print:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          aria-label="Atelier sections"
        >
          {TABS.map((key) => {
            const Icon = TAB_ICONS[key];
            const active = tab === key;
            const badge = key === 'orders' ? (counts.new || 0) + (counts.todo || 0) : 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${active ? 'text-ink' : 'text-ink-muted'}`}
              >
                <span className={`absolute inset-x-6 top-0 h-0.5 ${active ? 'bg-ink' : 'bg-transparent'}`} aria-hidden="true" />
                <span className="relative">
                  <Icon className="h-6 w-6" strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
                  {badge > 0 && (
                    <span className="absolute -end-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-rose-700 px-1 text-center text-[10px] leading-[1.1rem] text-white tabular-nums">{badge}</span>
                  )}
                </span>
                <span className="max-w-full truncate px-1">{t(`tab.${key}`)}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}

function TailorPay() {
  const { t: tr, date } = usePartnerT();
  const [data, setData] = useState(null);
  useEffect(() => { customOrders.earnings().then(setData).catch(() => toast.error(tr('pay.loadFail'))); }, [tr]);
  if (!data) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const t = data.totals;
  const stats = [
    [tr('pay.madeMonth'), t.made_this_month],
    [tr('pay.earnedMonth'), money(t.this_month)],
    [tr('pay.garmentsMade'), t.garments_made],
    [tr('pay.waiting'), money(t.balance)]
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
      <p className="mt-3 text-sm text-ink-soft">{tr('pay.note')}</p>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{tr('pay.byMonth')}</h2>
      <MonthlyStatement months={data.months} countLabel="garments" />

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{tr('pay.garments')}</h2>
      <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
        {data.lines.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-muted">{tr('pay.noGarments')}</li>}
        {data.lines.map(l => (
          <li key={l.order_id} className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{l.garment_name}</span>
              <span className="text-xs text-ink-muted">
                {l.order_number} · {l.completed_date ? tr('pay.approvedOn', { date: date(l.completed_date, { year: 'numeric', month: 'short', day: 'numeric' }) }) : stageName(tr, l.status)}
              </span>
            </span>
            <span className={`tabular-nums ${l.counts ? 'font-semibold' : 'text-ink-muted'}`}>{money(l.fee)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DueLabel({ date: due, status }) {
  const { t, date } = usePartnerT();
  // Sent, delivered or cancelled orders have no deadline any more
  if (['shipped', 'delivered', 'cancelled'].includes(status)) return null;
  const days = daysUntil(due);
  if (days === null) return <span className="text-ink-muted">{t('due.none')}</span>;
  const label = date(due);
  if (days < 0) return <span className="font-semibold text-rose-600">{t('due.overdue', { date: label })}</span>;
  if (days <= 2) return <span className="font-semibold text-gold">{days === 0 ? t('due.today') : days === 1 ? t('due.tomorrow') : t('due.inDays', { n: days })}</span>;
  return <span className="text-ink-soft">{t('due.on', { date: label })}</span>;
}

// "Chides clothes" stays as the tailor named it; Kamistor's own garments use the style name in the tailor's language
const garmentTitle = (order, word) => order.garment_name || word(order.clothing_style);
const orderDetails = (order, word) => [
  order.garment_name && order.clothing_style && order.clothing_style !== 'other' ? word(order.clothing_style) : null,
  word(order.fabric_type),
  word(order.color),
].filter(Boolean).join(' · ');

function OrderRow({ order, onOpen }) {
  const { t, word } = usePartnerT();
  return (
    <li>
      <button type="button" onClick={onOpen} aria-label={`${t('row.open')} ${order.order_number}`} className="flex w-full items-center gap-3 border border-ink/10 bg-white p-4 text-start shadow-[0_1px_0_rgba(0,0,0,0.04)] active:bg-cream-deep sm:gap-4 sm:border-0 sm:bg-transparent sm:px-0 sm:py-5 sm:shadow-none sm:hover:bg-white/60">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-2xl leading-tight">{garmentTitle(order, word)}</span>
            <span className="text-xs tabular-nums text-ink-muted" dir="ltr">{order.order_number}</span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {orderDetails(order, word)} · {t('row.for', { name: order.ship_to?.name || order.customer_first_name })}
          </p>
          <p className="mt-1 text-sm">
            {order.awaiting_confirmation
              ? <span className="font-semibold text-amber-700">{t('row.waitConfirm')}</span>
              : order.status === 'ready_to_ship'
              ? <span className="font-semibold text-emerald-700">{t('row.approvedShip', { city: order.ship_to?.city || '' })}</span>
              : <DueLabel date={order.due_date} status={order.status} />}
            {order.tailor_fee > 0 && <span className="text-ink-muted"> · {money(order.tailor_fee)}</span>}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-end gap-2">
          <span className="border border-ink/20 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.12em] rtl:tracking-normal">
            {stageName(t, order.status)}
          </span>
          <ChevronRight className="h-5 w-5 text-ink-muted sm:hidden rtl:-scale-x-100" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

function ShipTo({ to }) {
  const { t } = usePartnerT();
  if (!to) return null;
  const lines = [to.street, to.apartment || to.address2, [to.city, to.state, to.zip || to.zipCode || to.postal_code].filter(Boolean).join(', '), to.country].filter(Boolean);
  return (
    <section className="mt-8" aria-labelledby="ship-heading">
      <h2 id="ship-heading" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.deliverTo')}</h2>
      <div className="mt-3 border border-ink/15 bg-white px-4 py-4">
        <p className="text-lg font-semibold">{to.name}</p>
        <p className="mt-1 flex items-start gap-2 text-ink-soft">
          <MapPin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{lines.map(l => <span key={l} className="block">{l}</span>)}</span>
        </p>
        {to.phone && (
          <a href={`tel:${to.phone}`} dir="ltr" className="mt-2 flex items-center gap-2 text-rose-700 print:text-ink">
            <Phone className="h-4 w-4" aria-hidden="true" /> {to.phone}
          </a>
        )}
      </div>
    </section>
  );
}

function PhotoPicker({ photos, setPhotos }) {
  const { t } = usePartnerT();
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
      toast.error(error.response?.data?.error || t('photo.fail'));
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
            <img src={url} alt={t('photo.finished')} className="h-full w-full border border-ink/15 object-cover" />
            <button type="button" onClick={() => setPhotos(p => p.filter(x => x !== url))} className="absolute -end-2 -top-2 rounded-full bg-ink p-1 text-cream" aria-label={t('photo.remove')}>
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < 6 && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-24 w-20 flex-col items-center justify-center gap-1 border border-dashed border-ink/30 bg-white text-xs text-ink-soft">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Camera className="h-5 w-5" aria-hidden="true" />}
            {t('photo.add')}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => e.target.files?.length && add(e.target.files)} />
    </div>
  );
}

function OrderSheet({ order, onBack, onUpdated }) {
  const { t, word } = usePartnerT();
  const [notes, setNotes] = useState(order.production_notes || "");
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [finished, setFinished] = useState({});
  const qcReady = photos.length > 0 && QC_FIELDS.every(k => Number(finished[k]) > 0);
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
      toast.success(to === 'quality_check' ? t('toast.qc') : to === 'shipped' ? t('toast.shipped') : t('toast.moved', { stage: stageName(t, to) }));
    } catch (error) {
      toast.error(error.response?.data?.error || t('toast.updateFail'));
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async () => {
    try {
      await CustomOrder.saveNotes(order.id, notes);
      onUpdated({ ...order, production_notes: notes });
      toast.success(t('sheet.notesSaved'));
    } catch (error) {
      toast.error(t('sheet.notesFail'));
    }
  };

  const c = order.customizations || {};
  const details = [
    [t('sheet.collar'), c.collar_style],
    [t('sheet.sleeves'), c.sleeve_style],
    [t('sheet.embroidery'), c.embroidery ? (c.embroidery_details || t('sheet.yes')) : null],
  ].filter(([, v]) => v);

  return (
    <article className="pt-6">
      <div className="flex items-center justify-between print:hidden">
        <button type="button" onClick={onBack} className="flex items-center gap-2 py-2 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {t('sheet.back')}
        </button>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-2 py-2 text-sm text-ink-soft hover:text-ink">
          <Printer className="h-4 w-4" aria-hidden="true" /> {t('sheet.print')}
        </button>
      </div>

      <header className="mt-4 border-b border-ink pb-5">
        <p className="text-xs tabular-nums text-ink-muted" dir="ltr">{order.order_number}</p>
        <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">{garmentTitle(order, word)}</h1>
        <p className="mt-2 text-lg text-ink-soft">{orderDetails(order, word)}</p>
        <p className="mt-1 text-sm"><DueLabel date={order.due_date} status={order.status} />{order.tailor_fee > 0 && <span className="text-ink-soft"> · {t('sheet.yourPay', { amount: money(order.tailor_fee) })}</span>}</p>
      </header>

      {order.awaiting_confirmation && (
        <p className="mt-5 border-s-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{t('sheet.newDesignTitle')}</strong> {t('sheet.newDesignText')}
        </p>
      )}
      {order.status === 'cancelled' && (
        <p className="mt-5 border-s-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900"><strong>{t('sheet.cancelledTitle')}</strong> {t('sheet.cancelledText')}</p>
      )}

      <ol className="mt-5 flex gap-1 print:hidden" aria-label={t('sheet.progress')}>
        {PRODUCTION_STAGES.map((s) => {
          const i = stageIndex(s.key);
          return (
            <li key={s.key} className="flex-1">
              <span className={`block h-1.5 ${i <= current ? 'bg-ink' : 'bg-ink/15'}`} />
              <span className={`mt-2 hidden text-[11px] font-medium uppercase tracking-wide rtl:tracking-normal sm:block ${i === current ? 'text-ink' : 'text-ink-muted'}`}>{stageName(t, s.key)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-sm font-semibold sm:hidden">{stageName(t, order.status)}</p>

      <section className="mt-8" aria-labelledby="measurements-heading">
        <h2 id="measurements-heading" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.measurements', { unit })}</h2>
        <dl className="mt-3 grid grid-cols-2 border-l border-t border-ink/15 sm:grid-cols-4">
          {MEASUREMENT_FIELDS.map(f => (
            <div key={f.key} className="border-b border-r border-ink/15 bg-white px-4 py-4">
              <dt className="text-xs text-ink-muted">{t(`m.${f.key}`)}</dt>
              <dd className="mt-1 font-sans text-3xl font-semibold leading-none [font-variant-numeric:lining-nums_tabular-nums]" dir="ltr">
                {order.measurements?.[f.key] ?? <span className="text-xl text-ink-muted">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {(details.length > 0 || c.special_instructions) && (
        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.design')}</h2>
          {details.length > 0 && (
            <dl className="mt-3 divide-y divide-ink/10 border-y border-ink/10">
              {details.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-end font-medium">{word(v)}</dd>
                </div>
              ))}
            </dl>
          )}
          {c.special_instructions && (
            <p className="mt-4 border-s-2 border-gold bg-white px-4 py-3 text-ink">
              <span className="block text-xs font-semibold uppercase tracking-[0.15em] text-ink-muted rtl:tracking-normal">{t('sheet.customerNote')}</span>
              {c.special_instructions}
            </p>
          )}
        </section>
      )}

      <ShipTo to={order.ship_to} />

      {order.finished_photos?.length > 0 && (
        <section className="mt-8 print:hidden">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.qcPhotos')}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {order.finished_photos.map(url => <img key={url} src={url} alt={t('photo.finished')} className="h-24 w-20 border border-ink/15 object-cover" />)}
          </div>
        </section>
      )}

      {['shipped', 'delivered'].includes(order.status) && order.tracking_number && (
        <p className="mt-8 flex items-center gap-2 border border-ink/10 bg-white px-4 py-3 text-sm">
          <Truck className="h-4 w-4" aria-hidden="true" /> {t('sheet.sentBy', { carrier: order.carrier, tracking: order.tracking_number })}
        </p>
      )}

      <section className="mt-8 print:hidden">
        <label htmlFor="notes" className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.notes')}</label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder={t('sheet.notesPh')}
          className="mt-3 rounded-none border-ink/20 bg-white"
        />
        <button type="button" onClick={saveNotes} disabled={notes === (order.production_notes || "")} className="mt-2 text-sm font-medium text-ink underline underline-offset-4 disabled:text-ink-muted disabled:no-underline">
          {t('sheet.saveNotes')}
        </button>
      </section>

      {order.status === 'finishing' && (
        <section className="mt-8 print:hidden">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.finishedPhotos')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('sheet.finishedPhotosHint')}</p>
          <div className="mt-3"><PhotoPicker photos={photos} setPhotos={setPhotos} /></div>

          <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t('sheet.measureFinished', { unit })}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('sheet.measureHint')}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {QC_FIELDS.map(k => (
              <label key={k} className="block text-sm">
                <span className="block text-ink-soft">{t(`qc.${k}`)}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0"
                  dir="ltr"
                  value={finished[k] || ""}
                  onChange={(e) => setFinished(m => ({ ...m, [k]: e.target.value }))}
                  className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base tabular-nums"
                />
                <span className="mt-0.5 block text-xs text-ink-muted">{t('sheet.ordered', { v: order.measurements?.[k] ?? '—' })}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {order.status === 'ready_to_ship' && (
        <section className="mt-8 border-2 border-emerald-600/40 bg-white p-4 print:hidden">
          <h2 className="font-semibold text-emerald-800">{t('sheet.shipTitle')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('sheet.shipHint')}</p>
          <label htmlFor="carrier" className="mt-4 block text-sm font-medium">{t('sheet.carrier')}</label>
          <select id="carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base">
            {CARRIERS.map(c => <option key={c} value={c}>{c === 'Hand delivered' ? t('sheet.handDelivered') : c}</option>)}
          </select>
          <label htmlFor="tracking" className="mt-3 block text-sm font-medium">{t('sheet.tracking')}</label>
          <input id="tracking" dir="ltr" value={tracking} onChange={(e) => setTracking(e.target.value)} autoCapitalize="characters" className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base" />
        </section>
      )}

      {next || order.status === 'ready_to_ship' ? (
        <div className="fixed inset-x-0 bottom-0 border-t border-ink/10 bg-cream/95 p-4 backdrop-blur print:hidden" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
          <div className="mx-auto max-w-5xl">
            {order.status === 'ready_to_ship' ? (
              <button type="button" onClick={() => advance('shipped', { carrier, tracking_number: tracking.trim() })} disabled={busy || !tracking.trim()} className="btn-ink h-14 w-full text-base disabled:opacity-60">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : t('sheet.shippedBtn')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => advance(next.to, next.to === 'quality_check' ? { photos, finished_measurements: finished } : {})}
                disabled={busy || (next.to === 'quality_check' && !qcReady)}
                className="btn-ink h-14 w-full text-base disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : next.to === 'quality_check' && !qcReady ? t('sheet.needQc') : t(`next.${order.status}`)}
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-10 border border-ink/10 bg-white px-4 py-4 text-sm text-ink-soft print:hidden">
          {order.status === 'quality_check' ? t('sheet.waitingQc') : t('sheet.orderIs', { stage: stageName(t, order.status) })}
        </p>
      )}
    </article>
  );
}
