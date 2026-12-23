import React, { useState, useEffect, useCallback } from "react";
import { CustomOrder, Staff } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Search, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { STAGES, CANCELLED, MEASUREMENT_FIELDS, stageOf, humanize, daysUntil } from "@/lib/atelier";

const STAGE_STYLES = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-sky-100 text-sky-900",
  assigned: "bg-violet-100 text-violet-900",
  cutting: "bg-violet-100 text-violet-900",
  stitching: "bg-violet-100 text-violet-900",
  finishing: "bg-violet-100 text-violet-900",
  quality_check: "bg-orange-100 text-orange-900",
  ready_to_ship: "bg-emerald-100 text-emerald-900",
  shipped: "bg-teal-100 text-teal-900",
  delivered: "bg-gray-100 text-gray-700",
  cancelled: "bg-red-100 text-red-800"
};

// Pipeline groups shown as filter tabs across the top
const GROUPS = [
  { key: 'action', label: 'Needs action', statuses: ['pending', 'confirmed', 'quality_check', 'ready_to_ship'] },
  { key: 'production', label: 'In production', statuses: ['assigned', 'cutting', 'stitching', 'finishing'] },
  { key: 'shipped', label: 'Shipped', statuses: ['shipped'] },
  { key: 'closed', label: 'Delivered / cancelled', statuses: ['delivered', 'cancelled'] },
  { key: 'all', label: 'All', statuses: null }
];

