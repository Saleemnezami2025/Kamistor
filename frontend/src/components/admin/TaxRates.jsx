import React, { useEffect, useState, useCallback } from "react";
import { Trash2, Loader2, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { settings } from "@/api/apiClient";

// Sales tax rates by delivery address. A city row beats the state row; states without a row are not taxed.
export default function TaxRates() {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ state: "CA", city: "", rate: "", note: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => settings.taxRates().then(setRows).catch(() => toast.error("Couldn't load tax rates")), []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await settings.saveTaxRate({ ...form, rate: Number(form.rate) });
      toast.success("Tax rate saved");
      setForm({ state: form.state, city: "", rate: "", note: "" });
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (!confirm(`Remove the ${row.city ? `${row.city}, ` : ""}${row.state} rate?`)) return;
    await settings.deleteTaxRate(row.id);
    load();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" /> Sales tax rates</CardTitle>
        <CardDescription>
          Checkout charges the rate for the delivery city, or else the state rate. States not listed are not taxed —
          add a state only once you are registered to collect its tax. California rates: cdtfa.ca.gov (they change every April and October).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!rows ? <Loader2 className="h-5 w-5 animate-spin" /> : (
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500"><tr><th className="py-1">Where</th><th>Rate</th><th>Note</th><th /></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} className="border-t">
                  <td className="py-2 font-medium">{r.city ? `${r.city}, ${r.state}` : `${r.state} (rest of state)`}</td>
                  <td className="tabular-nums">{r.rate}%</td>
                  <td className="max-w-xs text-xs text-gray-500">{r.note}</td>
                  <td className="text-right"><Button size="sm" variant="ghost" onClick={() => remove(r)} aria-label="Remove rate"><Trash2 className="h-4 w-4 text-red-500" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form onSubmit={save} className="flex flex-wrap items-end gap-2 border-t pt-4">
          <label className="text-sm">State<Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="mt-1 w-20" required /></label>
          <label className="text-sm">City (blank = whole state)<Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-48" /></label>
          <label className="text-sm">Rate %<Input type="number" step="0.001" min="0" max="20" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className="mt-1 w-24" required /></label>
          <Button type="submit" disabled={busy}>Save rate</Button>
        </form>
      </CardContent>
    </Card>
  );
}
