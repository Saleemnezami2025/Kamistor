const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const admin = require('../middleware/admin');
const requireRole = require('../middleware/roles');
const { parseJson } = require('../utils/json');
const { sellerSummary } = require('../utils/earnings');
const { verificationOf } = require('./partners');
const email = require('../utils/email');
const { sealField, openField } = require('../utils/crypto');
const { informStatus, disclosure } = require('../utils/inform');

const seller = requireRole('vendor');
const PAYOUT_METHODS = ['bank_transfer', 'zelle', 'paypal', 'check'];
const clean = (v, max = 255) => String(v ?? '').trim().slice(0, max);

const myVendor = async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM vendors WHERE user_id = ?', [req.user.id]);
  if (!rows[0]) {
    res.status(404).json({ error: 'No shop found for this account' });
    return null;
  }
  return { ...rows[0], payout_details: openField(rows[0].payout_details) };
};

const docsOf = async (userId) => {
  const [docs] = await pool.query('SELECT doc_type, status FROM partner_documents WHERE user_id = ?', [userId]);
  return verificationOf('seller', docs);
};

const publicVendor = (v) => ({
  id: v.id,
  store_name: v.store_name,
  slug: v.slug,
  description: v.description,
  logo: v.logo,
  location: v.location,
  created_date: v.created_date
});

// ---------- Seller Centre ----------

