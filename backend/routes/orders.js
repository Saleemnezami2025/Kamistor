const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const { parseJson } = require('../utils/json');
const { cancelOrderAndRestock, findVariant } = require('../utils/stock');
const { taxRateFor } = require('../utils/tax');
const shipping = require('../utils/shipping');
const email = require('../utils/email');
const { notifyAdmins } = require('../utils/notify');
const { onOrderPaid, shipmentsForOrder } = require('../utils/marketplace');
const { newOrderKey, newOrderNumber, canAccessOrder, withoutKey } = require('../utils/orderAccess');

const REFERRAL_DISCOUNT_PERCENT = 10;
const DEFAULT_PRICING = { free_shipping_threshold: 150, shipping_cost: 10, tax_rate: 8 };
const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

const parseOrder = ({ access_key, ...o }) => ({
  ...o,
  total_amount: Number(o.total_amount) || 0,
  subtotal: Number(o.subtotal) || 0,
  shipping_cost: Number(o.shipping_cost) || 0,
  tax_amount: Number(o.tax_amount) || 0,
  discount_amount: Number(o.discount_amount) || 0,
  shipping_address: parseJson(o.shipping_address, {}),
  billing_address: parseJson(o.billing_address, {}),
  tracking_updates: parseJson(o.tracking_updates, []),
  items: parseJson(o.items, [])
});

const round2 = (n) => Math.round(n * 100) / 100;

