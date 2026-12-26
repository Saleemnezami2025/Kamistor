import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Truck, Save, Loader2, Info, Plus, Trash2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { shipping } from '@/api/apiClient';
import { countryName } from '@/lib/countries';

// Admin → Settings: shipping price by destination, from the warehouse in India.
// Price = first 0.5 kg + each extra 0.5 kg (how couriers bill small parcels). Checkout and the
// server both use these numbers, so the shopper pays exactly what is shown.
const money = (v) => (v === null || v === '' || v === undefined ? '' : String(v));

export default function ShippingZones() {
  const [zones, setZones] = useState([]);
  const [defaults, setDefaults] = useState([]);
  const [saved, setSaved] = useState(true);
  const [itemKg, setItemKg] = useState(0.6);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    shipping.adminZones()
      .then(d => { setZones(d.zones); setDefaults(d.defaults || []); setSaved(d.saved); setItemKg(d.default_item_kg); })
      .catch(() => toast.error("Couldn't load shipping zones"))
      .finally(() => setLoading(false));
  }, []);

  const edit = (i, patch) => setZones(list => list.map((z, j) => (j === i ? { ...z, ...patch } : z)));

  const save = async () => {
    setBusy(true);
    try {
      const out = await shipping.saveZones(zones.map(z => ({
        ...z,
        countries: typeof z.countries === 'string' ? z.countries.split(/[\s,]+/) : z.countries,
        free_over: z.free_over === '' ? null : z.free_over
      })));
      setZones(out.zones);
      setSaved(true);
      toast.success('Shipping prices saved — checkout uses them straight away');
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  const example = (z, kg) => {
    const halves = Math.max(1, Math.ceil(kg * 2));
    return (Number(z.first_half_kg) || 0) + (halves - 1) * (Number(z.extra_half_kg) || 0);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Truck className="h-5 w-5" />Shipping prices by country</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? <Loader2 className="h-5 w-5 animate-spin text-pink-600" /> : (
          <>
            {!saved && (
              <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  These are <strong>starting estimates</strong> for economy courier from India (late 2026). Replace them with the rates
                  on your courier's rate card (Shiprocket X, ShipGlobal, Aramex, DHL…) and press Save.
                </span>
              </p>
            )}
            <p className="text-sm text-gray-600">
              A parcel's weight is its items (the product's weight, or {itemKg} kg if a product has none) plus 0.15 kg packaging,
              rounded up to the next 0.5 kg. Countries use two-letter codes (GB = United Kingdom, AE = UAE); <code>*</code> means every other country.
            </p>

            <div className="space-y-3">
              {zones.map((z, i) => {
                const codes = typeof z.countries === 'string' ? z.countries : z.countries.join(', ');
                return (
                  <div key={z.id || i} className={`rounded-lg border p-3 ${z.active === false ? 'opacity-60' : ''}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input aria-label="Zone name" value={z.name} onChange={(e) => edit(i, { name: e.target.value })} className="h-9 max-w-xs font-semibold" />
                      <label className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" checked={z.active !== false} onChange={(e) => edit(i, { active: e.target.checked })} /> We ship here
                      </label>
                      <button type="button" onClick={() => setZones(list => list.filter((_, j) => j !== i))} className="ml-auto p-2 text-gray-400 hover:text-rose-600" aria-label={`Remove ${z.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <label className="mt-2 block text-xs text-gray-500">
                      Countries
                      <Input value={codes} onChange={(e) => edit(i, { countries: e.target.value })} className="mt-1 h-9 font-mono text-xs" />
                    </label>
                    {Array.isArray(z.countries) && !z.countries.includes('*') && z.countries.length > 0 && (
                      <p className="mt-1 text-xs text-gray-400">{z.countries.slice(0, 8).map(countryName).join(', ')}{z.countries.length > 8 ? ` +${z.countries.length - 8} more` : ''}</p>
                    )}
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {[
                        ['first_half_kg', 'First 0.5 kg ($)'],
                        ['extra_half_kg', 'Each extra 0.5 kg ($)'],
                        ['free_over', 'Free over ($, empty = never)'],
                        ['min_days', 'Days from'],
                        ['max_days', 'Days to']
                      ].map(([key, label]) => (
                        <label key={key} className="block text-xs text-gray-500">
                          {label}
                          <Input type="number" min="0" step={key.endsWith('days') ? '1' : '0.5'} value={money(z[key])} onChange={(e) => edit(i, { [key]: e.target.value })} className="mt-1 h-9" />
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      One outfit (about 1 kg parcel): <strong>${example(z, 0.75).toFixed(2)}</strong> · two outfits (1.5 kg): <strong>${example(z, 1.35).toFixed(2)}</strong>
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setZones(list => [...list, { id: `zone-${Date.now()}`, name: 'New zone', countries: [], first_half_kg: 15, extra_half_kg: 6, free_over: null, min_days: 7, max_days: 14, active: true }])}>
                <Plus className="mr-2 h-4 w-4" />Add zone
              </Button>
              {defaults.length > 0 && (
                <Button type="button" variant="outline" onClick={() => window.confirm('Put back the starting prices? Your changes are lost when you save.') && setZones(defaults)}>
                  <RotateCcw className="mr-2 h-4 w-4" />Starting prices
                </Button>
              )}
              <Button type="button" onClick={save} disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save shipping prices
              </Button>
            </div>
            <p className="flex items-start gap-2 rounded-md bg-gray-50 p-3 text-xs text-gray-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              The United States zone's "free over" amount is also the free-shipping amount shown in the cart. The website and AI files promise
              free US shipping over $150 — if you change it, ask for that wording to be updated too.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
