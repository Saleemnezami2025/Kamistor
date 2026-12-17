const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const { parseJson } = require('../utils/json');

// Get product reviews
router.get('/product/:productId', async (req, res) => {
  try {
    const [reviews] = await pool.query(
      "SELECT * FROM reviews WHERE product_id = ? AND status = 'approved' ORDER BY created_date DESC",
      [req.params.productId]
    );
    
    const parsed = reviews.map(r => ({
      ...r,
      images: parseJson(r.images, [])
    }));

    res.json(parsed);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all reviews (admin only)
router.get('/', admin, async (req, res) => {
  try {
    const [reviews] = await pool.query('SELECT * FROM reviews ORDER BY created_date DESC');
    
    const parsed = reviews.map(r => ({
      ...r,
      images: parseJson(r.images, [])
    }));

    res.json(parsed);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create review
router.post('/', auth, async (req, res) => {
  try {
    const id = uuidv4();
    const {
      product_id, order_id, rating, title, content, images,
      fit_feedback, size_purchased
    } = req.body;

    const stars = Number(rating);
    if (!product_id) return res.status(400).json({ error: 'Choose the product you are reviewing' });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Choose a rating from 1 to 5 stars' });
    if (!String(content || '').trim()) return res.status(400).json({ error: 'Please write a few words about the product' });
    const [found] = await pool.query('SELECT id FROM products WHERE id = ?', [product_id]);
    if (!found.length) return res.status(404).json({ error: 'Product not found' });

    const [users] = await pool.query('SELECT full_name FROM users WHERE id = ?', [req.user.id]);
    const userName = users[0]?.full_name || req.user.email.split('@')[0];

    // Only mark as verified when the order really belongs to this user and contains the product
    let verified = false;
    if (order_id) {
      const [orders] = await pool.query(
        "SELECT items FROM orders WHERE id = ? AND LOWER(customer_email) = LOWER(?) AND payment_status = 'paid' AND status <> 'cancelled'",
        [order_id, req.user.email]
      );
      verified = orders.length > 0 && parseJson(orders[0].items, []).some(i => i.product_id === product_id);
    }

    await pool.query(
      `INSERT INTO reviews (id, product_id, order_id, user_email, user_name, rating, title, content, images, verified_purchase, status, fit_feedback, size_purchased, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        id, product_id, order_id || null, req.user.email, userName,
        rating, title, content,
        // Only photos uploaded to our own server, at most 5
        JSON.stringify((Array.isArray(images) ? images : []).filter(u => typeof u === 'string' && /\/uploads\/[\w.-]+\.(jpg|png|gif|webp)$/i.test(u)).slice(0, 5)),
        verified, fit_feedback, size_purchased, req.user.email
      ]
    );

    res.json({ id, message: 'Review submitted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update review (admin moderation only)
router.put('/:id', admin, async (req, res) => {
  try {
    const { status, admin_notes, helpful_count } = req.body;
    if (status && !['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Unknown review status' });
    }

    let query = 'UPDATE reviews SET updated_date = NOW()';
    const params = [];

    if (status) {
      query += ', status = ?';
      params.push(status);
    }
    if (admin_notes !== undefined) {
      query += ', admin_notes = ?';
      params.push(admin_notes);
    }
    if (helpful_count !== undefined) {
      query += ', helpful_count = ?';
      params.push(helpful_count);
    }

    query += ' WHERE id = ?';
    params.push(req.params.id);

    await pool.query(query, params);
    res.json({ message: 'Review updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Any signed-in customer can mark an approved review as helpful
router.post('/:id/helpful', auth, async (req, res) => {
  try {
    const [reviews] = await pool.query("SELECT id, helpful_count FROM reviews WHERE id = ? AND status = 'approved'", [req.params.id]);
    if (!reviews[0]) return res.status(404).json({ error: 'Review not found' });
    // One vote per person
    const [vote] = await pool.query(
      'INSERT INTO review_votes (review_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING review_id',
      [req.params.id, req.user.id]
    );
    if (!vote.rows?.length) return res.json({ helpful_count: Number(reviews[0].helpful_count) || 0, already_voted: true });
    const [result] = await pool.query(
      'UPDATE reviews SET helpful_count = COALESCE(helpful_count, 0) + 1 WHERE id = ? RETURNING helpful_count',
      [req.params.id]
    );
    res.json({ helpful_count: result.rows[0].helpful_count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete review (admin only)
router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM reviews WHERE id = ?', [req.params.id]);
    res.json({ message: 'Review deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


