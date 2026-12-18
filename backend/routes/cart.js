const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Shopping bag. Signed-in shoppers' bags are stored here; guests keep theirs in the browser and
// check it with POST /validate. Only products shoppers can actually buy are counted: deleted,
// hidden (waiting for review / rejected) or paused-shop products drop out of the bag.

const MAX_QTY = 20;
const BUYABLE = `COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE)`;
const JOIN = 'JOIN products p ON p.id = c.product_id LEFT JOIN vendors v ON v.id = p.vendor_id';

const cleanQty = (q, fallback = 1) => {
  const n = Math.floor(Number(q));
  return Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(1, n)) : fallback;
};
const cleanText = (v, max) => (v === undefined || v === null || v === '' ? null : String(v).slice(0, max));

// Can this product be put in a bag right now?
async function buyable(productId) {
  const [rows] = await pool.query(
    `SELECT p.id, p.stock FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id WHERE p.id = ? AND ${BUYABLE}`,
    [String(productId || '')]
  );
  return rows[0] || null;
}

// Get the signed-in shopper's bag (items that can still be bought)
router.get('/', auth, async (req, res) => {
  try {
    // Items whose product was hidden or whose shop was paused are removed, so the count is always real
    await pool.query(
      `DELETE FROM cart_items c USING products p LEFT JOIN vendors v ON v.id = p.vendor_id
        WHERE c.product_id = p.id AND c.user_email = ? AND NOT (${BUYABLE})`,
      [req.user.email]
    );
    const [items] = await pool.query(
      `SELECT c.* FROM cart_items c ${JOIN} WHERE c.user_email = ? AND ${BUYABLE} ORDER BY c.created_date`,
      [req.user.email]
    );
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Guests: check the bag kept in the browser. Returns only the items that can still be bought,
// merged by product/size/colour, with sensible quantities.
router.post('/validate', async (req, res) => {
  try {
    const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 100);
    const ids = [...new Set(items.map(i => String(i?.product_id || '')).filter(Boolean))];
    if (!ids.length) return res.json({ items: [], removed: items.length });
    const [rows] = await pool.query(
      `SELECT p.id FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
        WHERE p.id IN (${ids.map(() => '?').join(',')}) AND ${BUYABLE}`,
      ids
    );
    const ok = new Set(rows.map(r => r.id));
    const merged = new Map();
    for (const i of items) {
      const id = String(i?.product_id || '');
      if (!ok.has(id)) continue;
      const size = cleanText(i.size, 20);
      const color = cleanText(i.color, 50);
      const key = `${id}|${size}|${color}`;
      const prev = merged.get(key);
      const qty = cleanQty((prev?.quantity || 0) + cleanQty(i.quantity));
      merged.set(key, { ...(prev || {}), id: prev?.id || String(i.id || `guest_${id}_${merged.size}`).slice(0, 80), product_id: id, size, color, quantity: qty, user_email: 'guest', created_date: prev?.created_date || i.created_date || null });
    }
    const clean = [...merged.values()];
    res.json({ items: clean, removed: items.length - clean.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to the bag (an existing line with the same size and colour goes up instead)
router.post('/', auth, async (req, res) => {
  try {
    const { product_id } = req.body;
    const quantity = cleanQty(req.body.quantity);
    const size = cleanText(req.body.size, 20);
    const color = cleanText(req.body.color, 50);
    if (!(await buyable(product_id))) {
      return res.status(400).json({ error: 'This product is no longer available' });
    }

    const [existing] = await pool.query(
      'SELECT * FROM cart_items WHERE user_email = ? AND product_id = ? AND size IS NOT DISTINCT FROM ? AND color IS NOT DISTINCT FROM ?',
      [req.user.email, product_id, size, color]
    );

    if (existing.length > 0) {
      await pool.query(
        'UPDATE cart_items SET quantity = LEAST(?, quantity + ?), updated_date = NOW() WHERE id = ?',
        [MAX_QTY, quantity, existing[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO cart_items (id, product_id, quantity, size, color, user_email) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv4(), product_id, quantity, size, color, req.user.email]
      );
    }

    res.json({ message: 'Added to cart' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Change a line's quantity (1–20; remove the line to go to 0)
router.put('/:id', auth, async (req, res) => {
  try {
    const n = Math.floor(Number(req.body.quantity));
    if (!(n >= 1)) return res.status(400).json({ error: 'Quantity must be at least 1' });
    const [result] = await pool.query(
      'UPDATE cart_items SET quantity = ?, updated_date = NOW() WHERE id = ? AND user_email = ?',
      [Math.min(MAX_QTY, n), req.params.id, req.user.email]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Item not found in your bag' });
    res.json({ message: 'Cart updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from cart
router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM cart_items WHERE id = ? AND user_email = ?',
      [req.params.id, req.user.email]
    );
    res.json({ message: 'Removed from cart' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear cart
router.delete('/', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM cart_items WHERE user_email = ?', [req.user.email]);
    res.json({ message: 'Cart cleared' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
