import React, { useState, useEffect, useMemo } from "react";
import { Order } from "@/api/entities";
import { visitors as visitorsApi } from "@/api/apiClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { DollarSign, ShoppingCart, Users, TrendingUp, MapPin, Loader2 } from "lucide-react";

const COLORS = ["#C2185B", "#F48FB1", "#AD1457", "#C9A253", "#4A0D26", "#76606D"];
const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const isPaid = (o) => o.payment_status === "paid" && o.status !== "cancelled";
const DAY = 24 * 60 * 60 * 1000;

// Every figure here comes from real orders and real visits — nothing is estimated
export default function AdminAnalytics() {
  const [orders, setOrders] = useState(null);
  const [days, setDays] = useState("30");
  const [visits, setVisits] = useState(null);

  useEffect(() => { Order.list().then(setOrders).catch(() => setOrders([])); }, []);
  useEffect(() => {
    setVisits(null);
    visitorsApi.summary(Number(days)).then(setVisits).catch(() => setVisits(false));
  }, [days]);

  const a = useMemo(() => {
    if (!orders) return null;
    const n = Number(days);
    const now = Date.now();
    const inRange = (o, from, to) => { const t = new Date(o.created_date).getTime(); return t >= from && t < to; };
    const current = orders.filter(o => inRange(o, now - n * DAY, now + DAY));
    const previous = orders.filter(o => inRange(o, now - 2 * n * DAY, now - n * DAY));
    const paid = current.filter(isPaid);
    const paidPrev = previous.filter(isPaid);
    const sum = (list) => list.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const revenue = sum(paid);
    const revenuePrev = sum(paidPrev);

    const products = {};
    paid.forEach(o => (o.items || []).forEach(i => {
      const p = (products[i.product_name] = products[i.product_name] || { name: i.product_name, units: 0, revenue: 0 });
      p.units += Number(i.quantity) || 0;
      p.revenue += (Number(i.price) || 0) * (Number(i.quantity) || 0);
    }));

    const places = {};
    paid.forEach(o => {
      const ad = o.shipping_address || {};
      const key = ad.pickup ? "Pickup — Sacramento" : [ad.state, ad.country && ad.country !== "USA" && ad.country !== "US" ? ad.country : null].filter(Boolean).join(", ") || "Unknown";
      const p = (places[key] = places[key] || { place: key, orders: 0, revenue: 0 });
      p.orders += 1;
      p.revenue += Number(o.total_amount || 0);
    });

    const status = {};
    current.forEach(o => {
      const k = o.status === "cancelled" ? "Cancelled" : o.payment_status !== "paid" ? "Awaiting payment" : o.status.replace(/_/g, " ");
      status[k] = (status[k] || 0) + 1;
    });

    const buckets = [];
    const months = n > 92;
    const steps = months ? 12 : Math.min(n, 30);
    for (let i = steps - 1; i >= 0; i--) {
      const d = months ? new Date(new Date().getFullYear(), new Date().getMonth() - i, 1) : new Date(now - i * DAY);
      const key = months ? d.toISOString().slice(0, 7) : d.toISOString().slice(0, 10);
      buckets.push({ key, label: months ? d.toLocaleDateString("en", { month: "short" }) : d.toLocaleDateString("en", { month: "short", day: "numeric" }), revenue: 0, orders: 0 });
    }
    paid.forEach(o => {
      const k = months ? o.created_date.slice(0, 7) : o.created_date.slice(0, 10);
      const b = buckets.find(x => x.key === k);
      if (b) { b.revenue += Number(o.total_amount || 0); b.orders += 1; }
    });

    const customers = {};
    paid.forEach(o => { const k = o.customer_email?.toLowerCase(); if (k) customers[k] = (customers[k] || 0) + 1; });
    const buyers = Object.keys(customers).length;
    const repeat = Object.values(customers).filter(c => c > 1).length;

    return {
      revenue, revenuePrev,
      paidOrders: paid.length, paidOrdersPrev: paidPrev.length,
      aov: paid.length ? revenue / paid.length : 0,
      placed: current.length,
      cancelled: current.filter(o => o.status === "cancelled").length,
      buyers, repeat,
      topProducts: Object.values(products).sort((x, y) => y.revenue - x.revenue).slice(0, 10),
      places: Object.values(places).sort((x, y) => y.revenue - x.revenue).slice(0, 8),
      status: Object.entries(status).map(([name, count]) => ({ name, count })),
      trend: buckets
    };
  }, [orders, days]);

  if (!a) return <div className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-pink-600" /></div>;

  const change = (now, before) => {
    if (!before) return now ? "new this period" : "no change";
    const pct = ((now - before) / before) * 100;
    return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}% vs the ${days} days before`;
  };
  const visitorsCount = visits ? visits.totals?.visitors || 0 : null;
  const conversion = visitorsCount ? (a.paidOrders / visitorsCount) * 100 : null;

  const Stat = ({ title, value, note, icon: Icon }) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="mt-1 text-sm text-gray-600">Sales count paid orders only. Visitors come from Visitors &amp; AI.</p>
        </div>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="w-44" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last 12 months</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Stat title="Revenue (paid)" value={money(a.revenue)} note={change(a.revenue, a.revenuePrev)} icon={DollarSign} />
        <Stat title="Paid orders" value={a.paidOrders} note={`${a.placed} placed · ${a.cancelled} cancelled`} icon={ShoppingCart} />
        <Stat title="Average order" value={money(a.aov)} note={`${a.buyers} buyers · ${a.repeat} bought more than once`} icon={Users} />
        <Stat
          title="Visitors who bought"
          value={conversion === null ? "—" : `${conversion.toFixed(1)}%`}
          note={visits === null ? "Loading visitors…" : visits === false ? "Couldn't load visitors" : `${a.paidOrders} paid orders from ${visitorsCount} visitors`}
          icon={TrendingUp}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Revenue over time</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={a.trend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => money(v)} />
                  <Area type="monotone" dataKey="revenue" stroke="#C2185B" fill="#FCE4EC" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Best sellers by revenue</CardTitle></CardHeader>
          <CardContent>
            {a.topProducts.length ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={a.topProducts.slice(0, 6)} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" fontSize={12} />
                    <YAxis dataKey="name" type="category" width={140} fontSize={11} />
                    <Tooltip formatter={(v) => money(v)} />
                    <Bar dataKey="revenue" fill="#C2185B" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="py-16 text-center text-sm text-gray-500">No paid orders in this period.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Orders placed in this period</CardTitle></CardHeader>
          <CardContent>
            {a.status.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={a.status} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, count }) => `${name}: ${count}`}>
                      {a.status.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="py-16 text-center text-sm text-gray-500">No orders in this period.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Where paid orders go</CardTitle></CardHeader>
          <CardContent>
            {a.places.length ? (
              <ul className="space-y-3">
                {a.places.map(p => (
                  <li key={p.place} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium"><MapPin className="h-4 w-4 text-pink-600" />{p.place}</span>
                    <span className="text-right"><span className="font-bold">{p.orders} {p.orders === 1 ? "order" : "orders"}</span><span className="block text-gray-600">{money(p.revenue)}</span></span>
                  </li>
                ))}
              </ul>
            ) : <p className="py-16 text-center text-sm text-gray-500">No paid orders in this period.</p>}
          </CardContent>
        </Card>
      </div>

      {a.topProducts.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Products sold</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left"><th className="p-2">Product</th><th className="p-2 text-right">Units</th><th className="p-2 text-right">Revenue</th></tr></thead>
              <tbody>
                {a.topProducts.map(p => (
                  <tr key={p.name} className="border-b"><td className="p-2 font-medium">{p.name}</td><td className="p-2 text-right">{p.units}</td><td className="p-2 text-right font-semibold">{money(p.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
