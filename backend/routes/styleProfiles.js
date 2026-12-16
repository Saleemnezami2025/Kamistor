const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { parseJson } = require('../utils/json');

const parseProfile = (p) => ({
  ...p,
  colors: parseJson(p.colors, []),
  occasions: parseJson(p.occasions, [])
});

const pickEnum = (value, allowed) => (allowed.includes(value) ? value : null);

// Get the current user's style profile (empty list when none, matching the entity filter API)
router.get('/mine', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM style_profiles WHERE user_email = ? LIMIT 1', [req.user.email]);
    res.json(rows.map(parseProfile));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create or replace the current user's style profile
router.put('/mine', auth, async (req, res) => {
  try {
    const { gender, age, style, colors, fit, body_shape, size, occasions, profile_photo } = req.body;
    const values = [
      pickEnum(gender, ['women', 'men', 'kids']),
      age ? parseInt(age, 10) || null : null,
      pickEnum(style, ['casual', 'elegant', 'traditional', 'modern']),
      JSON.stringify(colors || []),
      pickEnum(fit, ['slim', 'regular', 'loose']),
      body_shape || null,
      size || null,
      JSON.stringify(occasions || []),
      profile_photo || null
    ];

    const [existing] = await pool.query('SELECT id FROM style_profiles WHERE user_email = ? LIMIT 1', [req.user.email]);
    let id;
    if (existing.length > 0) {
      id = existing[0].id;
      await pool.query(
        `UPDATE style_profiles SET gender = ?, age = ?, style = ?, colors = ?, fit = ?, body_shape = ?, size = ?,
           occasions = ?, profile_photo = ?, updated_date = NOW() WHERE id = ?`,
        [...values, id]
      );
    } else {
      id = uuidv4();
      await pool.query(
        `INSERT INTO style_profiles (gender, age, style, colors, fit, body_shape, size, occasions, profile_photo, id, user_email, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...values, id, req.user.email, req.user.email]
      );
    }

    const [rows] = await pool.query('SELECT * FROM style_profiles WHERE id = ?', [id]);
    res.json(parseProfile(rows[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
