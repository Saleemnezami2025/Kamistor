import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SITE } from '@/config/site';
import AccountSecurity from './AccountSecurity';
import TaxRates from './TaxRates';
import ShippingZones from './ShippingZones';

// Only settings the shop really uses. Shipping prices by country are applied at checkout and by the server.
export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <AccountSecurity />

      <ShippingZones />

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
