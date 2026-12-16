import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth, vendors, products as productsApi, importer, upload } from "@/api/apiClient";
import { User, Product } from "@/api/entities";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, LogOut, RefreshCw, Plus, Link2, Pencil, Trash2, MapPin, Phone, Truck, AlertTriangle, ExternalLink, Package } from "lucide-react";
import { toast } from "sonner";
import Seo from "../components/Seo";
import ProductForm from "../components/admin/ProductForm";
import { createPageUrl } from "@/utils";
import { productUrl, shopUrl } from "@/utils/urls";
import { usePortalApp } from "@/lib/pwa";
import PortalAppCard from "../components/partner/PortalAppCard";
import NotificationBell from "../components/partner/NotificationBell";
import DocumentsPanel from "../components/partner/DocumentsPanel";
import MonthlyStatement, { money } from "../components/partner/MonthlyStatement";

const TABS = [['home', 'Home'], ['orders', 'Orders'], ['products', 'Products'], ['payments', 'Payments'], ['documents', 'Documents'], ['shop', 'My shop']];
const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL'];
const PAYOUT_METHODS = [['bank_transfer', 'Bank transfer (ACH)'], ['zelle', 'Zelle'], ['paypal', 'PayPal'], ['check', 'Check by mail']];
const STATE = {
  to_ship: { label: 'To ship', cls: 'bg-rose-600 text-white' },
  awaiting_payment: { label: 'Awaiting payment', cls: 'border border-ink/20 text-ink-soft' },
  shipped: { label: 'Shipped', cls: 'bg-emerald-100 text-emerald-900' },
  delivered: { label: 'Delivered', cls: 'bg-emerald-100 text-emerald-900' },
  cancelled: { label: 'Cancelled', cls: 'bg-ink/10 text-ink-muted' }
};
const input = "mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base focus:border-ink focus:outline-none";

// Seller Centre: marketplace sellers list products, ship their orders and follow sales and monthly payouts.
export default function Seller() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const checkUser = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      setChecking(false);
      return;
    }
    try {
      const me = await User.me();
      setUser(me.role === 'vendor' ? me : null);
    } catch {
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
      <Seo title="Seller Centre | Kamistor" description="Kamistor marketplace sellers." path="/Seller" noindex />
      {checking ? (
        <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
      ) : user ? (
        <SellerCentre user={user} onSignOut={signOut} />
      ) : (
        <SellerLogin onSignedIn={checkUser} />
      )}
    </div>
  );
}

