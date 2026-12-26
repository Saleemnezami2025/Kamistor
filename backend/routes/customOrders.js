const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const requireRole = require('../middleware/roles');
const { parseJson } = require('../utils/json');
const email = require('../utils/email');
const { notify, notifyAdmins } = require('../utils/notify');
const { tailorSummary } = require('../utils/earnings');
const { newOrderKey } = require('../utils/orderAccess');
// Card payment is on when Stripe keys are set (read lazily: payments.js loads after this file)
const onlinePayment = () => require('./payments').paymentsEnabled();

// Made-to-measure workflow:
//   pending -> confirmed -> assigned -> cutting -> stitching -> finishing -> quality_check
//   -> ready_to_ship -> shipped -> delivered        (cancelled from any open stage)
// The tailor sends photos of the finished garment for quality check; once Kamistor approves it
// (ready_to_ship) the garment counts towards the tailor's pay and the tailor ships it to the customer.
const STATUSES = [
  'pending', 'confirmed', 'assigned', 'cutting', 'stitching', 'finishing',
  'quality_check', 'ready_to_ship', 'shipped', 'delivered', 'cancelled'
];

// The only moves a tailor may make, always on orders assigned to them
const TAILOR_TRANSITIONS = {
  assigned: ['cutting'],
  cutting: ['stitching'],
  stitching: ['finishing'],
  finishing: ['quality_check'],
  ready_to_ship: ['shipped']
};

const MAX_PHOTOS = 6;
// Measured on the finished garment (same unit as the order) before quality check
const QC_MEASUREMENTS = ['qad_height', 'baghal_chest', 'asteen_sleeve'];

const REQUIRED_MEASUREMENTS = ['qad_height', 'baghal_chest', 'shanah_shoulder', 'asteen_sleeve'];

// Same defaults the Custom Made page shows when a garment has no fabric list of its own
const DEFAULT_FABRIC_COSTS = {
  cotton: 0, lawn: 10, linen: 15, silk: 40, cotton_silk: 25,
  khaddar: 15, wash_and_wear: 12, jamawar: 50, karandi: 20, boski: 30
};
const DEFAULT_EMBROIDERY_COST = 15;

const fabricKey = (name) => String(name || '').toLowerCase().trim().replace(/\s+/g, '_');

// The order's private key is never sent back (except once, to the browser that placed it)
const parseCustomOrder = ({ access_key, ...o }) => ({
  ...o,
  price: Number(o.price) || 0,
  customer_address: parseJson(o.customer_address, {}),
  measurements: parseJson(o.measurements, {}),
  finished_measurements: parseJson(o.finished_measurements, null),
  customizations: parseJson(o.customizations, {}),
  history: parseJson(o.history, []),
  finished_photos: parseJson(o.finished_photos, []),
  tailor_fee: o.tailor_fee === null || o.tailor_fee === undefined ? null : Number(o.tailor_fee)
});

// What a tailor needs to make the garment and post it to the customer
const WAITING = ['pending', 'confirmed'];
const forTailor = (o) => ({
  id: o.id,
  awaiting_confirmation: WAITING.includes(o.status),
  order_number: o.order_number,
  created_date: o.created_date,
  customer_first_name: String(o.customer_name || '').split(' ')[0],
  // The customer's address and phone are shared once Kamistor has confirmed the order
  ship_to: WAITING.includes(o.status) || o.status === 'cancelled' ? null : {
    name: o.customer_name,
    phone: o.customer_phone,
    ...o.customer_address
  },
  tailor_fee: o.tailor_fee,
  finished_photos: o.finished_photos,
  finished_measurements: o.finished_measurements,
  carrier: o.carrier,
  tracking_number: o.tracking_number,
  shipped_date: o.shipped_date,
  completed_date: o.completed_date,
  garment_name: o.garment_name,
  clothing_style: o.clothing_style,
  fabric_type: o.fabric_type,
  color: o.color,
  measurements: o.measurements,
  customizations: o.customizations,
  status: o.status,
  assigned_date: o.assigned_date,
  due_date: o.due_date,
  production_notes: o.production_notes,
  history: o.history
});

const historyEntry = (status, req, note) => ({
  status,
  at: new Date().toISOString(),
  by: req.user?.full_name || req.user?.email || 'Customer',
  role: req.user?.role || 'customer',
  ...(note ? { note } : {})
});

