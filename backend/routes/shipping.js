// Shipping zones and prices (Admin → Settings) and the shipping quote shown at checkout.
// The order total is always worked out again on the server with the same quote() — the price
// shown in the browser is never trusted.
const express = require('express');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const { quote, loadZones, saveZones, DEFAULT_ZONES, DEFAULT_ITEM_KG } = require('../utils/shipping');

const router = express.Router();

// Product weights for a cart: [{ product_id, quantity }] → [{ weight, quantity }]
async function cartWeights(items = []) {
  const list = (Array.isArray(items) ? items : []).slice(0, 100);
  const ids = [...new Set(list.map(i => String(i.product_id || '')).filter(Boolean))];
  const weights = new Map();
  if (ids.length) {
    const [rows] = await pool.query(`SELECT id, weight FROM products WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    rows.forEach(r => weights.set(String(r.id), r.weight));
  }
  return list.map(i => ({ weight: weights.get(String(i.product_id)), quantity: Math.min(Math.max(parseInt(i.quantity, 10) || 1, 1), 50) }));
}

// POST /api/shipping/quote { address: { country }, items: [{ product_id, quantity }], subtotal }
router.post('/quote', async (req, res) => {
  try {
    const { address = {}, items = [], subtotal = 0 } = req.body || {};
    res.json(await quote({ address, items: await cartWeights(items), subtotal: Number(subtotal) || 0 }));
  } catch (error) {
    console.error('Shipping quote error:', error.message);
    res.status(500).json({ error: "Couldn't work out shipping" });
  }
});

// Public: zone names, countries, prices and delivery days (for the shipping page and the cart)
router.get('/zones', async (req, res) => {
  const { zones, saved } = await loadZones();
  res.json({ zones: zones.filter(z => z.active), saved, default_item_kg: DEFAULT_ITEM_KG });
});

router.get('/admin/zones', auth, admin, async (req, res) => {
  const { zones, saved } = await loadZones();
  res.json({ zones, saved, defaults: DEFAULT_ZONES, default_item_kg: DEFAULT_ITEM_KG });
});

router.put('/admin/zones', auth, admin, async (req, res) => {
  try {
    const zones = await saveZones(req.body?.zones);
    // The cart's "free US shipping over $X" follows the United States zone
    const us = zones.find(z => z.active && z.countries.includes('US'));
    if (us && us.free_over !== null) {
      await pool.query('UPDATE store_settings SET free_shipping_threshold = ?', [us.free_over]).catch(() => {});
    }
    res.json({ zones, saved: true });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.status ? error.message : "Couldn't save shipping zones" });
  }
});

module.exports = router;
module.exports.cartWeights = cartWeights;
