const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Public key the browser needs to subscribe to push
router.get('/push-key', (req, res) => {
  res.json({ key: process.env.VAPID_PUBLIC_KEY || null });
});

// Save this device for push notifications
router.post('/push', auth, async (req, res) => {
  try {
    const { endpoint, keys } = req.body || {};
    if (!endpoint || !/^https:\/\//.test(endpoint) || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ error: 'Invalid push subscription' });
    }
    await pool.query(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [uuidv4(), req.user.id, endpoint, keys.p256dh, keys.auth]
    );
    res.json({ message: 'Notifications on' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/push', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?', [req.body?.endpoint, req.user.id]);
    res.json({ message: 'Notifications off' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// My latest notifications + unread count
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, created_date, title, body, url, read_at FROM notifications WHERE user_id = ? ORDER BY created_date DESC LIMIT 50',
      [req.user.id]
    );
    const [[{ unread }]] = await pool.query(
      'SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND read_at IS NULL',
      [req.user.id]
    );
    res.json({ items: rows, unread: Number(unread) || 0 });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/read', auth, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET read_at = NOW() WHERE user_id = ? AND read_at IS NULL', [req.user.id]);
    res.json({ message: 'All read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
