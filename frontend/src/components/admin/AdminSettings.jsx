import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Truck, Save, Loader2, Info } from 'lucide-react';
import { toast } from 'sonner';
import { StoreSettings } from '@/api/entities';
import { DEFAULT_PRICING } from '@/lib/pricing';
import { SITE } from '@/config/site';
import AccountSecurity from './AccountSecurity';
import TaxRates from './TaxRates';

// Only settings the shop really uses. Shipping is applied in the cart, at checkout and by the server.
export default function AdminSettings() {
  const [row, setRow] = useState(null);
  const [threshold, setThreshold] = useState(String(DEFAULT_PRICING.free_shipping_threshold));
  const [cost, setCost] = useState(String(DEFAULT_PRICING.shipping_cost));
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    StoreSettings.list()
      .then(list => {
        const s = list[0];
        if (s) {
          setRow(s);
          if (s.free_shipping_threshold !== null && s.free_shipping_threshold !== undefined) setThreshold(String(Number(s.free_shipping_threshold)));
          if (s.shipping_cost !== null && s.shipping_cost !== undefined) setCost(String(Number(s.shipping_cost)));
        }
      })
      .catch(() => toast.error("Couldn't load settings"))
      .finally(() => setLoading(false));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const t = Number(threshold);
    const c = Number(cost);
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(c) || c < 0) {
      toast.error('Enter amounts of $0 or more');
      return;
    }
    setSaving(true);
    try {
      // Keep every other stored value as it is
      await StoreSettings.update(row?.id, {
        store_name: row?.store_name || SITE.name,
        store_email: row?.store_email || '',
        store_phone: row?.store_phone || '',
        store_address: row?.store_address || '',
        currency: row?.currency || 'usd',
        tax_rate: row?.tax_rate ?? 0,
        enable_reviews: row?.enable_reviews ?? true,
        enable_wishlist: row?.enable_wishlist ?? true,
        maintenance_mode: false,
        order_notifications: row?.order_notifications ?? true,
        email_notifications: row?.email_notifications ?? true,
        free_shipping_threshold: Math.round(t * 100) / 100,
        shipping_cost: Math.round(c * 100) / 100
      });
      setRow(prev => ({ ...(prev || {}), free_shipping_threshold: t, shipping_cost: c }));
      toast.success('Shipping saved — the cart and checkout use it straight away');
    } catch (err) {
      toast.error(err.response?.data?.error || "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <AccountSecurity />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Truck className="h-5 w-5" />US shipping</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? <Loader2 className="h-5 w-5 animate-spin text-pink-600" /> : (
            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="free_shipping_threshold">Free shipping on orders from ($)</Label>
                  <Input id="free_shipping_threshold" type="number" min="0" step="0.01" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shipping_cost">Shipping cost below that ($)</Label>
                  <Input id="shipping_cost" type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
                </div>
              </div>
              <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                The website and the AI files also promise free US shipping over ${DEFAULT_PRICING.free_shipping_threshold}. If you change the amount, ask for that wording to be updated too.
              </p>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save shipping
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <TaxRates />

      <Card>
        <CardHeader><CardTitle className="text-base">Shop name, phone, address and opening hours</CardTitle></CardHeader>
        <CardContent className="text-sm text-gray-700">
          <p>These are shown in the website footer, the Contact page and to Google. They are kept in the site's settings file so search engines always see the same details:</p>
          <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
            <dt className="text-gray-500">Name</dt><dd>{SITE.name}</dd>
            <dt className="text-gray-500">Email</dt><dd>{SITE.email}</dd>
            <dt className="text-gray-500">Phone</dt><dd>{SITE.phone || <span className="text-amber-700">not set yet</span>}</dd>
            <dt className="text-gray-500">Address</dt><dd>{[SITE.address?.streetAddress, SITE.address?.locality, SITE.address?.postalCode].filter(Boolean).join(', ')}</dd>
          </dl>
          <p className="mt-3 text-gray-500">To change them, ask your developer to edit <code>frontend/src/config/site.js</code>.</p>
        </CardContent>
      </Card>
    </div>
  );
}
