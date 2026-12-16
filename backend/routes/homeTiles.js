// The round category photos on the home page ("Shop by category"), managed from Admin -> Homepage.
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');

const text = (v, max) => String(v ?? '').trim().slice(0, max);

// Links must stay inside the site; photos must be web images or our own uploads
const cleanLink = (v) => {
  const link = text(v, 255);
  return /^\/(?!\/)[\w\-/?=&.%]*$/.test(link) ? link : null;
};
const cleanImage = (v) => {
  const url = text(v, 1000);
  return /^(https?:\/\/|\/uploads\/)[^\s"'<>]+$/i.test(url) ? url : null;
};

function readTile(body, partial = false) {
  const out = {};
  const errors = [];
  if (!partial || body.name !== undefined) {
    out.name = text(body.name, 80);
    if (!out.name) errors.push('Give the circle a name');
  }
  if (!partial || body.link !== undefined) {
    out.link = cleanLink(body.link);
    if (!out.link) errors.push('The link must be a page on this site, starting with /');
  }
  if (!partial || body.image !== undefined) {
    out.image = cleanImage(body.image);
    if (!out.image) errors.push('Upload a photo or paste an image link (https://…)');
  }
  if (body.alt !== undefined) out.alt = text(body.alt, 200) || null;
  if (body.is_active !== undefined) out.is_active = Boolean(body.is_active);
  return { out, errors };
}

// Public: the circles shown on the home page
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, link, image, alt FROM home_tiles WHERE is_active = TRUE ORDER BY position, created_date');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: every circle, including hidden ones
router.get('/all', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM home_tiles ORDER BY position, created_date');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', admin, async (req, res) => {
  try {
    const { out, errors } = readTile(req.body || {});
    if (errors.length) return res.status(400).json({ error: errors[0] });
    const [[last]] = await pool.query('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM home_tiles');
    const id = uuidv4();
    await pool.query(
      'INSERT INTO home_tiles (id, position, name, link, image, alt, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, last.next, out.name, out.link, out.image, out.alt ?? null, out.is_active ?? true]
    );
    res.json({ id, message: 'Circle added' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// New order: { ids: [...] } top to bottom
router.put('/order', admin, async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).slice(0, 50) : [];
    if (!ids.length) return res.status(400).json({ error: 'Nothing to reorder' });
    await pool.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) {
        await tx.query('UPDATE home_tiles SET position = ?, updated_date = NOW() WHERE id = ?', [i, id]);
      }
    });
    res.json({ message: 'Order saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', admin, async (req, res) => {
  try {
    const { out, errors } = readTile(req.body || {}, true);
    if (errors.length) return res.status(400).json({ error: errors[0] });
    const keys = Object.keys(out);
    if (!keys.length) return res.status(400).json({ error: 'Nothing to update' });
    const [result] = await pool.query(
      `UPDATE home_tiles SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_date = NOW() WHERE id = ?`,
      [...keys.map(k => out[k]), req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Circle not found' });
    res.json({ message: 'Saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM home_tiles WHERE id = ?', [req.params.id]);
    res.json({ message: 'Circle removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
