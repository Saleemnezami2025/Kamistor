const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Get user wishlist
router.get('/', auth, async (req, res) => {
  try {
    const [items] = await pool.query(
      'SELECT * FROM wishlist WHERE user_email = ? ORDER BY created_date DESC',
      [req.user.email]
    );
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to wishlist
router.post('/', auth, async (req, res) => {
  try {
    const { product_id } = req.body;
    
    // Check if already in wishlist
    const [existing] = await pool.query(
      'SELECT * FROM wishlist WHERE user_email = ? AND product_id = ?',
      [req.user.email, product_id]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: 'Product already in wishlist' });
    }

    const id = uuidv4();
    await pool.query(
      'INSERT INTO wishlist (id, product_id, user_email) VALUES (?, ?, ?)',
      [id, product_id, req.user.email]
    );

    res.json({ id, message: 'Added to wishlist' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from wishlist
router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM wishlist WHERE id = ? AND user_email = ?',
      [req.params.id, req.user.email]
    );
    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;