export default function AdminCustomOrders() {
  const [orders, setOrders] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState('action');
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  const loadOrders = useCallback(async () => {
    try {
      setOrders(await CustomOrder.list('-created_date'));
    } catch (error) {
      console.error("Error loading orders:", error);
      toast.error("Failed to load custom orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    Staff.list().then(list => setTailors(list.filter(s => s.is_active))).catch(() => setTailors([]));
  }, [loadOrders]);

  const replaceOrder = (updated) => setOrders(prev => prev.map(o => (o.id === updated.id ? updated : o)));

  const counts = Object.fromEntries(GROUPS.map(g => [g.key, g.statuses ? orders.filter(o => g.statuses.includes(o.status)).length : orders.length]));
  const term = searchTerm.trim().toLowerCase();
  const activeGroup = GROUPS.find(g => g.key === group);
  const filteredOrders = orders.filter(order => {
    const inGroup = !activeGroup.statuses || activeGroup.statuses.includes(order.status);
    const matches = !term || [order.customer_name, order.customer_email, order.order_number, order.assigned_tailor_name]
      .some(v => v?.toLowerCase().includes(term));
    return inGroup && matches;
  });
  const selected = orders.find(o => o.id === selectedId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Made-to-Measure Orders</h2>
          <p className="text-gray-600">Confirm, assign to a tailor, check quality and ship.</p>
        </div>
        <p className="text-sm text-gray-500">{tailors.filter(t => t.role === 'tailor').length} active tailors</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {GROUPS.map(g => (
          <button
            key={g.key}
            type="button"
            onClick={() => setGroup(g.key)}
            className={`rounded-lg border px-4 py-3 text-left transition-colors ${group === g.key ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white hover:border-gray-400'}`}
          >
            <span className="block text-2xl font-semibold tabular-nums">{counts[g.key]}</span>
            <span className="text-xs font-medium">{g.label}</span>
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Search by customer, email, order number or tailor…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 bg-white"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <p className="py-16 text-center text-gray-500">No orders here.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Garment</TableHead>
                  <TableHead>Tailor</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => {
                  const days = daysUntil(order.due_date);
                  const open = !['shipped', 'delivered', 'cancelled'].includes(order.status);
                  return (
                    <TableRow key={order.id} className="cursor-pointer" onClick={() => setSelectedId(order.id)}>
                      <TableCell>
                        <p className="font-medium">{order.order_number}</p>
                        <p className="text-xs text-gray-500">{new Date(order.created_date).toLocaleDateString()}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{order.customer_name}</p>
                        <p className="text-xs text-gray-500">{order.customer_email}</p>
                      </TableCell>
                      <TableCell>
                        <p>{order.garment_name || humanize(order.clothing_style)}</p>
                        <p className="text-xs text-gray-500 capitalize">{humanize(order.fabric_type)} · {order.color}</p>
                      </TableCell>
                      <TableCell>{order.assigned_tailor_name || <span className="text-gray-400">—</span>}</TableCell>
                      <TableCell>
                        {order.due_date ? (
                          <span className={open && days < 0 ? 'font-semibold text-red-600' : ''}>
                            {new Date(order.due_date).toLocaleDateString()}
                          </span>
                        ) : <span className="text-gray-400">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${STAGE_STYLES[order.status] || ''} hover:${STAGE_STYLES[order.status] || ''} font-medium`}>
                          {stageOf(order.status).label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">${order.price.toFixed(2)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selected && <OrderDetail order={selected} tailors={tailors} onUpdated={replaceOrder} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrderDetail({ order, tailors, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [tailorId, setTailorId] = useState(order.assigned_tailor_id || "");
  const [dueDate, setDueDate] = useState(order.due_date ? String(order.due_date).slice(0, 10) : "");
  const [carrier, setCarrier] = useState(order.carrier || "");
  const [tracking, setTracking] = useState(order.tracking_number || "");
  const [notes, setNotes] = useState(order.production_notes || "");
  const [price, setPrice] = useState(String(order.price));
  const [fee, setFee] = useState(order.tailor_fee ?? "");

  const run = async (fn, success) => {
    setBusy(true);
    try {
      const updated = await fn();
      if (updated?.id) onUpdated(updated);
      toast.success(success);
    } catch (error) {
      toast.error(error.response?.data?.error || "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status, label) => run(() => CustomOrder.setStatus(order.id, status), label);
  const address = order.customer_address || {};
  const c = order.customizations || {};
  const inProduction = ['assigned', 'cutting', 'stitching', 'finishing'].includes(order.status);
  const closed = ['shipped', 'delivered', 'cancelled'].includes(order.status);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-3">
          {order.order_number}
          <Badge className={STAGE_STYLES[order.status]}>{stageOf(order.status).label}</Badge>
        </DialogTitle>
        <DialogDescription>
          {order.garment_name} · placed {new Date(order.created_date).toLocaleString()}
        </DialogDescription>
      </DialogHeader>

      {/* Next action for this stage */}
      <section className="rounded-lg border-2 border-gray-900 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Next step</p>
        {order.status === 'pending' && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-700">Check the measurements below look sensible, agree the price and payment with the customer, then confirm.</p>
            {order.assigned_tailor_id && (
              <p className="rounded bg-violet-50 px-3 py-2 text-sm text-violet-900">
                This is <strong>{order.assigned_tailor_name}</strong>'s own design. Confirming sends it straight to them to start
                {order.tailor_fee != null && <> · their pay {`$${Number(order.tailor_fee).toFixed(2)}`}</>}.
              </p>
            )}
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="price">Final price ($)</Label>
                <Input id="price" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-32" />
              </div>
              <Button disabled={busy} onClick={() => run(async () => {
                if (Number(price) !== order.price) await CustomOrder.update(order.id, { price: Number(price) });
                return order.assigned_tailor_id
                  ? CustomOrder.setStatus(order.id, 'assigned', `Confirmed and sent to ${order.assigned_tailor_name}`)
                  : CustomOrder.setStatus(order.id, 'confirmed', 'Measurements and price confirmed');
              }, order.assigned_tailor_id ? `Confirmed — sent to ${order.assigned_tailor_name}` : "Order confirmed")}>
                {order.assigned_tailor_id ? `Confirm and send to ${order.assigned_tailor_name.split(' ')[0]}` : 'Confirm order'}
              </Button>
            </div>
          </div>
        )}

        {(['confirmed', 'pending'].includes(order.status) || inProduction) && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-gray-700">
              {inProduction ? `With ${order.assigned_tailor_name}. You can reassign if needed.`
                : order.assigned_tailor_id ? `Or give it to a different tailor instead (for example if ${order.assigned_tailor_name} is unavailable).`
                : 'Assign a tailor and set when it should be finished.'}
            </p>
            {tailors.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" /> Add a tailor under “Tailors & Staff” first.</p>
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px] flex-1">
                  <Label>Tailor</Label>
                  <Select value={tailorId} onValueChange={setTailorId}>
                    <SelectTrigger><SelectValue placeholder="Choose a tailor" /></SelectTrigger>
                    <SelectContent>
                      {tailors.map(t => (
                        <SelectItem key={t.id} value={t.id}>{t.full_name} · {t.active_orders} active</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="due">Due date</Label>
                  <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="fee">Tailor pay ($)</Label>
                  <Input id="fee" type="number" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Garment default" className="w-36" />
                </div>
                <Button disabled={busy || !tailorId} onClick={() => run(() => CustomOrder.assign(order.id, tailorId, dueDate, fee === "" ? undefined : Number(fee)), "Tailor assigned — they've been notified")}>
                  {inProduction ? 'Reassign' : 'Assign'}
                </Button>
              </div>
            )}
          </div>
        )}

        {order.status === 'quality_check' && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-700">{order.assigned_tailor_name} sent these photos of the finished garment. Approve to let them ship it to the customer.</p>
            {order.finished_measurements && (() => {
              const unit = order.measurements?.unit || 'cm';
              const tolerance = unit === 'cm' ? 2.5 : 1;
              const rows = [['qad_height', 'Kameez length', true], ['baghal_chest', 'Chest', false], ['asteen_sleeve', 'Sleeve', true]];
              return (
                <table className="w-full max-w-md text-sm">
                  <thead><tr className="text-left text-gray-500"><th className="py-1">Measured on garment ({unit})</th><th>Ordered</th><th>Finished</th><th /></tr></thead>
                  <tbody>
                    {rows.map(([k, label, check]) => {
                      const ordered = Number(order.measurements?.[k]);
                      const done = Number(order.finished_measurements[k]);
                      const off = check && ordered > 0 && Math.abs(done - ordered) > tolerance;
                      return (
                        <tr key={k} className={off ? 'text-red-700' : ''}>
                          <td className="py-1">{label}</td><td className="tabular-nums">{ordered || '—'}</td><td className="tabular-nums font-medium">{done || '—'}</td>
                          <td>{off ? <span className="font-semibold">Check — {(done - ordered).toFixed(1)} {unit}</span> : check ? '✓' : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            })()}
            {order.finished_photos?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {order.finished_photos.map(url => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Finished garment" className="h-32 w-24 rounded border object-cover" /></a>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <Button disabled={busy} onClick={() => setStatus('ready_to_ship', "Approved — the tailor will ship it")}>Approve — tailor ships it</Button>
              <Button variant="outline" disabled={busy} onClick={() => {
                const note = prompt("What needs changing? (sent to the tailor)");
                if (note === null) return;
                run(() => CustomOrder.setStatus(order.id, 'stitching', note), "Sent back to the tailor");
              }}>Send back for changes</Button>
            </div>
          </div>
        )}

        {order.status === 'ready_to_ship' && (
          <p className="mt-2 text-sm text-gray-700">
            Waiting for {order.assigned_tailor_name || 'the tailor'} to post it to the customer. If you ship it yourself instead, add the tracking below.
          </p>
        )}
        {order.status === 'ready_to_ship' && (
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <div><Label htmlFor="carrier">Carrier</Label><Input id="carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="USPS, UPS…" /></div>
            <div><Label htmlFor="tracking">Tracking number</Label><Input id="tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} /></div>
            <Button disabled={busy || !tracking} onClick={() => run(async () => {
              await CustomOrder.update(order.id, { carrier, tracking_number: tracking });
              return CustomOrder.setStatus(order.id, 'shipped');
            }, "Marked as shipped")}>Mark shipped</Button>
          </div>
        )}

        {order.status === 'shipped' && (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <p className="text-sm text-gray-700">{order.carrier} {order.tracking_number}</p>
            <Button disabled={busy} onClick={() => setStatus('delivered', "Marked as delivered")}>Mark delivered</Button>
          </div>
        )}

        {order.status === 'delivered' && <p className="mt-2 text-sm text-gray-700">Delivered {order.delivered_date ? new Date(order.delivered_date).toLocaleDateString() : ''}.</p>}
        {order.status === 'cancelled' && <p className="mt-2 text-sm text-gray-700">This order was cancelled.</p>}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h3 className="text-sm font-semibold text-gray-900">Customer</h3>
          <p className="mt-2 text-sm">{order.customer_name}</p>
          <p className="text-sm text-gray-600">{order.customer_email}</p>
          <p className="text-sm text-gray-600">{order.customer_phone}</p>
          <p className="mt-2 text-sm text-gray-600">
            {address.street}<br />
            {(address.apartment || address.address2) && <>{address.apartment || address.address2}<br /></>}
            {[address.city, address.state, address.zip].filter(Boolean).join(', ')}<br />
            {address.country}
          </p>
        </section>
        <section>
          <h3 className="text-sm font-semibold text-gray-900">Garment</h3>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">Style</dt><dd>{order.garment_name}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Fabric</dt><dd className="capitalize">{humanize(order.fabric_type)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Colour</dt><dd>{order.color}</dd></div>
            {c.collar_style && <div className="flex justify-between"><dt className="text-gray-500">Collar</dt><dd className="capitalize">{humanize(c.collar_style)}</dd></div>}
            {c.sleeve_style && <div className="flex justify-between"><dt className="text-gray-500">Sleeves</dt><dd className="capitalize">{humanize(c.sleeve_style)}</dd></div>}
            {c.embroidery && <div className="flex justify-between"><dt className="text-gray-500">Embroidery</dt><dd>{c.embroidery_details || 'Yes'}</dd></div>}
          </dl>
          {c.special_instructions && <p className="mt-2 rounded bg-amber-50 p-2 text-sm">“{c.special_instructions}”</p>}
        </section>
      </div>

      <section>
        <h3 className="text-sm font-semibold text-gray-900">Measurements ({order.measurements?.unit || 'cm'})</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MEASUREMENT_FIELDS.map(f => (
            <div key={f.key} className="rounded border border-gray-200 px-3 py-2">
              <dt className="text-xs text-gray-500">{f.label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{order.measurements?.[f.key] ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h3 className="text-sm font-semibold text-gray-900">Payment</h3>
          <div className="mt-2 flex items-center gap-3">
            <span className="text-lg font-semibold tabular-nums">${order.price.toFixed(2)}</span>
            <Select value={order.payment_status} onValueChange={(v) => run(() => CustomOrder.update(order.id, { payment_status: v }), "Payment status updated")}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['pending', 'paid', 'failed', 'refunded'].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </section>
        <section>
          <h3 className="text-sm font-semibold text-gray-900">Override stage</h3>
          <Select value={order.status} onValueChange={(v) => setStatus(v, "Stage updated")} disabled={busy}>
            <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[...STAGES, CANCELLED].map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {!closed && <p className="mt-1 text-xs text-gray-500">Use “Cancelled” to cancel the order.</p>}
        </section>
      </div>

      <section>
        <Label htmlFor="admin-notes" className="text-sm font-semibold text-gray-900">Production notes (shared with the tailor)</Label>
        <Textarea id="admin-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-2" />
        <Button variant="outline" size="sm" className="mt-2" disabled={busy || notes === (order.production_notes || '')}
          onClick={() => run(() => CustomOrder.update(order.id, { production_notes: notes }), "Notes saved")}>Save notes</Button>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-gray-900">History</h3>
        <ol className="mt-2 space-y-2 border-l border-gray-200 pl-4">
          {[...(order.history || [])].reverse().map((h, i) => (
            <li key={i} className="text-sm">
              <span className="font-medium">{stageOf(h.status).label}</span>
              <span className="text-gray-500"> · {h.by} · {new Date(h.at).toLocaleString()}</span>
              {h.note && <p className="text-gray-600">{h.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
