const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Get user cart
router.get('/', auth, async (req, res) => {
  try {
    const [items] = await pool.query(
      'SELECT * FROM cart_items WHERE user_email = ?',
      [req.user.email]
    );
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to cart
router.post('/', auth, async (req, res) => {
  try {
    const { product_id, quantity, size, color } = req.body;
    
    // Check if item exists
    const [existing] = await pool.query(
      'SELECT * FROM cart_items WHERE user_email = ? AND product_id = ? AND size = ? AND color = ?',
      [req.user.email, product_id, size, color]
    );

    if (existing.length > 0) {
      // Update quantity
      await pool.query(
        'UPDATE cart_items SET quantity = quantity + ? WHERE id = ?',
        [quantity, existing[0].id]
      );
    } else {
      // Create new
      const id = uuidv4();
      await pool.query(
        'INSERT INTO cart_items (id, product_id, quantity, size, color, user_email) VALUES (?, ?, ?, ?, ?, ?)',
        [id, product_id, quantity, size, color, req.user.email]
      );
    }

    res.json({ message: 'Added to cart' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update cart item
router.put('/:id', auth, async (req, res) => {
  try {
    const { quantity } = req.body;
    await pool.query(
      'UPDATE cart_items SET quantity = ? WHERE id = ? AND user_email = ?',
      [quantity, req.params.id, req.user.email]
    );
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