// Reads the bearer token when present, without requiring one (guests can order)
const optionalUser = (req) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) {
    return null;
  }
};

const loadOrder = async (id) => {
  const [rows] = await pool.query('SELECT * FROM custom_orders WHERE id = ?', [id]);
  return rows[0] ? parseCustomOrder(rows[0]) : null;
};

// A card payment was started for this order but has not gone through
const awaitingCardPayment = (o) => String(o.payment_reference || '').startsWith('cs_') && o.payment_status !== 'paid';

const appendHistory = (order, entry) => JSON.stringify([...(order.history || []), entry]);

// ---------- Customer ----------

// Place a made-to-measure order (guests allowed). Price is computed here, not trusted from the client.
router.post('/', async (req, res) => {
  try {
    const user = optionalUser(req);
    const {
      custom_product_id, clothing_style, fabric_type, color, measurements, customizations,
      customer_name, customer_email, customer_phone, customer_address
    } = req.body;

    if (!customer_name || !customer_email || !customer_phone) {
      return res.status(400).json({ error: 'Name, email and phone are required' });
    }
    if (!customer_address?.street || !customer_address?.city) {
      return res.status(400).json({ error: 'A delivery address is required' });
    }
    if (!fabric_type || !color) {
      return res.status(400).json({ error: 'Please choose a fabric and color' });
    }
    const missing = REQUIRED_MEASUREMENTS.filter(k => !(Number(measurements?.[k]) > 0));
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing measurements: ${missing.join(', ')}` });
    }

    const AVAILABLE = `p.is_active = TRUE AND COALESCE(p.approval_status, 'approved') = 'approved'
      AND (p.tailor_id IS NULL OR (u.is_active = TRUE AND u.role = 'tailor'))`;
    const [products] = custom_product_id
      ? await pool.query(`SELECT p.*, u.full_name AS tailor_name FROM custom_products p LEFT JOIN users u ON u.id = p.tailor_id
          WHERE p.id = ? AND ${AVAILABLE}`, [custom_product_id])
      : await pool.query(`SELECT p.*, u.full_name AS tailor_name FROM custom_products p LEFT JOIN users u ON u.id = p.tailor_id
          WHERE p.style = ? AND p.tailor_id IS NULL AND ${AVAILABLE} ORDER BY p.sort_order LIMIT 1`, [clothing_style]);
    if (products.length === 0) {
      return res.status(400).json({ error: 'This garment is not available for custom orders right now' });
    }
    const product = products[0];
    const fabrics = parseJson(product.available_fabrics, []);
    const options = parseJson(product.customization_options, {});
    const isDesign = Boolean(product.tailor_id);

    // When the garment lists its own colours, the order must use one of them
    const colors = parseJson(product.available_colors, []);
    const chosenColor = colors.find(c => String(c?.name || c).toLowerCase() === String(color).trim().toLowerCase());
    if (colors.length > 0 && !chosenColor) {
      return res.status(400).json({ error: 'The selected colour is not available for this garment' });
    }
    // A tailor's design offers embroidery only if the tailor said so
    const wantsEmbroidery = Boolean(customizations?.embroidery) && !(isDesign && !options.embroidery_available);

    let price = Number(product.base_price) || 0;
    const fabric = fabrics.find(f => fabricKey(f.fabric) === fabricKey(fabric_type));
    if (fabric) {
      price += Number(fabric.additional_cost) || 0;
    } else if (fabrics.length === 0) {
      price += DEFAULT_FABRIC_COSTS[fabricKey(fabric_type)] || 0;
    } else {
      return res.status(400).json({ error: 'The selected fabric is not available for this garment' });
    }
    const embroideryCost = wantsEmbroidery
      ? (isDesign ? Number(options.embroidery_cost) || 0 : Number(options.embroidery_cost) || DEFAULT_EMBROIDERY_COST)
      : 0;
    price += embroideryCost;
    const fabricExtra = fabric ? Number(fabric.additional_cost) || 0 : 0;

    // Tailor design: the order goes straight to its tailor. Their pay is their price for the design
    // plus the fabric and embroidery extras (they buy the cloth and do the embroidery).
    const tailorFee = isDesign ? Math.round(((Number(product.tailor_fee) || 0) + fabricExtra + embroideryCost) * 100) / 100 : null;
    const cleanCustomizations = { ...(customizations || {}), embroidery: wantsEmbroidery };
    if (!wantsEmbroidery) delete cleanCustomizations.embroidery_details;

    const id = uuidv4();
    const accessKey = newOrderKey();
    const orderNumber = `MTM-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
    const history = [historyEntry('pending', { user: user ? { ...user, role: 'customer' } : null },
      isDesign ? `Order placed for ${product.tailor_name}'s design` : 'Order placed')];

    await pool.query(
      `INSERT INTO custom_orders (id, order_number, user_id, customer_name, customer_email, customer_phone, customer_address,
         custom_product_id, garment_name, clothing_style, fabric_type, color, measurements, customizations, price,
         status, history, created_by, assigned_tailor_id, assigned_tailor_name, tailor_fee, access_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      [
        id, orderNumber, user?.id || null, customer_name, customer_email, customer_phone,
        JSON.stringify(customer_address), product.id, product.name, product.style,
        fabric ? fabric.fabric : fabric_type, chosenColor ? String(chosenColor.name || chosenColor) : color,
        JSON.stringify(measurements), JSON.stringify(cleanCustomizations), price,
        JSON.stringify(history), user?.email || customer_email,
        isDesign ? product.tailor_id : null, isDesign ? product.tailor_name : null, tailorFee, accessKey
      ]
    );

    const created = await loadOrder(id);
    // With card payment on, Kamistor and the tailor hear about the order once it is paid (payments.js)
    const payOnline = onlinePayment() && Number(price) > 0;
    if (!payOnline) await announceCustomOrder(id);
    res.json({ ...created, access_key: accessKey, pay_online: payOnline });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Tell the customer, Kamistor and (for a tailor's design) the tailor about a new order
async function announceCustomOrder(id, { paid = false } = {}) {
  const order = await loadOrder(id);
  if (!order) return;
  email.customOrderUpdate(order);
  const isDesign = Boolean(order.assigned_tailor_id) && order.status === 'pending';
  notifyAdmins({
    title: `${paid ? 'Paid: ' : 'New '}made-to-measure order ${order.order_number}`,
    body: `${order.customer_name} · ${order.garment_name}${isDesign && order.assigned_tailor_name ? ` (${order.assigned_tailor_name}'s design)` : ''} · $${Number(order.price).toFixed(2)}${paid ? ' paid by card' : ''}`,
    url: '/Admin?tab=custom_orders'
  });
  if (isDesign) {
    notify(order.assigned_tailor_id, {
      key: 'design_order', vars: { order: order.order_number, garment: order.garment_name, color: order.color, fabric: order.fabric_type },
      title: 'New order for your design',
      body: `${order.order_number} · ${order.garment_name} in ${order.color}, ${order.fabric_type}. Kamistor will confirm it before you start — don't cut yet.`,
      url: '/Atelier'
    });
  }
}