// Get all orders (admin)
router.get('/', admin, async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders ORDER BY created_date DESC');
    res.json(orders.map(parseOrder));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user orders
router.get('/my-orders', auth, async (req, res) => {
  try {
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE customer_email = ? ORDER BY created_date DESC',
      [req.user.email]
    );
    res.json(orders.map(parseOrder));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Public order tracking - returns only what a tracking page needs, never customer contact details
router.get('/track/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Tracking number is required' });
    }
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE UPPER(tracking_number) = ? OR UPPER(order_number) = ? LIMIT 1',
      [code, code]
    );
    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const o = parseOrder(orders[0]);
    res.json({
      order_number: o.order_number,
      tracking_number: o.tracking_number,
      status: o.status,
      payment_status: o.payment_status,
      created_date: o.created_date,
      updated_date: o.updated_date,
      estimated_delivery: o.estimated_delivery,
      shipped_date: o.shipped_date,
      delivered_date: o.delivered_date,
      tracking_updates: o.tracking_updates,
      carrier: o.carrier || null,
      carrier_tracking: o.carrier_tracking || null,
      pickup: Boolean(o.shipping_address.pickup),
      pickup_details: o.shipping_address.pickup ? ([...(o.tracking_updates || [])].reverse().find(u => u.status === 'ready_for_pickup')?.message || null) : null,
      items: o.items,
      shipments: (await shipmentsForOrder(o.id)).map(sh => ({
        seller: sh.store_name, status: sh.status, carrier: sh.carrier, tracking_number: sh.tracking_number, shipped_date: sh.shipped_date
      })),
      total_amount: o.total_amount,
      shipping_address: {
        city: o.shipping_address.city,
        state: o.shipping_address.state,
        country: o.shipping_address.country
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Sales tax rate for a delivery address, so checkout shows the same tax the order will charge
router.get('/tax-rate', async (req, res) => {
  try {
    res.json(await taxRateFor({ state: req.query.state, city: req.query.city, country: req.query.country }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single order (by id - used by the confirmation page right after checkout)
router.get('/:id', async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    // Same answer whether the order doesn't exist or isn't yours, so ids can't be probed
    if (orders.length === 0 || !(await canAccessOrder(req, orders[0]))) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(parseOrder(orders[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create order - all money values are recomputed here from database prices;
// totals sent by the browser are ignored so they can't be tampered with.
router.post('/', async (req, res) => {
  try {
    const {
      customer_name, customer_email, customer_phone, shipping_address,
      billing_address, referral_code_used, payment_method, items
    } = req.body;

    if (!customer_name || !customer_email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Order has no items' });
    }

    const productIds = [...new Set(items.map(i => i.product_id).filter(Boolean))];
    if (productIds.length === 0) {
      return res.status(400).json({ error: 'Order items are missing product ids' });
    }
    const [products] = await pool.query(
      `SELECT p.id, p.name, p.slug, p.price, p.images, p.sizes, p.weight, p.vendor_id, p.approval_status,
              v.commission_rate, v.is_active AS vendor_active, v.store_name
       FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id WHERE p.id IN (?)`,
      [productIds]
    );
    const productMap = new Map(products.map(p => [p.id, p]));

    const pricedItems = [];
    for (const item of items) {
      const product = productMap.get(item.product_id);
      const unavailable = !product || (product.approval_status || 'approved') !== 'approved' || (product.vendor_id && !product.vendor_active);
      if (unavailable) {
        return res.status(400).json({ error: 'One of the products in your cart is no longer available' });
      }
      const sizes = parseJson(product.sizes, []);
      if (sizes.length && !sizes.includes(item.size)) {
        return res.status(400).json({ error: `Please choose a size for "${product.name}"` });
      }
      const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      const images = parseJson(product.images, []);
      pricedItems.push({
        ...item,
        product_name: product.name,
        // Always one of the product's own photos (a colour's photo if the shopper picked one), never a link from the browser
        product_image: images.includes(item.product_image) ? item.product_image : images[0] || null,
        product_slug: product.slug || null,
        price: Number(product.price),
        quantity,
        // Marketplace: who sells this line and the commission agreed at the time of sale
        vendor_id: product.vendor_id || null,
        vendor_name: product.vendor_id ? product.store_name : null,
        commission_rate: product.vendor_id ? Number(product.commission_rate) : null
      });
    }

    // Free local pickup in Sacramento (only when every item is Kamistor's own — sellers ship their items)
    const pickup = req.body.delivery_method === 'pickup' && pricedItems.every(i => !i.vendor_id);
    const deliveryAddress = pickup
      ? { ...(shipping_address || {}), pickup: true, city: 'Sacramento', state: 'CA', country: 'USA' }
      : shipping_address;
    // Sales tax for the delivery address (city, then state; unregistered states are not taxed)
    const { rate: taxRate } = await taxRateFor(deliveryAddress);

    const subtotal = round2(pricedItems.reduce((sum, i) => sum + i.price * i.quantity, 0));

    let discountAmount = 0;
    let appliedReferralCode = null;
    if (referral_code_used) {
      const [codes] = await pool.query(
        'SELECT * FROM referral_codes WHERE code = ? AND is_active = TRUE',
        [referral_code_used]
      );
      if (codes.length > 0 && codes[0].user_email !== customer_email) {
        discountAmount = round2(subtotal * REFERRAL_DISCOUNT_PERCENT / 100);
        appliedReferralCode = codes[0].code;
      }
    }

    // Shipping by destination country and parcel weight (utils/shipping.js, Admin → Settings → Shipping zones)
    let shippingCost = 0;
    if (!pickup) {
      const q = await shipping.quote({
        address: deliveryAddress,
        items: pricedItems.map(i => ({ weight: productMap.get(i.product_id)?.weight, quantity: i.quantity })),
        subtotal
      });
      if (!q.available) return res.status(400).json({ error: "Sorry, we don't ship to this country yet." });
      shippingCost = q.cost;
    }
    const taxAmount = round2((subtotal - discountAmount) * taxRate / 100);
    const totalAmount = round2(subtotal - discountAmount + shippingCost + taxAmount);

    const id = uuidv4();
    // Random, so order numbers can't be guessed one after another
    let orderNumber = newOrderNumber();
    for (let i = 0; i < 5; i++) {
      const [[clash]] = await pool.query('SELECT id FROM orders WHERE order_number = ?', [orderNumber]);
      if (!clash) break;
      orderNumber = newOrderNumber();
    }
    const accessKey = newOrderKey();
    const trackingNumber = `TRK${Date.now()}${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Reserve stock and create the order atomically: if any item can't be covered,
    // nothing is deducted and no order is created (no overselling the last piece).
    const quantities = new Map();
    pricedItems.forEach(i => quantities.set(i.product_id, (quantities.get(i.product_id) || 0) + i.quantity));

    await pool.transaction(async (tx) => {
      for (const [productId, qty] of quantities) {
        // Products with stock per size/colour reserve the exact variant; others use the total
        const [locked] = await tx.query('SELECT stock, variants FROM products WHERE id = ? FOR UPDATE', [productId]);
        const variants = parseJson(locked[0]?.variants, []);
        if (variants.length) {
          for (const item of pricedItems.filter(i => i.product_id === productId)) {
            const v = findVariant(variants, item);
            if (!v || (Number(v.stock) || 0) < item.quantity) {
              const err = new Error(`Sorry, "${productMap.get(productId).name}"${item.size ? ` in size ${item.size}` : ''}${item.color ? ` (${item.color})` : ''} doesn't have ${item.quantity} left.`);
              err.status = 409;
              throw err;
            }
            v.stock = Number(v.stock) - item.quantity;
            if (v.sku) item.sku = v.sku;
          }
          await tx.query('UPDATE products SET variants = ?, stock = GREATEST(stock - ?, 0) WHERE id = ?', [JSON.stringify(variants), qty, productId]);
          continue;
        }
        const [result] = await tx.query(
          'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
          [qty, productId, qty]
        );
        if (result.affectedRows === 0) {
          const err = new Error(`Sorry, "${productMap.get(productId).name}" doesn't have ${qty} left in stock.`);
          err.status = 409;
          throw err;
        }
      }

    // Payment is never trusted from the client: orders start as pending until a
    // real payment provider (e.g. Stripe webhook) or an admin marks them paid.
    await tx.query(
      `INSERT INTO orders (id, order_number, tracking_number, customer_name, customer_email, customer_phone, shipping_address, billing_address, total_amount, subtotal, shipping_cost, tax_amount, discount_amount, referral_code_used, payment_method, items, status, payment_status, tracking_updates, access_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?)`,
      [
        id, orderNumber, trackingNumber, customer_name, customer_email, customer_phone,
        JSON.stringify(deliveryAddress || {}),
        JSON.stringify(billing_address || shipping_address || {}),
        totalAmount, subtotal, shippingCost, taxAmount, discountAmount,
        appliedReferralCode, payment_method,
        JSON.stringify(pricedItems),
        JSON.stringify([{ status: 'pending', date: new Date().toISOString(), message: 'Order received' }]),
        accessKey
      ]
    );
      // Each seller in the order ships their own items
      for (const vendorId of new Set(pricedItems.map(i => i.vendor_id).filter(Boolean))) {
        await tx.query('INSERT INTO vendor_shipments (id, order_id, vendor_id) VALUES (?, ?, ?)', [uuidv4(), id, vendorId]);
      }
    });

    const [created] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
    const order = parseOrder(created[0]);
    // With online payment on, the confirmation email goes out once Stripe confirms payment (webhook)
    if (!require('./payments').paymentsEnabled()) {
      email.orderReceived(order, { awaitingPayment: true });
    }
    notifyAdmins({ title: `New order ${order.order_number}`, body: `${order.customer_name} · $${order.total_amount.toFixed(2)}`, url: '/Admin?tab=orders' });
    res.json({ ...order, access_key: accessKey });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Update order status (admin)
router.put('/:id', admin, async (req, res) => {
  try {
    const { status, payment_status, estimated_delivery } = req.body;
    const text = (v, max) => String(v ?? '').trim().slice(0, max);

    const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Order not found' });
    const order = parseOrder(rows[0]);
    const isPickup = Boolean(order.shipping_address?.pickup);
    const updates = [...(order.tracking_updates || [])];
    const note = (label, message) => updates.push({ status: label, message, date: new Date().toISOString() });

    if (status && !STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
    if (payment_status && !['pending', 'paid', 'failed', 'refunded'].includes(payment_status)) {
      return res.status(400).json({ error: 'Unknown payment status' });
    }

    // A cancelled order's items are already back in stock, so it can't be reopened or paid
    if (order.status === 'cancelled' && ((status && status !== 'cancelled') || payment_status === 'paid')) {
      return res.status(400).json({ error: "This order was cancelled and its items went back into stock. Ask the customer to place a new order." });
    }
    const willBePaid = payment_status === 'paid' || order.payment_status === 'paid';
    if (['shipped', 'out_for_delivery', 'delivered'].includes(status) && !willBePaid) {
      return res.status(400).json({ error: 'Mark the order as paid before you send it.' });
    }
    if (status === 'shipped' && isPickup) {
      return res.status(400).json({ error: "This is a pickup order — use “Ready for pickup”, then “Picked up”." });
    }

    let carrier = order.carrier;
    let carrierTracking = order.carrier_tracking;
    if (status === 'shipped' && order.status !== 'shipped') {
      carrier = text(req.body.carrier, 50) || carrier;
      carrierTracking = text(req.body.carrier_tracking, 100) || carrierTracking;
      if (!carrier || !carrierTracking) return res.status(400).json({ error: 'Enter the carrier and tracking number' });
      note('shipped', `${carrier} · ${carrierTracking}`);
    }

    const pickupDetails = text(req.body.pickup_details, 500);
    if (req.body.ready_for_pickup) {
      if (!isPickup) return res.status(400).json({ error: 'This order is being shipped, not picked up' });
      if (!willBePaid) return res.status(400).json({ error: 'Mark the order as paid first' });
      if (!pickupDetails) return res.status(400).json({ error: 'Write where and when to pick it up' });
      note('ready_for_pickup', pickupDetails);
    }

    // Paid outside Stripe (cash at pickup, Zelle...): the owner records how
    const paymentNote = text(req.body.payment_note, 100);
    const markingPaid = payment_status === 'paid' && order.payment_status !== 'paid';
    if (markingPaid) note('paid', paymentNote || 'Payment recorded by Kamistor');

    // Keep every step in the order history the customer and the owner see
    const STEP_NOTES = { processing: 'Being prepared', out_for_delivery: 'Out for delivery', delivered: isPickup ? 'Picked up' : 'Delivered' };
    if (status && status !== order.status && STEP_NOTES[status]) note(status, STEP_NOTES[status]);

    if (status === 'cancelled' && order.status !== 'cancelled') {
      // Puts the items back on the shelf (exactly once, atomically)
      await cancelOrderAndRestock(order.id);
      note('cancelled', text(req.body.reason, 300) || 'Cancelled by Kamistor');
    }

    let query = 'UPDATE orders SET updated_date = NOW()';
    const params = [];
    let newStatus = status;
    if (markingPaid && !status && order.status === 'pending') newStatus = 'confirmed';
    if (newStatus) {
      query += ', status = ?';
      params.push(newStatus);
      if (newStatus === 'shipped') query += ', shipped_date = COALESCE(shipped_date, NOW())';
      if (newStatus === 'delivered') query += ', delivered_date = COALESCE(delivered_date, NOW())';
    }
    if (payment_status) {
      query += ', payment_status = ?';
      params.push(payment_status);
    }
    if (markingPaid && paymentNote) {
      query += ', payment_method = ?';
      params.push(paymentNote);
    }
    if (carrier !== order.carrier || carrierTracking !== order.carrier_tracking) {
      query += ', carrier = ?, carrier_tracking = ?';
      params.push(carrier, carrierTracking);
    }
    query += ', tracking_updates = ?';
    params.push(JSON.stringify(updates));
    if (estimated_delivery) {
      query += ', estimated_delivery = ?';
      params.push(estimated_delivery);
    }

    query += ' WHERE id = ?';
    params.push(order.id);
    await pool.query(query, params);

    // Tell the customer and the sellers
    if (markingPaid) {
      // The invoice again, now marked PAID
      email.orderReceived(order, { awaitingPayment: false, paid: true });
      onOrderPaid(order.id);
    }
    // An email for every other step the customer cares about
    if (newStatus && newStatus !== order.status) {
      if (newStatus === 'cancelled') email.orderStatusUpdate(order, 'cancelled', text(req.body.reason, 300) || null);
      else if (newStatus === 'delivered') email.orderStatusUpdate(order, isPickup ? 'picked_up' : 'delivered');
      else if (['processing', 'out_for_delivery'].includes(newStatus)) email.orderStatusUpdate(order, newStatus);
    }
    const ownItems = order.items.filter(i => !i.vendor_id);
    if (status === 'shipped' && order.status !== 'shipped') {
      email.orderShipped(order, { carrier, tracking: carrierTracking, items: ownItems.length ? ownItems : order.items });
    }
    if (req.body.ready_for_pickup) email.readyForPickup(order, pickupDetails);

    res.json({ message: 'Order updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
