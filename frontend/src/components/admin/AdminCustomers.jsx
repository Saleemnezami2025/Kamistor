import React, { useState, useEffect, useMemo } from 'react';
import { User } from '@/api/entities';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Mail, Calendar, ShieldOff, ShieldCheck, DollarSign, AlertTriangle, Phone, ShoppingBag, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { toast } from "sonner";

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'buyers', label: 'Have bought' },
  { key: 'credit', label: 'Has store credit' },
  { key: 'blocked', label: 'Blocked' }
];

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

// Customers are shopper accounts only; tailors, sellers and admins are managed in their own sections
export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(null);

  useEffect(() => { loadCustomers(); }, []);

  const loadCustomers = async () => {
    setLoading(true);
    setError('');
    try {
      const allUsers = await User.list();
      setCustomers(allUsers.filter(u => u.role === 'user').sort((a, b) => new Date(b.created_date) - new Date(a.created_date)));
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const shown = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return customers.filter(c => {
      if (filter === 'buyers' && !(c.paid_orders > 0)) return false;
      if (filter === 'credit' && !(c.store_credit > 0)) return false;
      if (filter === 'blocked' && c.is_active !== false) return false;
      if (!term) return true;
      return [c.full_name, c.email, c.username, c.phone].some(v => v?.toLowerCase().includes(term));
    });
  }, [customers, searchTerm, filter]);

  const stats = useMemo(() => ({
    total: customers.length,
    buyers: customers.filter(c => c.paid_orders > 0).length,
    spent: customers.reduce((s, c) => s + (c.total_spent || 0), 0),
    blocked: customers.filter(c => c.is_active === false).length
  }), [customers]);

  const save = async (customer, data, message) => {
    setBusy(customer.id);
    try {
      await User.update(customer.id, data);
      setCustomers(prev => prev.map(c => (c.id === customer.id ? { ...c, ...data } : c)));
      toast.success(message);
    } catch (err) {
      toast.error(err.response?.data?.error || "Couldn't save the change");
    } finally {
      setBusy(null);
    }
  };

  const toggleBlock = (customer) => {
    const blocking = customer.is_active !== false;
    const who = customer.full_name || customer.email;
    if (!window.confirm(blocking
      ? `Block ${who}? They are signed out at once and can't sign in or place orders with this account until you unblock them.`
      : `Unblock ${who}? They can sign in again.`)) return;
    save(customer, { is_active: !blocking }, blocking ? `${who} is blocked` : `${who} can sign in again`);
  };

  const editCredit = (customer) => {
    const who = customer.full_name || customer.email;
    const value = window.prompt(`Store credit for ${who} (in $). Enter 0 once it has been used or paid out.`, String(customer.store_credit || 0));
    if (value === null) return;
    const credit = Number(value);
    if (!Number.isFinite(credit) || credit < 0) { toast.error('Enter an amount of $0 or more'); return; }
    save(customer, { store_credit: Math.round(credit * 100) / 100 }, `Store credit for ${who} is now ${money(credit)}`);
  };

  if (loading) {
    return <div className="py-12 text-center text-gray-600"><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-pink-600" />Loading customers…</div>;
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Couldn't load customers</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
        <Button onClick={loadCustomers} variant="secondary" className="mt-4">Try again</Button>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <p className="mt-1 text-sm text-gray-600">Shopper accounts. Tailors, sellers and admins are under Tailors &amp; Staff and Sellers.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ['Customer accounts', stats.total],
          ['Have bought', stats.buyers],
          ['Spent (paid orders)', money(stats.spent)],
          ['Blocked', stats.blocked]
        ].map(([label, value]) => (
          <Card key={label}><CardContent className="pt-5"><p className="text-xs text-gray-600">{label}</p><p className="text-2xl font-bold">{value}</p></CardContent></Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search by name, email, username or phone…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Show">
          {FILTERS.map(f => (
            <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === f.key ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-sm text-gray-600">{shown.length} {shown.length === 1 ? 'customer' : 'customers'}</p>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {shown.length === 0 ? (
          <p className="col-span-full py-8 text-center text-gray-500">{searchTerm ? `No customers match "${searchTerm}".` : 'No customers here.'}</p>
        ) : shown.map(customer => {
          const blocked = customer.is_active === false;
          return (
            <Card key={customer.id} className={blocked ? 'border-red-200 bg-red-50/40' : ''}>
              <CardContent className="space-y-3 pt-5 text-sm text-gray-700">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-base font-semibold text-gray-900">{customer.full_name || 'No name given'}</p>
                  <Badge variant={blocked ? 'destructive' : 'secondary'} className="shrink-0">
                    {blocked ? <><ShieldOff className="mr-1 h-3 w-3" />Blocked</> : <><ShieldCheck className="mr-1 h-3 w-3" />Active</>}
                  </Badge>
                </div>
                <p className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-gray-400" /><a href={`mailto:${customer.email}`} className="truncate text-blue-700 hover:underline">{customer.email}</a></p>
                {customer.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-gray-400" /><a href={`tel:${customer.phone}`} className="hover:underline">{customer.phone}</a></p>}
                <p className="flex items-center gap-2"><Calendar className="h-4 w-4 shrink-0 text-gray-400" />Joined {new Date(customer.created_date).toLocaleDateString()}</p>
                <p className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 shrink-0 text-gray-400" />
                  {customer.paid_orders > 0
                    ? <>{customer.paid_orders} paid {customer.paid_orders === 1 ? 'order' : 'orders'} · {money(customer.total_spent)}{customer.last_order_date && <span className="text-gray-500"> · last {new Date(customer.last_order_date).toLocaleDateString()}</span>}</>
                    : <span className="text-gray-500">No paid orders yet</span>}
                </p>
                {customer.store_credit > 0 && (
                  <p className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 p-2 font-semibold text-green-800">
                    <DollarSign className="h-4 w-4" />{money(customer.store_credit)} store credit
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" disabled={busy === customer.id} onClick={() => toggleBlock(customer)} className={blocked ? '' : 'border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800'}>
                    {blocked ? <><ShieldCheck className="mr-1.5 h-4 w-4" />Unblock</> : <><ShieldOff className="mr-1.5 h-4 w-4" />Block</>}
                  </Button>
                  <Button variant="outline" size="sm" disabled={busy === customer.id} onClick={() => editCredit(customer)}>
                    <DollarSign className="mr-1.5 h-4 w-4" />Store credit
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
