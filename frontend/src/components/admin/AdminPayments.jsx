import React, { useEffect, useMemo, useState } from "react";
import { Order } from "@/api/entities";
import { adminOverview } from "@/api/apiClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Loader2, CreditCard, Mail, Bell, ShieldCheck, ExternalLink } from "lucide-react";

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

// Real payment status. Secret keys never go into a web form: they live in backend/.env on the server.
export default function AdminPayments() {
  const [setup, setSetup] = useState(null);
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    adminOverview.setupStatus().then(setSetup).catch(() => setSetup(false));
    Order.list().then(setOrders).catch(() => setOrders([]));
  }, []);

  const summary = useMemo(() => {
    if (!orders) return null;
    const paid = orders.filter(o => o.payment_status === "paid" && o.status !== "cancelled");
    const ways = {};
    paid.forEach(o => {
      const way = o.payment_reference || o.payment_method === "card" ? "Card (Stripe)" : (o.payment_method || "Other");
      ways[way] = ways[way] || { count: 0, total: 0 };
      ways[way].count += 1;
      ways[way].total += Number(o.total_amount || 0);
    });
    const waiting = orders.filter(o => o.payment_status !== "paid" && o.status !== "cancelled");
    return {
      paidTotal: paid.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      paidCount: paid.length,
      ways: Object.entries(ways).sort((a, b) => b[1].total - a[1].total),
      waitingCount: waiting.length,
      waitingTotal: waiting.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      refunded: orders.filter(o => o.payment_status === "refunded").length
    };
  }, [orders]);

  if (setup === null || orders === null) return <div className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-pink-600" /></div>;

  const Row = ({ on, icon: Icon, title, okText, offText }) => (
    <li className="flex items-start gap-3 py-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gray-500" />
      <div className="flex-1">
        <p className="font-medium text-gray-900">{title}</p>
        <p className="text-sm text-gray-600">{on ? okText : offText}</p>
      </div>
      {on ? <Badge className="bg-green-600 hover:bg-green-600"><CheckCircle2 className="mr-1 h-3 w-3" />On</Badge>
          : <Badge variant="secondary"><XCircle className="mr-1 h-3 w-3" />Off</Badge>}
    </li>
  );

  const stripe = setup?.stripe || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="mt-1 text-sm text-gray-600">How customers pay, and what has come in.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5"><p className="text-xs text-gray-600">Received (paid orders)</p><p className="text-2xl font-bold">{money(summary.paidTotal)}</p><p className="text-xs text-gray-500">{summary.paidCount} orders</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-gray-600">Waiting for payment</p><p className="text-2xl font-bold">{money(summary.waitingTotal)}</p><p className="text-xs text-gray-500">{summary.waitingCount} orders — record cash/Zelle in Orders</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-gray-600">Refunded</p><p className="text-2xl font-bold">{summary.refunded}</p><p className="text-xs text-gray-500">orders</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Connected services</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y">
            <Row on={stripe.enabled} icon={CreditCard} title={`Card payments (Stripe)${stripe.mode ? ` — ${stripe.mode === "live" ? "live" : "test mode"}` : ""}`}
              okText={stripe.mode === "live" ? "Customers can pay by card, Apple Pay and Google Pay. Money goes to your Stripe account." : "Test mode: no real money moves. Switch to your live key before launch."}
              offText="Customers can place orders but can't pay by card yet. You can still take Zelle or cash and mark orders as paid." />
            <Row on={stripe.webhook} icon={ShieldCheck} title="Stripe payment confirmations"
              okText="Orders are marked paid automatically when Stripe confirms the payment."
              offText="Without this, card-paid orders stay 'awaiting payment' until you mark them yourself." />
            <Row on={setup?.email?.enabled} icon={Mail} title="Emails to customers"
              okText={`Order, shipping and password emails are sent${setup?.email?.from ? ` from ${setup.email.from}` : ""}.`}
              offText="Order confirmations and shipping emails are not being sent." />
            <Row on={setup?.push?.enabled} icon={Bell} title="Phone notifications to you"
              okText="You get a notification on your phone for new orders (after allowing it in your account)."
              offText="New-order phone notifications are off." />
          </ul>
        </CardContent>
      </Card>

      {summary.ways.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Paid by</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {summary.ways.map(([way, v]) => (
                <li key={way} className="flex justify-between"><span>{way}</span><span className="font-semibold">{money(v.total)} · {v.count} {v.count === 1 ? "order" : "orders"}</span></li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {(!stripe.enabled || !stripe.webhook) && (
        <Card>
          <CardHeader><CardTitle>Switch on card payments</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-gray-700">
            <ol className="list-decimal space-y-2 pl-5">
              <li>Create a Stripe account and add your bank account there: <a className="inline-flex items-center gap-1 font-medium text-pink-700 underline" href="https://dashboard.stripe.com/register" target="_blank" rel="noopener noreferrer">dashboard.stripe.com <ExternalLink className="h-3 w-3" /></a>. Stripe pays your money out to that bank.</li>
              <li>In Stripe, go to Developers → API keys and copy the <strong>secret key</strong>.</li>
              <li>In Developers → Webhooks, add the address <code className="rounded bg-gray-100 px-1">{(setup?.site_url || "https://your-domain.com").replace(/\/$/, "")}/api/payments/webhook</code> with the event <code className="rounded bg-gray-100 px-1">checkout.session.completed</code>, and copy its <strong>signing secret</strong>.</li>
              <li>Give both to your developer to put in the server file <code className="rounded bg-gray-100 px-1">backend/.env</code> as <code>STRIPE_SECRET_KEY</code> and <code>STRIPE_WEBHOOK_SECRET</code>, then restart the server.</li>
            </ol>
            <p className="rounded-md bg-amber-50 p-3 text-amber-900">For your safety, secret keys and bank numbers are never typed into this admin page. They stay on the server only.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