router.get('/my-orders', auth, async (req, res) => {
  try {
    const [orders] = await pool.query(
      'SELECT * FROM custom_orders WHERE customer_email = ? OR user_id = ? ORDER BY created_date DESC',
      [req.user.email, req.user.id]
    );
    // Internal production notes stay internal
    res.json(orders.map(parseCustomOrder).map(({ production_notes, assigned_tailor_id, ...o }) => ({
      ...o,
      history: o.history.map(({ note, ...h }) => h)
    })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Public tracking by order number - progress only, no personal details
router.get('/track/:orderNumber', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM custom_orders WHERE UPPER(order_number) = ?',
      [String(req.params.orderNumber).trim().toUpperCase()]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const o = parseCustomOrder(rows[0]);
    res.json({
      order_number: o.order_number,
      created_date: o.created_date,
      garment_name: o.garment_name,
      fabric_type: o.fabric_type,
      color: o.color,
      status: o.status,
      due_date: o.due_date,
      carrier: o.carrier,
      tracking_number: o.tracking_number,
      shipped_date: o.shipped_date,
      delivered_date: o.delivered_date,
      history: o.history.map(h => ({ status: h.status, at: h.at }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Tailor ----------

// The signed-in tailor's work queue
router.get('/assigned', requireRole('tailor', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM custom_orders WHERE assigned_tailor_id = ?
         -- a card payment that was started but not finished is not an order yet
         AND NOT (COALESCE(payment_reference, '') LIKE 'cs\\_%' AND COALESCE(payment_status, 'pending') <> 'paid')
       ORDER BY array_position(ARRAY['ready_to_ship', 'assigned', 'cutting', 'stitching', 'finishing', 'quality_check']::text[], status::text) IS NULL,
                due_date IS NULL, due_date ASC, created_date ASC`,
      [req.user.id]
    );
    res.json(rows.map(parseCustomOrder).map(forTailor));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// The signed-in tailor's garments made, pay per month and payments received
router.get('/earnings', requireRole('tailor', 'admin'), async (req, res) => {
  try {
    res.json(await tailorSummary(req.user.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Move an order to its next stage. Tailors: only their own orders and only the next workroom
// stage. Admin: any stage (e.g. QC rework back to stitching, cancel, ship).
router.put('/:id/status', requireRole('tailor', 'admin'), async (req, res) => {
  try {
    const { status, note } = req.body;
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Unknown status' });
    }
    const order = await loadOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (req.user.role === 'tailor') {
      if (order.assigned_tailor_id !== req.user.id) {
        return res.status(403).json({ error: 'This order is not assigned to you' });
      }
      if (!(TAILOR_TRANSITIONS[order.status] || []).includes(status)) {
        return res.status(400).json({ error: `Can't move from ${order.status} to ${status}` });
      }
    } else if (['assigned', 'cutting', 'stitching', 'finishing'].includes(status) && !order.assigned_tailor_id) {
      return res.status(400).json({ error: 'Assign a tailor before moving the order into production' });
    } else if (['confirmed', 'assigned', 'cutting', 'stitching', 'finishing'].includes(status) && awaitingCardPayment(order)) {
      return res.status(409).json({ error: 'The customer has not finished paying by card yet. If they paid another way, set Payment to "paid" first.' });
    }

    const extra = [];
    const values = [status, appendHistory(order, historyEntry(status, req, note))];

    // Finished: photos of the garment go to Kamistor for quality check
    const photos = Array.isArray(req.body.photos)
      ? req.body.photos.filter(p => typeof p === 'string' && /^https?:\/\//.test(p)).slice(0, MAX_PHOTOS)
      : [];
    if (status === 'quality_check' && req.user.role === 'tailor') {
      if (photos.length === 0) {
        return res.status(400).json({ error: 'Add at least one photo of the finished garment' });
      }
      // Fit Promise: the finished garment's key measurements, compared with the order at quality check
      const fm = req.body.finished_measurements || {};
      const finished = Object.fromEntries(QC_MEASUREMENTS.map(k => [k, Number(fm[k])]).filter(([, v]) => v > 0 && v < 400));
      if (Object.keys(finished).length < QC_MEASUREMENTS.length) {
        return res.status(400).json({ error: 'Measure the finished kameez length, chest and sleeve' });
      }
      extra.push('finished_photos = ?', 'finished_measurements = ?');
      values.push(JSON.stringify(photos), JSON.stringify(finished));
    }

    // Shipping needs a carrier and tracking number so the customer can follow the parcel
    if (status === 'shipped') {
      const carrier = String(req.body.carrier || order.carrier || '').trim().slice(0, 100);
      const tracking = String(req.body.tracking_number || order.tracking_number || '').trim().slice(0, 100);
      if (req.user.role === 'tailor' && (!carrier || !tracking)) {
        return res.status(400).json({ error: 'Enter the carrier and tracking number' });
      }
      extra.push('carrier = ?', 'tracking_number = ?', 'shipped_date = COALESCE(shipped_date, NOW())');
      values.push(carrier || null, tracking || null);
    }
    const startsNow = status === 'assigned' && WAITING.includes(order.status) && order.assigned_tailor_id && req.user.role === 'admin';
    if (startsNow) {
      const [garments] = await pool.query('SELECT production_time_days FROM custom_products WHERE id = ?', [order.custom_product_id]);
      const days = Number(garments[0]?.production_time_days) || 14;
      extra.push('assigned_date = COALESCE(assigned_date, NOW())', `due_date = COALESCE(due_date, CURRENT_DATE + ${Math.min(120, Math.max(1, days))})`);
    }
    if (status === 'delivered') extra.push('delivered_date = COALESCE(delivered_date, NOW())');
    // Approved at quality check: the tailor's work is done and counts towards this month's pay
    if (['ready_to_ship', 'shipped', 'delivered'].includes(status)) extra.push('completed_date = COALESCE(completed_date, NOW())');

    await pool.query(
      `UPDATE custom_orders SET status = ?, history = ?${extra.length ? ', ' + extra.join(', ') : ''}, updated_date = NOW() WHERE id = ?`,
      [...values, order.id]
    );
    const updated = await loadOrder(order.id);
    email.customOrderUpdate(updated);

    const garment = updated.garment_name || 'Garment';
    if (startsNow) {
      notify(updated.assigned_tailor_id, {
        key: 'start', vars: { order: updated.order_number, garment, customer: updated.customer_name, due: updated.due_date ? String(updated.due_date).slice(0, 10) : '' },
        title: 'Confirmed — you can start',
        body: `${updated.order_number} · ${garment} for ${updated.customer_name}${updated.due_date ? ` · due ${String(updated.due_date).slice(0, 10)}` : ''}`,
        url: '/Atelier'
      });
    }
    if (req.user.role === 'tailor') {
      if (status === 'quality_check') {
        notifyAdmins({ title: 'Ready for quality check', body: `${updated.order_number} · ${garment} by ${updated.assigned_tailor_name}`, url: '/Admin?tab=custom_orders' });
      } else if (status === 'shipped') {
        notifyAdmins({ title: 'Shipped by tailor', body: `${updated.order_number} · ${updated.carrier} ${updated.tracking_number}`, url: '/Admin?tab=custom_orders' });
      }
    } else if (status === 'cancelled' && updated.assigned_tailor_id && order.status !== 'cancelled') {
      notify(updated.assigned_tailor_id, { key: 'cancelled', vars: { order: updated.order_number, garment }, title: 'Order cancelled', body: `${updated.order_number} · ${garment} was cancelled. Please don't work on it.`, url: '/Atelier' });
    } else if (updated.assigned_tailor_id && order.status === 'quality_check') {
      if (status === 'ready_to_ship') {
        notify(updated.assigned_tailor_id, {
          key: 'approved_ship', vars: { order: updated.order_number, garment, customer: updated.customer_name },
          title: 'Approved — please ship',
          body: `${updated.order_number} · ${garment} passed quality check. Post it to ${updated.customer_name}.`,
          url: '/Atelier'
        });
      } else if (['cutting', 'stitching', 'finishing'].includes(status)) {
        notify(updated.assigned_tailor_id, {
          key: 'changes', vars: { order: updated.order_number, garment, note: note || '' },
          title: 'Changes needed',
          body: `${updated.order_number} · ${garment}${note ? `: ${note}` : ' needs more work.'}`,
          url: '/Atelier'
        });
      }
    }
    res.json(req.user.role === 'tailor' ? forTailor(updated) : updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Production notes (tailor on own order, or admin)
router.put('/:id/notes', requireRole('tailor', 'admin'), async (req, res) => {
  try {
    const order = await loadOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (req.user.role === 'tailor' && order.assigned_tailor_id !== req.user.id) {
      return res.status(403).json({ error: 'This order is not assigned to you' });
    }
    await pool.query('UPDATE custom_orders SET production_notes = ?, updated_date = NOW() WHERE id = ?',
      [String(req.body.production_notes || '').slice(0, 5000), order.id]);
    res.json({ message: 'Notes saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Admin ----------

router.get('/', admin, async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM custom_orders ORDER BY created_date DESC');
    res.json(orders.map(parseCustomOrder));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Assign (or reassign) a tailor and due date
router.put('/:id/assign', admin, async (req, res) => {
  try {
    const { tailor_id, due_date, tailor_fee } = req.body;
    const order = await loadOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (['shipped', 'delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({ error: `Order is already ${order.status}` });
    }
    if (awaitingCardPayment(order)) {
      return res.status(409).json({ error: 'The customer has not finished paying by card yet. If they paid another way, set Payment to "paid" first.' });
    }
    const [tailors] = await pool.query(
      "SELECT id, full_name FROM users WHERE id = ? AND role IN ('tailor', 'admin') AND is_active = TRUE",
      [tailor_id]
    );
    if (tailors.length === 0) {
      return res.status(400).json({ error: 'Choose an active tailor' });
    }
    const tailor = tailors[0];
    // Orders not yet in production move to "assigned"; reassigning mid-production keeps the stage
    const status = ['pending', 'confirmed', 'assigned'].includes(order.status) ? 'assigned' : order.status;
    const entry = historyEntry(status, req, `Assigned to ${tailor.full_name}`);

    // Tailor pay for this garment: what admin enters, else the garment's standard tailor fee
    let fee = tailor_fee !== undefined && tailor_fee !== '' && tailor_fee !== null ? Number(tailor_fee) : null;
    if (fee === null) {
      const [garments] = await pool.query('SELECT tailor_fee FROM custom_products WHERE id = ?', [order.custom_product_id]);
      fee = order.tailor_fee ?? (Number(garments[0]?.tailor_fee) || 0);
    }
    if (!(fee >= 0)) return res.status(400).json({ error: 'Tailor pay must be 0 or more' });

    await pool.query(
      `UPDATE custom_orders SET assigned_tailor_id = ?, assigned_tailor_name = ?, assigned_date = NOW(), due_date = ?,
         tailor_fee = ?, status = ?, history = ?, updated_date = NOW() WHERE id = ?`,
      [tailor.id, tailor.full_name, due_date || null, fee, status, appendHistory(order, entry), order.id]
    );
    if (tailor.id !== order.assigned_tailor_id) {
      notify(tailor.id, {
        key: 'new_order', vars: { order: order.order_number, garment: order.garment_name || 'Garment', customer: order.customer_name, due: due_date || '', fee },
        title: 'New order for you',
        body: `${order.order_number} · ${order.garment_name || 'Garment'} for ${order.customer_name}${due_date ? ` · due ${due_date}` : ''}${fee ? ` · pay $${fee.toFixed(2)}` : ''}`,
        url: '/Atelier'
      });
    }
    res.json(await loadOrder(order.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin edits: price adjustment, payment status, shipping details, notes
router.put('/:id', admin, async (req, res) => {
  try {
    const order = await loadOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const fields = ['price', 'payment_status', 'carrier', 'tracking_number', 'production_notes', 'due_date', 'tailor_fee'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        values.push(req.body[f] === '' ? null : req.body[f]);
      }
    }
    // Backwards compatible with the old admin screen, which sent { status } here
    if (req.body.status && STATUSES.includes(req.body.status) && req.body.status !== order.status) {
      updates.push('status = ?', 'history = ?');
      values.push(req.body.status, appendHistory(order, historyEntry(req.body.status, req)));
      if (req.body.status === 'shipped') updates.push('shipped_date = COALESCE(shipped_date, NOW())');
      if (req.body.status === 'delivered') updates.push('delivered_date = COALESCE(delivered_date, NOW())');
      if (['ready_to_ship', 'shipped', 'delivered'].includes(req.body.status)) updates.push('completed_date = COALESCE(completed_date, NOW())');
    }
    if (updates.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }
    await pool.query(`UPDATE custom_orders SET ${updates.join(', ')}, updated_date = NOW() WHERE id = ?`, [...values, order.id]);
    // Marked paid by hand after an unfinished card payment: the design's tailor hasn't heard about it yet
    if (req.body.payment_status === 'paid' && awaitingCardPayment(order) && order.status === 'pending') {
      await announceCustomOrder(order.id, { paid: true });
    }
    res.json(await loadOrder(order.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Single order: admin, the customer who placed it, or the assigned tailor (tailor view)
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await loadOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Custom order not found' });
    }
    const [users] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
    const role = users[0]?.role;
    if (role === 'admin') return res.json(order);
    if (role === 'tailor' && order.assigned_tailor_id === req.user.id) return res.json(forTailor(order));
    if (order.customer_email === req.user.email || order.user_id === req.user.id) {
      const { production_notes, assigned_tailor_id, ...rest } = order;
      return res.json({ ...rest, history: rest.history.map(({ note, ...h }) => h) });
    }
    res.status(403).json({ error: 'Not allowed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM custom_orders WHERE id = ?', [req.params.id]);
    res.json({ message: 'Custom order deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
module.exports.announceCustomOrder = announceCustomOrder;
