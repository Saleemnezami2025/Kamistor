const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// Get all referrals (admin)
router.get('/', admin, async (req, res) => {
  try {
    const [referrals] = await pool.query('SELECT * FROM referrals ORDER BY created_date DESC');
    res.json(referrals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user referrals
router.get('/my-referrals', auth, async (req, res) => {
  try {
    const [referrals] = await pool.query(
      'SELECT * FROM referrals WHERE referrer_email = ? ORDER BY created_date DESC',
      [req.user.email]
    );
    res.json(referrals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get referral codes
router.get('/codes', auth, async (req, res) => {
  try {
    const [codes] = await pool.query(
      'SELECT * FROM referral_codes WHERE user_email = ?',
      [req.user.email]
    );
    res.json(codes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Validate referral code
router.post('/validate', async (req, res) => {
  try {
    const { code } = req.body;
    
    const [codes] = await pool.query(
      'SELECT * FROM referral_codes WHERE code = ? AND is_active = TRUE',
      [code]
    );

    if (codes.length === 0) {
      return res.status(400).json({ error: 'Invalid referral code' });
    }

        const { code: refCode, user_full_name, user_email } = codes[0];
    // Only expose what checkout needs (the owner's email is used to block self-referral)
    res.json({ valid: true, code: { code: refCode, user_full_name, user_email } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Readable codes: no 0/O or 1/I lookalikes
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomPart = (n) => Array.from({ length: n }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

// Create (or return) the signed-in customer's referral code. One code per customer, generated here so
// it is always unique — e.g. many customers named Ahmad all get different codes.
router.post('/codes', auth, async (req, res) => {
  try {
    const { user_id, user_email, user_full_name } = req.body;
    const isAdmin = req.user.role === 'admin';
    const userId = isAdmin && user_id ? user_id : req.user.id;
    const userEmail = isAdmin && user_email ? user_email : req.user.email;

    const [existing] = await pool.query('SELECT id, code FROM referral_codes WHERE user_id = ? LIMIT 1', [userId]);
    if (existing.length > 0) {
      return res.json({ id: existing[0].id, code: existing[0].code, message: 'Referral code already exists' });
    }

    let fullName = user_full_name;
    if (!fullName) {
      const [users] = await pool.query('SELECT full_name FROM users WHERE id = ?', [userId]);
      fullName = users[0]?.full_name || '';
    }
    const namePart = (fullName.split(' ')[0] || 'KAM').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'KAM';

    for (let attempt = 0; attempt < 6; attempt++) {
      const id = uuidv4();
      const referralCode = `${namePart}${randomPart(4)}`;
      try {
        await pool.query(
          'INSERT INTO referral_codes (id, code, user_id, user_email, user_full_name, is_active, created_by) VALUES (?, ?, ?, ?, ?, TRUE, ?)',
          [id, referralCode, userId, userEmail, fullName, userEmail]
        );
        return res.json({ id, code: referralCode, message: 'Referral code created' });
      } catch (error) {
        if (error.code !== '23505') throw error; // 23505 = code already taken; try another
      }
    }
    res.status(500).json({ error: 'Could not create a unique referral code, please try again' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