function SellerLogin({ onSignedIn }) {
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
      if (result.user?.role !== 'vendor') {
        localStorage.removeItem('token');
        setError("This account isn't a seller account. Apply to sell on Kamistor below.");
        return;
      }
      onSignedIn();
    } catch (err) {
      setError(err.response?.data?.error === 'Invalid credentials' ? "Wrong email or password." : (err.response?.data?.error || "Couldn't sign in. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="eyebrow">Kamistor</p>
        <h1 className="mt-2 font-display text-5xl">Seller Centre</h1>
        <p className="mt-2 text-sm text-ink-muted">Sign in with the email and password from your application.</p>
        <label htmlFor="login" className="mt-8 block text-sm font-medium">Email or username</label>
        <input id="login" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" required className={input} />
        <label htmlFor="password" className="mt-5 block text-sm font-medium">Password</label>
        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className={input} />
        {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
        <Link to="/ResetPassword" className="mt-3 inline-block text-sm text-ink-soft underline underline-offset-4">Forgot password?</Link>
        <button type="submit" disabled={busy} className="btn-ink mt-8 w-full disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Sign in"}
        </button>
        <p className="mt-8 text-center text-sm text-ink-soft">
          New here? <Link to={createPageUrl("Join?type=seller")} className="font-semibold text-rose-700 underline underline-offset-4">Apply to sell on Kamistor</Link>
        </p>
      </form>
    </main>
  );
}

function SellerCentre({ user, onSignOut }) {
  const location = useLocation();
  const navigate = useNavigate();
  const app = usePortalApp("/seller.webmanifest");
  const params = new URLSearchParams(location.search);
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'home';
  const setTab = (key) => navigate(key === 'home' ? '/Seller' : `/Seller?tab=${key}`, { replace: true });
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState(null);

  const load = useCallback(async () => {
    try {
      const [s, o] = await Promise.all([vendors.me(), vendors.orders()]);
      setShop(s);
      setOrders(o);
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) onSignOut();
      else toast.error("Couldn't load your shop.");
    }
  }, [onSignOut]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const goTo = (url) => {
    if (!url) return;
    if (url.startsWith('/Seller')) { navigate(url); load(); } else window.location.href = url;
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="min-w-0">
            <span className="block font-display text-2xl leading-none">Seller Centre</span>
            <span className="block truncate text-xs text-ink-muted">{shop?.store_name || user.full_name}</span>
          </div>
          <div className="flex items-center">
            <button type="button" onClick={load} className="p-3 text-ink-soft hover:text-ink" aria-label="Refresh"><RefreshCw className="h-5 w-5" /></button>
            <NotificationBell onNavigate={goTo} />
            <button type="button" onClick={onSignOut} className="p-3 text-ink-soft hover:text-ink" aria-label="Sign out"><LogOut className="h-5 w-5" /></button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-6 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Seller sections">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={tab === key ? 'page' : undefined}
              className={`shrink-0 border-b-2 pb-3 text-sm font-semibold ${tab === key ? 'border-ink text-ink' : 'border-transparent text-ink-muted'}`}
            >
              {label}
              {key === 'orders' && shop?.totals.to_ship > 0 && <span className="ml-1.5 rounded-full bg-rose-600 px-1.5 text-[11px] text-white">{shop.totals.to_ship}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24">
        {!shop || !orders ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
        ) : tab === 'orders' ? (
          <OrdersTab orders={orders} onShipped={load} />
        ) : tab === 'products' ? (
          <ProductsTab onChange={load} />
        ) : tab === 'payments' ? (
          <PaymentsTab shop={shop} onSaved={load} />
        ) : tab === 'documents' ? (
          <DocumentsPanel partnerType="seller" />
        ) : tab === 'shop' ? (
          <ShopTab shop={shop} onSaved={load} />
        ) : (
          <HomeTab shop={shop} orders={orders} app={app} setTab={setTab} onRefresh={load} />
        )}
      </main>
    </>
  );
}

function HomeTab({ shop, orders, app, setTab, onRefresh }) {
  const t = shop.totals;
  const v = shop.verification;
  const toShip = orders.filter(o => o.state === 'to_ship');
  const stats = [
    ['Earned this month', money(t.this_month)],
    ['Waiting to be paid', money(t.balance)],
    ['Orders to ship', t.to_ship],
    ['Products live', `${shop.products.live}${shop.products.pending ? ` · ${shop.products.pending} in review` : ''}`]
  ];
  const certify = async () => {
    try {
      toast.success((await vendors.certify()).message);
      onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't confirm");
      setTab('shop');
    }
  };

  return (
    <div className="pt-6">
      {shop.inform?.certification_due && (
        <div className="mb-6 border border-rose-300 bg-white p-4">
          <p className="font-semibold">Yearly check: are your details still correct?</p>
          <p className="mt-1 text-sm text-ink-soft">
            US law asks busy sellers to confirm their bank, tax and contact details once a year.
            Check them under My shop and Payments, then confirm.
          </p>
          <button type="button" onClick={certify} className="btn-ink mt-3">My details are correct</button>
        </div>
      )}
      {(!v.verified || !v.payout_ready) && (
        <button type="button" onClick={() => setTab('documents')} className="mb-6 flex w-full items-start gap-3 border border-gold/50 bg-white p-4 text-left">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
          <span>
            <span className="block font-semibold">{!v.verified ? 'Finish verifying your shop' : 'Add your W-9 so we can pay you'}</span>
            <span className="text-sm text-ink-soft">
              {[...v.required, ...v.payout].filter(r => !r.approved).map(r => `${r.label}${r.uploaded ? ' (being checked)' : ''}`).join(' · ')}
            </span>
          </span>
        </button>
      )}
      <dl className="grid grid-cols-2 border-l border-t border-ink/15">
        {stats.map(([label, value]) => (
          <div key={label} className="border-b border-r border-ink/15 bg-white px-4 py-4">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-1 font-display text-3xl tabular-nums leading-none">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-soft">
        Kamistor keeps {shop.commission_rate}% of each sale. You're paid the rest, plus the shipping the customer paid, at the end of each month.
      </p>

      <PortalAppCard app={app} appName="Seller Centre" />

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Ship these next</h2>
        <button type="button" onClick={() => setTab('orders')} className="text-sm font-medium underline underline-offset-4">All orders</button>
      </div>
      {toShip.length === 0 ? (
        <p className="mt-3 border border-ink/10 bg-white px-4 py-6 text-center text-sm text-ink-muted">Nothing to ship right now.</p>
      ) : (
        <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
          {toShip.map(o => (
            <li key={o.order_id}>
              <button type="button" onClick={() => setTab('orders')} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left">
                <span>
                  <span className="block font-medium">{o.order_number}</span>
                  <span className="text-sm text-ink-soft">{o.items.map(i => `${i.product_name} × ${i.quantity}`).join(', ')}</span>
                </span>
                <span className="text-sm text-ink-muted">{o.ship_to.city}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OrdersTab({ orders, onShipped }) {
  const [filter, setFilter] = useState('to_ship');
  const groups = [['to_ship', 'To ship'], ['awaiting_payment', 'Awaiting payment'], ['shipped', 'Shipped'], ['all', 'All']];
  const list = orders.filter(o => filter === 'all' || o.state === filter || (filter === 'shipped' && o.state === 'delivered'));
  return (
    <div className="pt-6">
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {groups.map(([key, label]) => (
          <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${filter === key ? 'bg-ink text-cream' : 'border border-ink/15 bg-white'}`}>
            {label} <span className="tabular-nums opacity-70">{orders.filter(o => key === 'all' || o.state === key || (key === 'shipped' && o.state === 'delivered')).length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-16 text-center text-ink-muted">No orders here.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map(o => <OrderCard key={o.order_id} order={o} onShipped={onShipped} />)}
        </ul>
      )}
    </div>
  );
}

function OrderCard({ order, onShipped }) {
  const [carrier, setCarrier] = useState('USPS');
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState(false);
  const s = STATE[order.state];
  const to = order.ship_to || {};

  const ship = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await vendors.ship(order.order_id, carrier, tracking.trim());
      toast.success('Marked as shipped — the customer has been emailed');
      onShipped();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border border-ink/15 bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-ink/10 px-4 py-3">
        <span>
          <span className="block font-semibold">{order.order_number}</span>
          <span className="text-xs text-ink-muted">{new Date(order.created_date).toLocaleDateString()}</span>
        </span>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.cls}`}>{s.label}</span>
      </div>
      <ul className="divide-y divide-ink/10 px-4">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex items-center gap-3 py-3">
            {i.product_image ? <img src={i.product_image} alt="" className="h-14 w-12 object-cover" /> : <Package className="h-6 w-6 text-ink-muted" aria-hidden="true" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{i.product_name}</span>
              <span className="text-sm text-ink-soft">{[i.size, i.color].filter(Boolean).join(' · ')} × {i.quantity}</span>
            </span>
            <span className="tabular-nums">{money(i.price * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-ink/10 px-4 py-2 text-right text-sm text-ink-soft">
        You receive <strong className="text-ink">{money(order.net)}</strong> <span className="text-xs">({money(order.gross)} − {money(order.commission)} commission{order.shipping > 0 ? ` + ${money(order.shipping)} shipping` : ''})</span>
      </p>

      {to.street ? (
        <div className="border-t border-ink/10 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ink-muted">Ship to</p>
          <p className="mt-1 font-semibold">{to.name}</p>
          <p className="flex items-start gap-2 text-sm text-ink-soft">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{[to.street, to.apartment, [to.city, to.state, to.zip || to.zipCode].filter(Boolean).join(', '), to.country].filter(Boolean).join(' · ')}</span>
          </p>
          {to.phone && <a href={`tel:${to.phone}`} className="mt-1 flex items-center gap-2 text-sm text-rose-700"><Phone className="h-4 w-4" aria-hidden="true" /> {to.phone}</a>}
        </div>
      ) : order.state === 'awaiting_payment' ? (
        <p className="border-t border-ink/10 px-4 py-3 text-sm text-ink-soft">Don't ship yet — the address appears once the customer has paid.</p>
      ) : null}

      {order.state === 'to_ship' && (
        <form onSubmit={ship} className="grid gap-3 border-t border-ink/10 px-4 py-4 sm:grid-cols-[140px_1fr_auto] sm:items-end">
          <label className="block text-sm">Carrier
            <select value={carrier} onChange={(e) => setCarrier(e.target.value)} className={input}>{CARRIERS.map(c => <option key={c}>{c}</option>)}</select>
          </label>
          <label className="block text-sm">Tracking number
            <input value={tracking} onChange={(e) => setTracking(e.target.value)} required autoCapitalize="characters" className={input} />
          </label>
          <button type="submit" disabled={busy || !tracking.trim()} className="btn-ink h-12 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Mark shipped'}
          </button>
        </form>
      )}
      {['shipped', 'delivered'].includes(order.state) && (
        <p className="flex items-center gap-2 border-t border-ink/10 px-4 py-3 text-sm text-ink-soft">
          <Truck className="h-4 w-4" aria-hidden="true" /> {order.carrier} · {order.tracking_number} · {new Date(order.shipped_date).toLocaleDateString()}
        </p>
      )}
    </li>
  );
}

const APPROVAL = {
  approved: { label: 'Live', cls: 'bg-emerald-100 text-emerald-900' },
  pending: { label: 'In review', cls: 'bg-amber-100 text-amber-900' },
  rejected: { label: 'Needs changes', cls: 'bg-rose-100 text-rose-800' }
};

function ProductsTab({ onChange }) {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const [draft, setDraft] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');

  const load = useCallback(() => productsApi.mine().then(setList).catch(() => toast.error("Couldn't load your products.")), []);
  useEffect(() => { load(); }, [load]);

  const doImport = async (e) => {
    e.preventDefault();
    setImporting(true);
    setImportError('');
    try {
      const d = await importer.product(url.trim());
      setDraft(d);
      setImportOpen(false);
      setUrl('');
      setEditing(null);
    } catch (error) {
      setImportError(error.response?.data?.error || 'Import failed. Check the link and try again.');
    } finally {
      setImporting(false);
    }
  };

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try {
      await Product.delete(p.id);
      toast.success('Deleted');
      load();
      onChange();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't delete");
    }
  };

  const close = () => { setEditing(undefined); setDraft(null); };

  return (
    <div className="pt-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setDraft(null); setEditing(null); }} className="btn-ink inline-flex items-center gap-2"><Plus className="h-4 w-4" aria-hidden="true" /> Add product</button>
        <button type="button" onClick={() => setImportOpen(true)} className="btn-ghost inline-flex items-center gap-2"><Link2 className="h-4 w-4" aria-hidden="true" /> Import from my website</button>
      </div>
      <p className="mt-3 text-sm text-ink-soft">New products and changes to names, descriptions or photos are checked by Kamistor before they go live — usually within a day.</p>

      {!list ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
      ) : list.length === 0 ? (
        <p className="mt-6 border border-ink/10 bg-white px-4 py-10 text-center text-ink-muted">No products yet. Add your first one.</p>
      ) : (
        <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10 bg-white">
          {list.map(p => {
            const a = APPROVAL[p.approval_status] || APPROVAL.approved;
            return (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                {p.images?.[0] ? <img src={p.images[0]} alt="" className="h-16 w-14 shrink-0 object-cover" /> : <Package className="h-8 w-8 text-ink-muted" aria-hidden="true" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="text-sm text-ink-soft">{money(p.price)} · {p.stock} in stock</span>
                  {p.approval_status === 'rejected' && p.review_note && <span className="mt-0.5 block text-xs text-rose-700">{p.review_note}</span>}
                </span>
                <span className={`hidden rounded-full px-3 py-1 text-xs font-semibold sm:inline ${a.cls}`}>{a.label}</span>
                {p.approval_status === 'approved' && (
                  <Link to={productUrl(p)} className="p-2 text-ink-soft" aria-label="View in shop"><ExternalLink className="h-4 w-4" /></Link>
                )}
                <button type="button" onClick={() => { setDraft(null); setEditing(p); }} className="p-2 text-ink-soft" aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" /></button>
                <button type="button" onClick={() => remove(p)} className="p-2 text-rose-600" aria-label={`Delete ${p.name}`}><Trash2 className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Import a product from your website</DialogTitle></DialogHeader>
          <form onSubmit={doImport} className="space-y-4">
            <p className="text-sm text-ink-soft">Paste the link to one of your product pages. We copy the name, photos, sizes and price into the form so you can check them before saving.</p>
            <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-shop.com/products/…" className={input} />
            {importError && <p role="alert" className="text-sm text-rose-600">{importError}</p>}
            <p className="text-xs text-ink-muted">Only import products you own or have the right to sell.</p>
            <button type="submit" disabled={importing} className="btn-ink inline-flex items-center gap-2 disabled:opacity-60">
              {importing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Import
            </button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== undefined} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit product' : draft ? 'Check imported product' : 'Add product'}</DialogTitle></DialogHeader>
          {editing !== undefined && (
            <ProductForm
              sellerMode
              product={editing}
              initialData={draft}
              onSave={() => { close(); load(); onChange(); }}
              onCancel={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaymentsTab({ shop, onSaved }) {
  const [data, setData] = useState(null);
  const [method, setMethod] = useState(shop.payout_method || 'bank_transfer');
  const [details, setDetails] = useState(shop.payout_details || '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { vendors.sales().then(setData).catch(() => toast.error("Couldn't load your sales.")); }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await vendors.updateMe({ payout_method: method, payout_details: details });
      toast.success('Payment details saved');
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const t = data.totals;
  return (
    <div className="pt-6">
      <dl className="grid grid-cols-2 border-l border-t border-ink/15 sm:grid-cols-4">
        {[['Total sales', money(t.sales)], ['Commission', money(t.commission)], ['Paid to you', money(t.paid_out)], ['Waiting to be paid', money(t.balance)]].map(([label, value]) => (
          <div key={label} className="border-b border-r border-ink/15 bg-white px-4 py-4">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-1 font-display text-2xl tabular-nums leading-none">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-soft">A sale counts in the month you ship it. Kamistor pays each month's total after the month ends.</p>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Monthly statements</h2>
      <MonthlyStatement months={data.months} countLabel="orders" showCommission />

      <form onSubmit={save} className="mt-8 border border-ink/15 bg-white p-4">
        <h2 className="font-semibold">How should we pay you?</h2>
        <label className="mt-3 block text-sm">Method
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={input}>
            {PAYOUT_METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="mt-3 block text-sm">Details
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} className="mt-1 w-full border border-ink/20 bg-white px-3 py-2 text-base"
            placeholder={method === 'zelle' ? 'Zelle email or phone' : method === 'paypal' ? 'PayPal email' : method === 'check' ? 'Name and mailing address' : 'Account name, bank, routing and account number'} />
        </label>
        <button type="submit" disabled={saving} className="btn-ink mt-4 disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Save'}</button>
      </form>
    </div>
  );
}

function ShopTab({ shop, onSaved }) {
  const [form, setForm] = useState({
    store_name: shop.store_name, description: shop.description || '', location: shop.location || '', logo: shop.logo || '',
    business_address: shop.business_address || '', contact_phone: shop.contact_phone || '', contact_email: shop.contact_email || ''
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const uploadLogo = async (file) => {
    try {
      const { url } = await upload.single(file);
      setForm(f => ({ ...f, logo: url }));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Upload failed');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await vendors.updateMe(form);
      toast.success('Shop saved');
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 pt-6">
      <Link to={shopUrl(shop.slug)} className="inline-flex items-center gap-2 text-sm font-semibold text-rose-700 underline underline-offset-4">
        <ExternalLink className="h-4 w-4" aria-hidden="true" /> See your shop page
      </Link>
      <div className="flex items-center gap-4">
        {form.logo ? <img src={form.logo} alt="" className="h-20 w-20 rounded-full border border-ink/15 object-cover" /> : <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white font-display text-3xl">{form.store_name.slice(0, 1)}</span>}
        <label className="btn-ghost cursor-pointer">
          Change logo
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
        </label>
      </div>
      <label className="block text-sm">Shop name<input value={form.store_name} onChange={set('store_name')} required className={input} /></label>
      <label className="block text-sm">Location<input value={form.location} onChange={set('location')} placeholder="City, state" className={input} /></label>
      <fieldset className="space-y-3 border border-ink/15 bg-white p-4">
        <legend className="px-1 text-sm font-semibold">Business contact details</legend>
        <p className="text-xs text-ink-muted">
          Required by US marketplace law (INFORM Act). Kept private unless your sales pass $20,000 a year — then your
          shop name, address and contact details are shown to buyers. If you work from home, you may use a business address or PO box.
        </p>
        <label className="block text-sm">Business address<input value={form.business_address} onChange={set('business_address')} placeholder="Street, city, state, ZIP" className={input} /></label>
        <label className="block text-sm">Business phone<input type="tel" value={form.contact_phone} onChange={set('contact_phone')} className={input} /></label>
        <label className="block text-sm">Business email<input type="email" value={form.contact_email} onChange={set('contact_email')} className={input} /></label>
      </fieldset>
      <label className="block text-sm">About your shop
        <textarea value={form.description} onChange={set('description')} rows={5} className="mt-1 w-full border border-ink/20 bg-white px-3 py-2 text-base" />
      </label>
      <button type="submit" disabled={saving} className="btn-ink disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Save shop'}</button>
    </form>
  );
}
