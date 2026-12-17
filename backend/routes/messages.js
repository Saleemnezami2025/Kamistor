const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { notifyAdmins } = require('../utils/notify');
const emailService = require('../utils/email');
const crypto = require('crypto');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Contact form submission (public)
router.post('/contact', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Please provide your name, a valid email and a message' });
    }
    await pool.query(
      'INSERT INTO contact_messages (id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)',
      [uuidv4(), name.slice(0, 255), email.slice(0, 255), (subject || '').slice(0, 255), message.slice(0, 5000)]
    );
    notifyAdmins({ title: subject ? String(subject).slice(0, 80) : 'New contact message', body: `${name.slice(0, 60)} · ${email.slice(0, 80)}`, url: '/Admin?tab=customers' });
    res.json({ message: 'Message received' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Contact messages inbox (admin)
router.get('/contact', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM contact_messages ORDER BY created_date DESC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin inbox: mark a message read / unread
router.put('/contact/:id', admin, async (req, res) => {
  try {
    const [result] = await pool.query('UPDATE contact_messages SET is_read = ? WHERE id = ?', [req.body.is_read !== false, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Message not found' });
    res.json({ message: 'Saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/contact/:id', admin, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM contact_messages WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Message not found' });
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Newsletter signup (public) - idempotent so re-subscribing isn't an error
router.post('/newsletter', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email' });
    }
    const address = email.toLowerCase().slice(0, 255);
    await pool.query(
      'INSERT INTO newsletter_subscribers (id, email) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET is_active = TRUE',
      [uuidv4(), address]
    );
    // Signing up again after unsubscribing means they want the emails back
    await pool.query('DELETE FROM email_optouts WHERE email = ?', [address]);
    const [first] = await pool.query("INSERT INTO email_log (kind, ref, email) VALUES ('welcome', ?, ?) ON CONFLICT DO NOTHING RETURNING kind", [address, address]);
    if (first.rows?.length) emailService.welcome(address);
    res.json({ message: 'Subscribed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// "Email me when it's back" for a sold-out product or size
router.post('/stock-alert', async (req, res) => {
  try {
    const address = String(req.body?.email || '').trim().toLowerCase().slice(0, 255);
    if (!EMAIL_RE.test(address)) return res.status(400).json({ error: 'Please enter a valid email' });
    const [products] = await pool.query('SELECT id FROM products WHERE id = ?', [req.body?.product_id]);
    if (!products[0]) return res.status(404).json({ error: 'Product not found' });
    await pool.query(
      `INSERT INTO stock_alerts (id, product_id, size, email) VALUES (?, ?, ?, ?)
       ON CONFLICT (product_id, size, email) DO UPDATE SET notified_at = NULL`,
      [uuidv4(), products[0].id, String(req.body?.size || '').slice(0, 30), address]
    );
    res.json({ message: "We'll email you as soon as it's back." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// One-click unsubscribe from marketing emails (link is signed, so nobody can unsubscribe someone else)
router.get('/unsubscribe', async (req, res) => {
  try {
    const address = String(req.query.email || '').trim().toLowerCase();
    const expected = crypto.createHmac('sha256', process.env.JWT_SECRET || '').update(address).digest('hex').slice(0, 32);
    const given = String(req.query.sig || '');
    if (!address || given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
      return res.status(400).type('html').send('<p style="font-family:sans-serif">This unsubscribe link is not valid.</p>');
    }
    await pool.query('INSERT INTO email_optouts (email) VALUES (?) ON CONFLICT DO NOTHING', [address]);
    await pool.query('UPDATE newsletter_subscribers SET is_active = FALSE WHERE email = ?', [address]);
    res.type('html').send(`<!doctype html><meta name="viewport" content="width=device-width"><title>Unsubscribed</title>
<div style="font-family:Georgia,serif;max-width:480px;margin:80px auto;padding:0 20px;color:#2B1420;text-align:center">
<h1 style="font-weight:normal">You're unsubscribed</h1><p>We won't send you marketing emails any more. You'll still get emails about your own orders.</p>
<p><a href="/" style="color:#C2185B">Back to Kamistor</a></p></div>`);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Newsletter list (admin)
router.get('/newsletter', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM newsletter_subscribers ORDER BY created_date DESC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- "Report this listing" (INFORM Act: buyers must be able to report suspicious listings) ----------

const REPORT_REASONS = ["counterfeit", "stolen", "unsafe", "misleading", "prohibited", "other"];

router.post("/report-listing", async (req, res) => {
  try {
    const { product_id, reason, details, email } = req.body || {};
    if (!REPORT_REASONS.includes(reason)) return res.status(400).json({ error: "Choose a reason" });
    const [rows] = await pool.query("SELECT id, name, vendor_id FROM products WHERE id = ?", [product_id]);
    if (!rows[0]) return res.status(404).json({ error: "Product not found" });
    const reporter = String(email || "").trim().slice(0, 255);
    if (reporter && !EMAIL_RE.test(reporter)) return res.status(400).json({ error: "Enter a valid email or leave it blank" });
    await pool.query(
      "INSERT INTO listing_reports (id, product_id, vendor_id, reason, details, reporter_email) VALUES (?, ?, ?, ?, ?, ?)",
      [uuidv4(), rows[0].id, rows[0].vendor_id, reason, String(details || "").slice(0, 2000) || null, reporter || null]
    );
    notifyAdmins({ title: "Listing reported", body: `${rows[0].name}: ${reason}`, url: "/Admin?tab=sellers" });
    res.json({ message: "Thank you — we will look into it." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/listing-reports", admin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, p.name AS product_name, p.slug AS product_slug, v.store_name
       FROM listing_reports r LEFT JOIN products p ON p.id = r.product_id LEFT JOIN vendors v ON v.id = r.vendor_id
       ORDER BY (r.status = 'open') DESC, r.created_date DESC LIMIT 200`
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/listing-reports/:id/resolve", admin, async (req, res) => {
  try {
    await pool.query("UPDATE listing_reports SET status = 'resolved', resolved_note = ?, resolved_date = NOW() WHERE id = ?",
      [String(req.body?.note || "").slice(0, 1000) || null, req.params.id]);
    res.json({ message: "Resolved" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