router.get('/me', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    const { totals } = await sellerSummary(vendor);
    const [[counts]] = await pool.query(
      `SELECT COUNT(*) FILTER (WHERE approval_status = 'approved') AS live,
              COUNT(*) FILTER (WHERE approval_status = 'pending') AS pending,
              COUNT(*) FILTER (WHERE approval_status = 'rejected') AS rejected
       FROM products WHERE vendor_id = ?`,
      [vendor.id]
    );
    res.json({
      ...vendor,
      commission_rate: Number(vendor.commission_rate),
      totals,
      products: { live: Number(counts.live), pending: Number(counts.pending), rejected: Number(counts.rejected) },
      verification: await docsOf(req.user.id),
      inform: await informStatus(vendor)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Yearly confirmation that bank, tax ID and contact details are still correct (INFORM Act)
router.post('/me/certify', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    if (!vendor.payout_details || !vendor.contact_phone || !vendor.contact_email || !vendor.business_address) {
      return res.status(400).json({ error: 'Add your payout details, business address, phone and email first' });
    }
    await pool.query('UPDATE vendors SET info_certified_at = NOW() WHERE id = ?', [vendor.id]);
    res.json({ message: 'Thank you — your details are confirmed for the next 12 months' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/me', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    const b = req.body;
    const method = PAYOUT_METHODS.includes(b.payout_method) ? b.payout_method : vendor.payout_method;
    const keep = (field, max = 255) => (b[field] !== undefined ? clean(b[field], max) || null : vendor[field]);
    await pool.query(
      `UPDATE vendors SET store_name = ?, description = ?, logo = ?, location = ?, payout_method = ?, payout_details = ?,
         business_address = ?, contact_phone = ?, contact_email = ?
       WHERE id = ?`,
      [
        clean(b.store_name) || vendor.store_name,
        b.description !== undefined ? clean(b.description, 2000) : vendor.description,
        b.logo !== undefined ? clean(b.logo, 1000) || null : vendor.logo,
        b.location !== undefined ? clean(b.location) : vendor.location,
        method || null,
        // Bank details are always stored encrypted (myVendor returned them decrypted)
        sealField(b.payout_details !== undefined ? clean(b.payout_details, 1000) : vendor.payout_details),
        keep('business_address', 500), keep('contact_phone', 50), keep('contact_email'),
        vendor.id
      ]
    );
    res.json({ message: 'Saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Sales, monthly statements and payouts
router.get('/me/sales', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    const { lines, months, payouts, totals } = await sellerSummary(vendor);
    res.json({ lines, months, payouts, totals, commission_rate: Number(vendor.commission_rate) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Orders to pack: paid orders show the full delivery address; unpaid ones only the city
router.get('/me/orders', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    const { lines } = await sellerSummary(vendor);
    const ids = lines.map(l => l.order_id);
    const [orders] = ids.length
      ? await pool.query('SELECT id, customer_name, customer_phone, shipping_address FROM orders WHERE id IN (?)', [ids])
      : [[]];
    const byId = new Map(orders.map(o => [o.id, o]));
    res.json(lines.map(l => {
      const o = byId.get(l.order_id) || {};
      const address = parseJson(o.shipping_address, {});
      const canShip = ['to_ship', 'shipped', 'delivered'].includes(l.state);
      return {
        ...l,
        ship_to: canShip
          ? { name: o.customer_name, phone: o.customer_phone, ...address }
          : { city: address.city, state: address.state }
      };
    }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/me/orders/:orderId/ship', seller, async (req, res) => {
  try {
    const vendor = await myVendor(req, res);
    if (!vendor) return;
    const carrier = clean(req.body.carrier, 100);
    const tracking = clean(req.body.tracking_number, 100);
    if (!carrier || !tracking) return res.status(400).json({ error: 'Carrier and tracking number are required' });

    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.orderId]);
    const order = orders[0];
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.payment_status !== 'paid' || order.status === 'cancelled') {
      return res.status(400).json({ error: "Don't ship yet — this order isn't paid" });
    }
    const [result] = await pool.query(
      `UPDATE vendor_shipments SET status = 'shipped', carrier = ?, tracking_number = ?, shipped_date = COALESCE(shipped_date, NOW())
       WHERE order_id = ? AND vendor_id = ? AND status IN ('pending', 'shipped') RETURNING *`,
      [carrier, tracking, order.id, vendor.id]
    );
    const shipment = result.rows?.[0];
    if (!shipment) return res.status(404).json({ error: 'Nothing from your shop to ship on this order' });

    const items = parseJson(order.items, []);
    email.sellerShipped(order, shipment, vendor, items.filter(i => i.vendor_id === vendor.id));

    // Whole order shipped once every seller has shipped and Kamistor has no items of its own in it
    const [open] = await pool.query("SELECT id FROM vendor_shipments WHERE order_id = ? AND status = 'pending'", [order.id]);
    if (open.length === 0 && items.every(i => i.vendor_id) && !['shipped', 'delivered'].includes(order.status)) {
      await pool.query("UPDATE orders SET status = 'shipped', shipped_date = COALESCE(shipped_date, NOW()) WHERE id = ?", [order.id]);
    }
    res.json({ message: 'Marked as shipped' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Public shop page ----------

router.get('/store/:slug', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM vendors WHERE slug = ? AND is_active = TRUE', [req.params.slug]);
    if (!rows[0]) return res.status(404).json({ error: 'Shop not found' });
    // High-volume sellers' identity and contact details are shown to buyers (INFORM Act)
    const inform = await informStatus(rows[0]);
    let seller = null;
    if (inform.disclosure_required) {
      const [users] = await pool.query('SELECT full_name FROM users WHERE id = ?', [rows[0].user_id]);
      seller = disclosure(rows[0], users[0]);
    }
    res.json({ ...publicVendor(rows[0]), seller_disclosure: seller });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Admin ----------

router.get('/', admin, async (req, res) => {
  try {
    const [vendors] = await pool.query(
      `SELECT v.*, u.full_name, u.email, u.phone, u.username, u.is_active AS user_active,
         (SELECT COUNT(*) FROM products p WHERE p.vendor_id = v.id AND p.approval_status = 'approved') AS live_products,
         (SELECT COUNT(*) FROM products p WHERE p.vendor_id = v.id AND p.approval_status = 'pending') AS pending_products
       FROM vendors v JOIN users u ON u.id = v.user_id ORDER BY v.created_date DESC`
    );
    const result = [];
    for (const v of vendors) {
      const { totals } = await sellerSummary(v);
      result.push({
        ...v,
        payout_details: openField(v.payout_details),
        commission_rate: Number(v.commission_rate),
        live_products: Number(v.live_products),
        pending_products: Number(v.pending_products),
        totals,
        verification: await docsOf(v.user_id),
        inform: await informStatus(v)
      });
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/sales', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM vendors WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Seller not found' });
    res.json({ vendor: { ...rows[0], payout_details: openField(rows[0].payout_details), commission_rate: Number(rows[0].commission_rate) }, ...(await sellerSummary(rows[0])) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Commission, auto-approve and on/off switch (admin)
router.put('/:id', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM vendors WHERE id = ?', [req.params.id]);
    const v = rows[0];
    if (!v) return res.status(404).json({ error: 'Seller not found' });
    const rate = req.body.commission_rate !== undefined ? Number(req.body.commission_rate) : Number(v.commission_rate);
    if (!(rate >= 0 && rate <= 50)) return res.status(400).json({ error: 'Commission must be between 0% and 50%' });
    const active = req.body.is_active !== undefined ? Boolean(req.body.is_active) : v.is_active;
    await pool.query(
      'UPDATE vendors SET commission_rate = ?, auto_approve = ?, is_active = ? WHERE id = ?',
      [rate, req.body.auto_approve !== undefined ? Boolean(req.body.auto_approve) : v.auto_approve, active, v.id]
    );
    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [active, v.user_id]);
    res.json({ message: 'Saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
