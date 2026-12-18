// The round photos on the home page ("Shop by category"), managed from Admin -> Categories.
// A circle with category_id follows that category: its name (unless a homepage label is set), photo
// and web address come from the category, and it disappears when the category is hidden.
// Circles without category_id are special links (e.g. Made to Measure) with their own name, photo and link.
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

// Category pages live at /women, /women/suits, ...
const CATEGORY_LINK = `CASE WHEN c.parent_category IS NULL THEN '/' || c.slug ELSE '/' || c.parent_category || '/' || c.slug END`;
const TILE_SELECT = `
  SELECT t.id, t.position, t.is_active, t.alt, t.category_id,
         COALESCE(NULLIF(TRIM(t.name), ''), c.name) AS name,
         CASE WHEN t.category_id IS NULL THEN t.link ELSE ${CATEGORY_LINK} END AS link,
         CASE WHEN t.category_id IS NULL THEN t.image ELSE COALESCE(NULLIF(c.image, ''), t.image) END AS image,
         t.name AS label, c.name AS category_name, c.is_active AS category_active
    FROM home_tiles t LEFT JOIN categories c ON c.id = t.category_id`;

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
    const [rows] = await pool.query(`${TILE_SELECT}
      WHERE t.is_active = TRUE AND (t.category_id IS NULL OR c.is_active = TRUE)
      ORDER BY t.position, t.created_date`);
    // A circle needs a photo and a page to open
    res.json(rows.filter(r => r.image && r.link && r.name).map(({ id, name, link, image, alt }) => ({ id, name, link, image, alt })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: every circle, including hidden ones
router.get('/all', admin, async (req, res) => {
  try {
    // A category switched off the homepage is kept (hidden) so it comes back in the same place
    const [rows] = await pool.query(`${TILE_SELECT} WHERE t.category_id IS NULL OR t.is_active = TRUE ORDER BY t.position, t.created_date`);
    // Circles whose category was deleted are cleaned up here
    res.json(rows.filter(r => !r.category_id || r.category_name).map(r => ({ ...r, is_active: Boolean(r.is_active), from_category: Boolean(r.category_id) })));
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
    const [[tile]] = await pool.query('SELECT id, category_id FROM home_tiles WHERE id = ?', [req.params.id]);
    if (!tile) return res.status(404).json({ error: 'Circle not found' });
    const body = { ...(req.body || {}) };
    if (tile.category_id) {
      if (body.link !== undefined || body.image !== undefined) {
        return res.status(400).json({ error: "This circle follows its category — change the photo or address in the category" });
      }
      // An empty label means "use the category name"
      if (body.name !== undefined && !String(body.name).trim()) {
        delete body.name;
        await pool.query('UPDATE home_tiles SET name = NULL WHERE id = ?', [tile.id]);
      }
    }
    const { out, errors } = readTile(body, true);
    if (errors.length) return res.status(400).json({ error: errors[0] });
    const keys = Object.keys(out);
    if (!keys.length && tile.category_id) return res.json({ message: 'Saved' });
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
