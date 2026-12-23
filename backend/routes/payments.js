const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { parseJson } = require('../utils/json');
const { cancelOrderAndRestock } = require('../utils/stock');
const { canAccessOrder } = require('../utils/orderAccess');
const email = require('../utils/email');

// Stripe Checkout (hosted payment page). Card details never touch this server.
// Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend/.env to switch it on; without them
// checkout falls back to "place order, we'll arrange payment".
const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;
const frontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';
const cents = (n) => Math.round(Number(n || 0) * 100);
const SESSION_MINUTES = 30; // Stripe's minimum; unpaid orders release their stock after this

router.get('/config', (req, res) => {
  res.json({ enabled: Boolean(stripe) });
});

// Start payment for an order that was just created (stock already reserved)
router.post('/checkout', async (req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: 'Online payment is not set up yet' });
    const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.body.order_id]);
    const order = rows[0];
    // Only the shopper who placed the order (or admin) can pay for it here
    if (!order || !(await canAccessOrder(req, order))) return res.status(404).json({ error: 'Order not found' });
    if (order.payment_status === 'paid') return res.status(409).json({ error: 'This order is already paid' });
    if (order.status === 'cancelled') return res.status(409).json({ error: 'This order was cancelled' });

    const lineItems = parseJson(order.items, []).map(i => ({
      quantity: i.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: cents(i.price),
        product_data: {
          name: i.product_name,
          ...(i.size || i.color ? { description: [i.size, i.color].filter(Boolean).join(' · ') } : {}),
          ...(typeof i.product_image === 'string' && i.product_image.startsWith('https://') ? { images: [i.product_image] } : {})
        }
      }
    }));
    if (Number(order.shipping_cost) > 0) {
      lineItems.push({ quantity: 1, price_data: { currency: 'usd', unit_amount: cents(order.shipping_cost), product_data: { name: 'Shipping' } } });
    }
    if (Number(order.tax_amount) > 0) {
      lineItems.push({ quantity: 1, price_data: { currency: 'usd', unit_amount: cents(order.tax_amount), product_data: { name: 'Sales tax' } } });
    }

    let discounts;
    if (Number(order.discount_amount) > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: cents(order.discount_amount), currency: 'usd', duration: 'once',
        name: order.referral_code_used ? `Referral ${order.referral_code_used}` : 'Discount'
      });
      discounts = [{ coupon: coupon.id }];
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      ...(discounts ? { discounts } : {}),
      customer_email: order.customer_email,
      client_reference_id: order.id,
      metadata: { order_id: order.id, order_number: order.order_number },
      success_url: `${frontendUrl()}/OrderConfirmation?orderId=${order.id}&paid=1`,
      cancel_url: `${frontendUrl()}/Checkout?cancelled=${order.id}`,
      expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60
    });

    await pool.query("UPDATE orders SET payment_reference = ?, payment_method = 'stripe' WHERE id = ?", [session.id, order.id]);
    res.json({ url: session.url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Shopper came back from Stripe without paying: cancel the attempt and release the stock
router.post('/cancel/:orderId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT payment_status, payment_reference, access_key, customer_email FROM orders WHERE id = ?', [req.params.orderId]);
    const order = rows[0];
    // Only the shopper who placed the order (or admin) can cancel it
    if (!order || !order.payment_reference || !(await canAccessOrder(req, order))) return res.status(404).json({ error: 'Order not found' });
    if (order.payment_status === 'paid') return res.status(409).json({ error: 'This order is already paid' });
    if (stripe && order.payment_reference.startsWith('cs_')) {
      const session = await stripe.checkout.sessions.retrieve(order.payment_reference);
      if (session.status === 'complete') return res.status(409).json({ error: 'Payment already completed' });
      if (session.status === 'open') await stripe.checkout.sessions.expire(order.payment_reference);
    }
    await cancelOrderAndRestock(req.params.orderId);
    res.json({ cancelled: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Stripe -> us. Mounted with express.raw() in server.js so the signature can be verified.
async function webhook(req, res) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send('Payments not configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return res.status(400).send(`Webhook signature check failed: ${error.message}`);
  }

  try {
    const session = event.data.object;
    const orderId = session.metadata?.order_id || session.client_reference_id;

    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type) && session.payment_status === 'paid') {
      const [result] = await pool.query(
        `UPDATE orders SET payment_status = 'paid',
           status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
           payment_reference = ?, updated_date = NOW()
         WHERE id = ? AND payment_status <> 'paid' RETURNING *`,
        [session.payment_intent || session.id, orderId]
      );
      const paid = result.rows?.[0];
      if (paid) {
        email.orderReceived({ ...paid, items: parseJson(paid.items, []) }, { awaitingPayment: false });
        require('../utils/marketplace').onOrderPaid(paid.id);
        // Card payment confirmed: tell the team it's ready to prepare
        require('../utils/notify').notifyAdmins({ title: `Paid: order ${paid.order_number}`, body: `${paid.customer_name} paid $${Number(paid.total_amount).toFixed(2)} by card — ready to prepare.`, url: '/Admin?tab=orders' });
      }
    }

    if (['checkout.session.expired', 'checkout.session.async_payment_failed'].includes(event.type)) {
      const [rows] = await pool.query('SELECT payment_status FROM orders WHERE id = ?', [orderId]);
      if (rows[0] && rows[0].payment_status !== 'paid') {
        if (event.type === 'checkout.session.async_payment_failed') {
          await pool.query("UPDATE orders SET payment_status = 'failed' WHERE id = ?", [orderId]);
        }
        await cancelOrderAndRestock(orderId);
      }
    }
    res.json({ received: true });
  } catch (error) {
    // 500 makes Stripe retry later
    res.status(500).json({ error: error.message });
  }
}

module.exports = { router, webhook, paymentsEnabled: () => Boolean(stripe) };
