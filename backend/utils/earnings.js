// Earnings for sellers and tailors, grouped by month for end-of-month payouts.
//
// Sellers: a sale counts in the month the seller ships it, once the order is paid and not cancelled.
//   seller gets: item price − Kamistor commission (rate stored on each order line at checkout)
//                + their share of the shipping the shopper paid (split by item value).
//   Sales tax and referral discounts stay with Kamistor.
// Tailors: a garment counts in the month Kamistor approves it at quality check; pay = tailor_fee.
const pool = require('../config/db');
const { parseJson } = require('./json');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Calendar month in Sacramento time, e.g. "2026-11"
const monthOf = (date) => {
  if (!date) return null;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date(date));
  return `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}`;
};
const currentMonth = () => monthOf(new Date());

function sellerLine(order, shipment, vendorId) {
  const items = parseJson(order.items, []).filter(i => i.vendor_id === vendorId);
  const gross = round2(items.reduce((s, i) => s + Number(i.price) * i.quantity, 0));
  const commission = round2(items.reduce((s, i) => s + Number(i.price) * i.quantity * (Number(i.commission_rate) || 0) / 100, 0));
  const subtotal = Number(order.subtotal) || 0;
  const shipping = subtotal > 0 ? round2((Number(order.shipping_cost) || 0) * gross / subtotal) : 0;
  const cancelled = order.status === 'cancelled' || ['refunded', 'failed'].includes(order.payment_status) || shipment.status === 'cancelled';
  const paid = order.payment_status === 'paid';
  const shipped = ['shipped', 'delivered'].includes(shipment.status);
  const state = cancelled ? 'cancelled' : !paid ? 'awaiting_payment' : shipped ? shipment.status : 'to_ship';
  return {
    order_id: order.id,
    order_number: order.order_number,
    created_date: order.created_date,
    items,
    gross,
    commission,
    shipping,
    net: round2(gross - commission + shipping),
    state,
    counts: !cancelled && paid && shipped,
    period: monthOf(shipment.shipped_date),
    carrier: shipment.carrier,
    tracking_number: shipment.tracking_number,
    shipped_date: shipment.shipped_date
  };
}

async function sellerLines(vendorId) {
  const [rows] = await pool.query(
    `SELECT o.*, s.status AS s_status, s.carrier AS s_carrier, s.tracking_number AS s_tracking,
            s.shipped_date AS s_shipped, s.delivered_date AS s_delivered
     FROM vendor_shipments s JOIN orders o ON o.id = s.order_id
     WHERE s.vendor_id = ? ORDER BY o.created_date DESC`,
    [vendorId]
  );
  return rows.map(r => sellerLine(r, {
    status: r.s_status, carrier: r.s_carrier, tracking_number: r.s_tracking, shipped_date: r.s_shipped
  }, vendorId));
}

async function tailorLines(userId) {
  const [rows] = await pool.query(
    `SELECT id, order_number, garment_name, clothing_style, fabric_type, color, status, tailor_fee,
            assigned_date, completed_date, due_date
     FROM custom_orders WHERE assigned_tailor_id = ? ORDER BY COALESCE(completed_date, assigned_date) DESC`,
    [userId]
  );
  return rows.map(r => ({
    order_id: r.id,
    order_number: r.order_number,
    garment_name: r.garment_name,
    fabric_type: r.fabric_type,
    color: r.color,
    status: r.status,
    fee: round2(r.tailor_fee),
    completed_date: r.completed_date,
    counts: Boolean(r.completed_date) && r.status !== 'cancelled',
    period: monthOf(r.completed_date)
  }));
}

// Group the lines that count into months, and match each month with its payout
function monthly(lines, payouts, amountKey) {
  const byMonth = new Map();
  for (const l of lines.filter(x => x.counts && x.period)) {
    const m = byMonth.get(l.period) || { period: l.period, count: 0, gross: 0, commission: 0, shipping: 0, amount: 0 };
    m.count += 1;
    m.gross = round2(m.gross + (l.gross || 0));
    m.commission = round2(m.commission + (l.commission || 0));
    m.shipping = round2(m.shipping + (l.shipping || 0));
    m.amount = round2(m.amount + l[amountKey]);
    byMonth.set(l.period, m);
  }
  for (const p of payouts) {
    if (!byMonth.has(p.period)) byMonth.set(p.period, { period: p.period, count: 0, gross: 0, commission: 0, shipping: 0, amount: 0 });
  }
  return [...byMonth.values()]
    .map(m => {
      const payout = payouts.find(p => p.period === m.period) || null;
      return { ...m, payout, status: payout ? 'paid' : m.period === currentMonth() ? 'open' : 'due' };
    })
    .sort((a, b) => b.period.localeCompare(a.period));
}

async function payoutsFor(payeeId, payeeType) {
  const [rows] = await pool.query(
    'SELECT * FROM payouts WHERE payee_id = ? AND payee_type = ? ORDER BY period DESC',
    [payeeId, payeeType]
  );
  return rows.map(p => ({ ...p, amount: round2(p.amount) }));
}

async function sellerSummary(vendor) {
  const lines = await sellerLines(vendor.id);
  const payouts = await payoutsFor(vendor.id, 'seller');
  const months = monthly(lines, payouts, 'net');
  const totals = {
    orders: lines.filter(l => l.state !== 'cancelled').length,
    items_sold: lines.filter(l => l.counts).reduce((s, l) => s + l.items.reduce((n, i) => n + i.quantity, 0), 0),
    sales: round2(lines.filter(l => l.counts).reduce((s, l) => s + l.gross, 0)),
    commission: round2(lines.filter(l => l.counts).reduce((s, l) => s + l.commission, 0)),
    earned: round2(lines.filter(l => l.counts).reduce((s, l) => s + l.net, 0)),
    paid_out: round2(payouts.reduce((s, p) => s + p.amount, 0)),
    to_ship: lines.filter(l => l.state === 'to_ship').length,
    this_month: months.find(m => m.period === currentMonth())?.amount || 0
  };
  totals.balance = round2(totals.earned - totals.paid_out);
  return { lines, months, payouts, totals };
}

async function tailorSummary(userId) {
  const lines = await tailorLines(userId);
  const payouts = await payoutsFor(userId, 'tailor');
  const months = monthly(lines, payouts, 'fee');
  const done = lines.filter(l => l.counts);
  const totals = {
    garments_made: done.length,
    in_progress: lines.filter(l => ['assigned', 'cutting', 'stitching', 'finishing', 'quality_check'].includes(l.status)).length,
    earned: round2(done.reduce((s, l) => s + l.fee, 0)),
    paid_out: round2(payouts.reduce((s, p) => s + p.amount, 0)),
    this_month: months.find(m => m.period === currentMonth())?.amount || 0,
    made_this_month: done.filter(l => l.period === currentMonth()).length
  };
  totals.balance = round2(totals.earned - totals.paid_out);
  return { lines, months, payouts, totals };
}

module.exports = { sellerSummary, tailorSummary, sellerLines, tailorLines, monthOf, currentMonth, round2 };
