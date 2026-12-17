import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Store, ExternalLink, ShieldCheck, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { vendors, partners, messages } from "@/api/apiClient";
import { createPageUrl } from "@/utils";
import { shopUrl } from "@/utils/urls";
import PartnerDocuments from "./PartnerDocuments";
import MonthlyStatement, { money } from "../partner/MonthlyStatement";

const STATE_LABEL = { to_ship: "To ship", awaiting_payment: "Awaiting payment", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };

// Marketplace sellers: sales, commission earned, what Kamistor owes them, settings and documents
export default function AdminSellers() {
  const [list, setList] = useState(null);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => vendors.list().then(setList).catch(() => toast.error("Couldn't load sellers")), []);
  useEffect(() => { load(); }, [load]);

  if (!list) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const sum = (k) => list.reduce((s, v) => s + (v.totals[k] || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Sellers</h1>
        <p className="mt-1 text-gray-600">Brands and boutiques selling on Kamistor. Approve new sellers under Applications.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[["Sellers", list.length], ["Seller sales", money(sum("sales"))], ["Your commission", money(sum("commission"))], ["Owed to sellers", money(sum("balance"))]].map(([label, value]) => (
          <Card key={label}><CardContent className="p-5"><p className="text-sm text-gray-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></CardContent></Card>
        ))}
      </div>

      <ListingReports />

      {list.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-gray-500"><Store className="mx-auto mb-3 h-10 w-10 text-gray-300" />No sellers yet.</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-left">
                <tr>
                  <th className="p-3 font-semibold">Shop</th>
                  <th className="p-3 font-semibold">Products</th>
                  <th className="p-3 text-right font-semibold">Sales</th>
                  <th className="p-3 text-right font-semibold">Commission</th>
                  <th className="p-3 text-right font-semibold">This month</th>
                  <th className="p-3 text-right font-semibold">To pay</th>
                  <th className="p-3 font-semibold">Last 12 months</th>
                  <th className="p-3 font-semibold">Verified</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {list.map(v => (
                  <tr key={v.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="p-3">
                      <div className="font-medium text-gray-900">{v.store_name} {!v.is_active && <Badge variant="outline" className="ml-1 text-xs">Off</Badge>}</div>
                      <p className="text-xs text-gray-500">{v.full_name} · {v.commission_rate}% commission</p>
                    </td>
                    <td className="p-3">{v.live_products} live{v.pending_products > 0 && <span className="text-amber-700"> · {v.pending_products} to review</span>}</td>
                    <td className="p-3 text-right tabular-nums">{money(v.totals.sales)}</td>
                    <td className="p-3 text-right tabular-nums">{money(v.totals.commission)}</td>
                    <td className="p-3 text-right tabular-nums">{money(v.totals.this_month)}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{money(v.totals.balance)}</td>
                    <td className="p-3 text-xs">
                      {v.inform?.sales_12m ?? 0} sales · {money(v.inform?.revenue_12m)}
                      {v.inform?.high_volume && <span className="mt-0.5 block font-semibold text-amber-700">High-volume seller{v.inform.certification_due ? ' — yearly check due' : ''}</span>}
                      {v.inform?.disclosure_required && <span className="block text-gray-500">Details shown to buyers</span>}
                    </td>
                    <td className="p-3">
                      {v.verification.verified && v.verification.payout_ready
                        ? <span className="flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-4 w-4" />Yes</span>
                        : <span className="flex items-center gap-1 text-amber-700"><AlertTriangle className="h-4 w-4" />{v.verification.verified ? "No W-9" : "Missing"}</span>}
                    </td>
                    <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => setOpenId(v.id)}>Open</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(openId)} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          {openId && <SellerDetail vendor={list.find(v => v.id === openId)} onChanged={load} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Reports from shoppers about suspicious listings (INFORM Act)
function ListingReports() {
  const [reports, setReports] = useState([]);
  const load = useCallback(() => messages.listingReports().then(setReports).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const open = reports.filter(r => r.status === 'open');
  if (!open.length) return null;

  const resolve = async (r) => {
    const note = prompt('What did you do? (e.g. removed listing, contacted seller, no problem found)');
    if (note === null) return;
    await messages.resolveReport(r.id, note);
    toast.success('Marked as handled');
    load();
  };

  return (
    <Card className="border-amber-300">
      <CardContent className="space-y-3 p-5">
        <h2 className="font-semibold text-gray-900">Reported listings ({open.length})</h2>
        <ul className="divide-y rounded-md border">
          {open.map(r => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.product_name || 'Deleted product'} {r.store_name && <span className="font-normal text-gray-500">· {r.store_name}</span>}</span>
                <span className="block text-gray-600">{r.reason}{r.details ? ` — ${r.details}` : ''}{r.reporter_email ? ` (${r.reporter_email})` : ''}</span>
              </span>
              {r.product_slug && <Link to={`/products/${r.product_slug}`} target="_blank" className="text-pink-700 underline">View</Link>}
              <Button size="sm" variant="outline" onClick={() => resolve(r)}>Mark handled</Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function SellerDetail({ vendor, onChanged }) {
  const [sales, setSales] = useState(null);
  const [docs, setDocs] = useState(null);
  const [rate, setRate] = useState(vendor.commission_rate);

  const loadDocs = useCallback(() => partners.userDocuments(vendor.user_id).then(setDocs).catch(() => {}), [vendor.user_id]);
  useEffect(() => {
    vendors.salesOf(vendor.id).then(setSales).catch(() => toast.error("Couldn't load sales"));
    loadDocs();
  }, [vendor.id, loadDocs]);

  const save = async (data, message) => {
    try {
      await vendors.update(vendor.id, data);
      toast.success(message);
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-3">
          {vendor.store_name}
          <Link to={shopUrl(vendor.slug)} target="_blank" className="text-sm font-normal text-pink-700 underline"><ExternalLink className="mr-1 inline h-3.5 w-3.5" />Shop page</Link>
        </DialogTitle>
      </DialogHeader>
      <p className="text-sm text-gray-600">{vendor.full_name} · {vendor.email} · {vendor.phone || "no phone"} · {vendor.location}</p>

      <div className="grid gap-4 rounded-md border p-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="block text-gray-600">Commission % (new sales)</span>
          <span className="mt-1 flex gap-2">
            <Input type="number" min="0" max="50" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className="w-24" />
            <Button size="sm" variant="outline" disabled={Number(rate) === vendor.commission_rate} onClick={() => save({ commission_rate: Number(rate) }, "Commission updated")}>Save</Button>
          </span>
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span><span className="block font-medium">Trusted seller</span><span className="text-gray-500">Products go live without review</span></span>
          <Switch checked={vendor.auto_approve} onCheckedChange={(v) => save({ auto_approve: v }, v ? "Products now go live straight away" : "Products will be reviewed")} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span><span className="block font-medium">Shop active</span><span className="text-gray-500">Off hides all products and blocks sign-in</span></span>
          <Switch checked={vendor.is_active} onCheckedChange={(v) => save({ is_active: v }, v ? "Shop turned on" : "Shop turned off")} />
        </label>
      </div>

      <div className="rounded-md bg-gray-50 p-3 text-sm">
        <span className="font-medium">Pay to:</span> {vendor.payout_method ? vendor.payout_method.replace(/_/g, " ") : "not set yet"}{vendor.payout_details ? ` — ${vendor.payout_details}` : ""}
      </div>

      <section>
        <h3 className="mb-2 font-semibold">Documents</h3>
        {docs ? <PartnerDocuments documents={docs.documents} onChanged={() => { loadDocs(); onChanged(); }} /> : <Loader2 className="h-4 w-4 animate-spin" />}
      </section>

      <section>
        <h3 className="font-semibold">Monthly statements</h3>
        {sales ? <MonthlyStatement months={sales.months} countLabel="orders" showCommission /> : <Loader2 className="mt-3 h-4 w-4 animate-spin" />}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">All sales</h3>
        {sales && (sales.lines.length === 0 ? <p className="text-sm text-gray-500">No sales yet.</p> : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left"><tr><th className="p-2">Order</th><th className="p-2">Items</th><th className="p-2">Status</th><th className="p-2 text-right">Sale</th><th className="p-2 text-right">Commission</th><th className="p-2 text-right">Seller gets</th></tr></thead>
              <tbody>
                {sales.lines.map(l => (
                  <tr key={l.order_id} className="border-t">
                    <td className="p-2"><span className="block font-medium">{l.order_number}</span><span className="text-xs text-gray-500">{new Date(l.created_date).toLocaleDateString()}</span></td>
                    <td className="p-2">{l.items.map(i => `${i.product_name} × ${i.quantity}`).join(", ")}</td>
                    <td className="p-2">{STATE_LABEL[l.state]}{l.tracking_number ? <span className="block text-xs text-gray-500">{l.carrier} {l.tracking_number}</span> : null}</td>
                    <td className="p-2 text-right tabular-nums">{money(l.gross)}</td>
                    <td className="p-2 text-right tabular-nums">{money(l.commission)}</td>
                    <td className="p-2 text-right font-medium tabular-nums">{money(l.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    </>
  );
}
