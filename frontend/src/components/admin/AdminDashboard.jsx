import React, { useState, useEffect } from "react";
import { Product, Order, User } from "@/api/entities";
import { adminOverview } from "@/api/apiClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Package, ShoppingCart, DollarSign, Users, AlertCircle, ChevronRight, CheckCircle2, Loader2 } from "lucide-react";

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const isPaid = (o) => o.payment_status === "paid" && o.status !== "cancelled";

export default function AdminDashboard({ onOpen = () => {} }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    const [orders, products, users, attention, setup] = await Promise.allSettled([
      Order.list(), Product.list(), User.list(), adminOverview.attention(), adminOverview.setupStatus()
    ]);
    const val = (r) => (r.status === "fulfilled" ? r.value : null);
    const failed = [["orders", orders], ["products", products], ["customers", users], ["to-do list", attention]].filter(([, r]) => r.status === "rejected").map(([n]) => n);
    if (failed.length) setError(`Couldn't load: ${failed.join(", ")}.`);

    const allOrders = (val(orders) || []).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    const paid = allOrders.filter(isPaid);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const thisMonth = paid.filter(o => new Date(o.created_date) >= monthStart);

    const sold = {};
    paid.flatMap(o => o.items || []).forEach(i => { sold[i.product_name] = (sold[i.product_name] || 0) + (Number(i.quantity) || 0); });
    const spend = {};
    paid.forEach(o => { const k = o.customer_email?.toLowerCase(); if (k) spend[k] = (spend[k] || 0) + Number(o.total_amount || 0); });

    setData({
      revenue: paid.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      monthRevenue: thisMonth.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      paidOrders: paid.length,
      monthOrders: thisMonth.length,
      customers: (val(users) || []).filter(u => u.role === "user").length,
      products: (val(products) || []).length,
      recent: allOrders.slice(0, 6),
      topProducts: Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topCustomers: Object.entries(spend).sort((a, b) => b[1] - a[1]).slice(0, 5),
      attention: val(attention),
      setup: val(setup)
    });
  };

  useEffect(() => { load().catch(e => setError(e.message)); }, []);

  if (!data) return <div className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-pink-600" /></div>;

  const a = data.attention || {};
  const todo = [
    [a.orders_to_ship, "paid orders to prepare and send", "orders"],
    [a.chats_waiting, "live chats waiting for a reply", "livechat"],
    [a.messages_unread, "unread customer messages", "messages"],
    [a.custom_orders_action, "made-to-measure orders need a step from you", "custom_orders"],
    [a.orders_unpaid_old, "orders waiting for payment for over 2 days — follow up or cancel", "orders"],
    [a.applications_waiting, "partner applications to review", "applications"],
    [a.documents_pending, "partner documents to check", "applications"],
    [a.products_review, "seller products waiting for approval", "products"],
    [a.designs_review, "tailor designs to review and price", "custom_products"],
    [a.reviews_pending, "customer reviews to approve", "reviews"],
    [a.listing_reports_open, "reported listings to look at", "sellers"],
    [a.products_out_of_stock, "products sold out", "products"],
    [a.products_low_stock, `products with ${a.low_stock_level || 3} or fewer left`, "products"]
  ].filter(([n]) => n > 0);

  const statusColor = (o) => (o.status === "cancelled" ? "bg-red-100 text-red-800" : o.payment_status === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Some figures are missing</AlertTitle>
          <AlertDescription>{error} <Button variant="link" className="h-auto p-0" onClick={() => load()}>Try again</Button></AlertDescription>
        </Alert>
      )}

      {data.setup && !data.setup.stripe.enabled && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Card payments are not switched on yet</AlertTitle>
          <AlertDescription>
            Customers can place orders, but they can't pay by card on the website until Stripe is connected.{" "}
            <Button variant="link" className="h-auto p-0" onClick={() => onOpen("payments")}>See how</Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          ["Revenue (paid)", money(data.revenue), `${money(data.monthRevenue)} this month`, DollarSign],
          ["Paid orders", data.paidOrders, `${data.monthOrders} this month`, ShoppingCart],
          ["Customer accounts", data.customers, "Shopper accounts", Users],
          ["Products", data.products, "In the shop", Package]
        ].map(([title, value, note, Icon]) => (
          <Card key={title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{title}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
              <p className="text-xs text-muted-foreground">{note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Needs your attention</CardTitle></CardHeader>
        <CardContent>
          {todo.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 className="h-5 w-5" />All caught up.</p>
          ) : (
            <ul className="divide-y">
              {todo.map(([n, text, tab]) => (
                <li key={text}>
                  <button type="button" onClick={() => onOpen(tab)} className="flex w-full items-center gap-3 py-3 text-left text-sm hover:bg-gray-50">
                    <span className="grid h-8 min-w-[2rem] place-items-center rounded-full bg-pink-600 px-2 text-sm font-bold text-white">{n}</span>
                    <span className="flex-1 text-gray-800">{text}</span>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Latest orders</CardTitle>
            <Button variant="link" className="h-auto p-0" onClick={() => onOpen("orders")}>All orders</Button>
          </CardHeader>
          <CardContent>
            {data.recent.length ? (
              <ul className="space-y-3">
                {data.recent.map(o => (
                  <li key={o.id} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{o.customer_name || o.customer_email} <span className="text-gray-500">· {o.order_number}</span></p>
                      <p className="text-xs text-gray-500">{new Date(o.created_date).toLocaleString()}</p>
                    </div>
                    <Badge className={`${statusColor(o)} shrink-0 shadow-none`}>{o.status === "cancelled" ? "cancelled" : o.payment_status === "paid" ? o.status.replace(/_/g, " ") : "awaiting payment"}</Badge>
                    <p className="w-20 shrink-0 text-right font-semibold">{money(o.total_amount)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-gray-500">No orders yet.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Best sellers</CardTitle></CardHeader>
          <CardContent>
            {data.topProducts.length ? (
              <ol className="space-y-3 text-sm">
                {data.topProducts.map(([name, n], i) => (
                  <li key={name} className="flex justify-between gap-3"><span className="text-gray-700">{i + 1}. {name}</span><span className="shrink-0 font-semibold">{n} sold</span></li>
                ))}
              </ol>
            ) : <p className="text-sm text-gray-500">Shows once orders are paid.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Top customers (paid orders)</CardTitle></CardHeader>
        <CardContent>
          {data.topCustomers.length ? (
            <ol className="grid gap-3 text-sm md:grid-cols-2">
              {data.topCustomers.map(([email, total], i) => (
                <li key={email} className="flex justify-between gap-3"><span className="truncate text-gray-700">{i + 1}. {email}</span><span className="shrink-0 font-semibold">{money(total)}</span></li>
              ))}
            </ol>
          ) : <p className="text-sm text-gray-500">Shows once orders are paid.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
