import React, { useCallback, useEffect, useState } from "react";
import { Loader2, ChevronLeft, ChevronRight, Store, Scissors, AlertTriangle, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { payouts } from "@/api/apiClient";
import { money, monthLabel } from "../partner/MonthlyStatement";

const shiftMonth = (period, by) => {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 15);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const METHODS = [["bank_transfer", "Bank transfer"], ["zelle", "Zelle"], ["paypal", "PayPal"], ["check", "Check"], ["cash", "Cash"]];

// End-of-month payouts: what each seller and tailor earned in a month, and marking it paid
export default function AdminPayouts() {
  const [period, setPeriod] = useState(null);
  const [data, setData] = useState(null);
  const [paying, setPaying] = useState(null);

  const load = useCallback(async (p) => {
    try {
      const result = await payouts.month(p);
      setData(result);
      setPeriod(result.period);
    } catch {
      toast.error("Couldn't load payouts");
    }
  }, []);
  // Start on last month: that's the one to pay at the start of a new month
  useEffect(() => {
    payouts.month().then(r => load(shiftMonth(r.current, -1))).catch(() => toast.error("Couldn't load payouts"));
  }, [load]);

  const downloadTaxSummary = async () => {
    try {
      const blob = await payouts.taxSummary(new Date().getFullYear());
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kamistor-payouts-${new Date().getFullYear()}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      toast.error("Couldn't create the summary");
    }
  };

  const undo = async (row) => {
    if (!confirm(`Remove the ${money(row.payout.amount)} payment to ${row.name}?`)) return;
    await payouts.remove(row.payout.id);
    load(period);
  };

  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const isCurrent = period === data.current;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Payouts</h1>
        <p className="mt-1 text-gray-600">Pay sellers (sales − commission + shipping) and tailors (pay per garment) at the end of each month.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={downloadTaxSummary}>
          Download {new Date().getFullYear()} tax summary (for your accountant)
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => load(shiftMonth(period, -1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="min-w-[12rem] text-center text-lg font-semibold">{monthLabel(period)}</span>
        <Button variant="outline" size="icon" onClick={() => load(shiftMonth(period, 1))} disabled={isCurrent} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
        {isCurrent && <span className="text-sm text-amber-700">Month still running — totals can still grow</span>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[["Still to pay", money(data.totals.to_pay)], ["Paid", money(data.totals.paid)], ["Your commission this month", money(data.totals.commission)]].map(([label, value]) => (
          <Card key={label}><CardContent className="p-5"><p className="text-sm text-gray-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {data.rows.length === 0 ? (
            <p className="py-16 text-center text-gray-500">Nobody to pay for this month.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-left">
                <tr>
                  <th className="p-3 font-semibold">Who</th>
                  <th className="p-3 font-semibold">Work</th>
                  <th className="p-3 text-right font-semibold">Amount</th>
                  <th className="p-3 font-semibold">Pay to</th>
                  <th className="p-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map(r => (
                  <tr key={`${r.payee_type}-${r.payee_id}`} className="border-b last:border-0">
                    <td className="p-3">
                      <span className="flex items-center gap-2 font-medium text-gray-900">
                        {r.payee_type === "seller" ? <Store className="h-4 w-4 text-gray-400" /> : <Scissors className="h-4 w-4 text-gray-400" />}{r.name}
                      </span>
                      <span className="text-xs text-gray-500">{r.payee_type === "seller" ? `Seller · ${r.person}` : "Tailor"}</span>
                    </td>
                    <td className="p-3 text-gray-700">
                      {r.count} {r.payee_type === "seller" ? (r.count === 1 ? "order" : "orders") : (r.count === 1 ? "garment" : "garments")}
                      {r.payee_type === "seller" && r.gross > 0 && <span className="block text-xs text-gray-500">{money(r.gross)} sales − {money(r.commission)}</span>}
                    </td>
                    <td className="p-3 text-right text-base font-semibold tabular-nums">{money(r.amount)}</td>
                    <td className="p-3 text-xs text-gray-600">
                      {r.payout_method ? <>{r.payout_method.replace(/_/g, " ")}<span className="block max-w-[14rem] truncate">{r.payout_details}</span></> : r.payee_type === "seller" ? "Not set" : "—"}
                      {!r.verification?.payout_ready && <span className="mt-1 flex items-center gap-1 text-amber-700"><AlertTriangle className="h-3 w-3" />No verified W-9</span>}
                    </td>
                    <td className="p-3">
                      {r.payout ? (
                        <span className="flex items-center gap-2 text-emerald-700">
                          Paid {money(r.payout.amount)}{r.payout.reference ? ` · ${r.payout.reference}` : ""}
                          <button type="button" onClick={() => undo(r)} className="text-gray-400 hover:text-red-600" aria-label="Undo payment"><Undo2 className="h-4 w-4" /></button>
                        </span>
                      ) : r.amount > 0 ? (
                        <Button size="sm" onClick={() => setPaying(r)}>Mark paid</Button>
                      ) : (
                        <span className="text-gray-400">Nothing due</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(paying)} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="max-w-md">
          {paying && <PayForm row={paying} period={period} onDone={() => { setPaying(null); load(period); }} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PayForm({ row, period, onDone }) {
  const [amount, setAmount] = useState(row.amount.toFixed(2));
  const [method, setMethod] = useState(row.payout_method || "zelle");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await payouts.record({ payee_id: row.payee_id, payee_type: row.payee_type, period, amount: Number(amount), method, reference });
      toast.success(`Recorded — ${row.name} has been notified`);
      onDone();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't record the payment");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Pay {row.name}</DialogTitle>
        <DialogDescription>For {monthLabel(period)}. Send the money first (bank, Zelle…), then record it here.</DialogDescription>
      </DialogHeader>
      {row.payout_details && <p className="rounded-md bg-gray-50 p-3 text-sm">{row.payout_details}</p>}
      <label className="block text-sm">Amount ($)<Input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1" required /></label>
      <label className="block text-sm">Method
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="mt-1 h-10 w-full rounded-md border px-3">
          {METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="block text-sm">Reference (optional)<Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transfer or check number" className="mt-1" /></label>
      <Button type="submit" disabled={busy} className="w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Record payment"}</Button>
    </form>
  );
}
