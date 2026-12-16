const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const { stateCode } = require('../utils/tax');

// Get store settings
router.get('/store', async (req, res) => {
  try {
    const [settings] = await pool.query('SELECT * FROM store_settings LIMIT 1');
    res.json(settings.length > 0 ? settings[0] : null);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all store settings (list)
router.get('/store/list', async (req, res) => {
  try {
    const [settings] = await pool.query('SELECT * FROM store_settings');
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create or update store settings (admin only)
router.post('/store', admin, async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT id FROM store_settings LIMIT 1');
    
    if (existing.length > 0) {
      // Update
      const {
        store_name, store_email, store_phone, store_address, currency,
        tax_rate, free_shipping_threshold, shipping_cost, enable_reviews,
        enable_wishlist, maintenance_mode, order_notifications, email_notifications
      } = req.body;

      await pool.query(
        `UPDATE store_settings SET 
          store_name = ?, store_email = ?, store_phone = ?, store_address = ?,
          currency = ?, tax_rate = ?, free_shipping_threshold = ?, shipping_cost = ?,
          enable_reviews = ?, enable_wishlist = ?, maintenance_mode = ?,
          order_notifications = ?, email_notifications = ?, updated_date = NOW()
         WHERE id = ?`,
        [
          store_name, store_email, store_phone, store_address, currency,
          tax_rate, free_shipping_threshold, shipping_cost, enable_reviews,
          enable_wishlist, maintenance_mode, order_notifications, email_notifications,
          existing[0].id
        ]
      );
    } else {
      // Create
      const id = uuidv4();
      const {
        store_name, store_email, store_phone, store_address, currency,
        tax_rate, free_shipping_threshold, shipping_cost, enable_reviews,
        enable_wishlist, maintenance_mode, order_notifications, email_notifications
      } = req.body;

      await pool.query(
        `INSERT INTO store_settings (id, store_name, store_email, store_phone, store_address, currency, tax_rate, free_shipping_threshold, shipping_cost, enable_reviews, enable_wishlist, maintenance_mode, order_notifications, email_notifications)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, store_name, store_email, store_phone, store_address, currency,
          tax_rate, free_shipping_threshold, shipping_cost, enable_reviews,
          enable_wishlist, maintenance_mode, order_notifications, email_notifications
        ]
      );
    }

    res.json({ message: 'Store settings saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get admin access
router.get('/admin-access', admin, async (req, res) => {
  try {
    const [access] = await pool.query('SELECT * FROM admin_access LIMIT 1');
    res.json(access.length > 0 ? access[0] : null);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all admin access (list)
router.get('/admin-access/list', admin, async (req, res) => {
  try {
    const [access] = await pool.query('SELECT * FROM admin_access');
    res.json(access);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create or update admin access (admin only)
router.post('/admin-access', admin, async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT id FROM admin_access LIMIT 1');
    
    if (existing.length > 0) {
      // Update
      const { access_code } = req.body;
      await pool.query(
        'UPDATE admin_access SET access_code = ?, updated_date = NOW() WHERE id = ?',
        [access_code, existing[0].id]
      );
    } else {
      // Create
      const id = uuidv4();
      const { access_code } = req.body;
      await pool.query(
        'INSERT INTO admin_access (id, access_code) VALUES (?, ?)',
        [id, access_code]
      );
    }

    res.json({ message: 'Admin access code saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Sales tax rates (admin) ----------

router.get("/tax-rates", admin, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM tax_rates ORDER BY state, city NULLS FIRST");
    res.json(rows.map(r => ({ ...r, rate: Number(r.rate) })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/tax-rates", admin, async (req, res) => {
  try {
    const state = stateCode(req.body.state);
    const rate = Number(req.body.rate);
    const city = String(req.body.city || "").trim().slice(0, 100) || null;
    if (!state) return res.status(400).json({ error: "Enter a US state (e.g. CA)" });
    if (!(rate >= 0 && rate <= 20)) return res.status(400).json({ error: "Rate must be between 0 and 20%" });
    const [existing] = await pool.query("SELECT id FROM tax_rates WHERE state = ? AND COALESCE(LOWER(city), '') = LOWER(?)", [state, city || ""]);
    if (existing[0]) {
      await pool.query("UPDATE tax_rates SET rate = ?, note = ? WHERE id = ?", [rate, String(req.body.note || "").slice(0, 255) || null, existing[0].id]);
    } else {
      await pool.query("INSERT INTO tax_rates (id, state, city, rate, note) VALUES (?, ?, ?, ?, ?)", [uuidv4(), state, city, rate, String(req.body.note || "").slice(0, 255) || null]);
    }
    res.json({ message: "Saved" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/tax-rates/:id", admin, async (req, res) => {
  try {
    await pool.query("DELETE FROM tax_rates WHERE id = ?", [req.params.id]);
    res.json({ message: "Removed" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
