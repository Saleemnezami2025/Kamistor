const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { parseJson } = require('../utils/json');

// Made-to-measure garment catalog. Customers read it on the Custom Made page; admin manages it.

const parseCustomProduct = (p) => ({
  ...p,
  base_price: Number(p.base_price) || 0,
  tailor_fee: Number(p.tailor_fee) || 0,
  production_time_days: Number(p.production_time_days) || 14,
  is_active: Boolean(p.is_active),
  available_fabrics: parseJson(p.available_fabrics, []),
  available_colors: parseJson(p.available_colors, []),
  customization_options: parseJson(p.customization_options, {})
});

const withoutFee = ({ tailor_fee, ...p }) => p;

const readBody = (body) => ({
  name: String(body.name || '').trim(),
  style: String(body.style || '').trim() || 'shalwar_kameez',
  description: body.description || null,
  base_price: Number(body.base_price) || 0,
  tailor_fee: Math.max(0, Number(body.tailor_fee) || 0),
  image: body.image || null,
  available_fabrics: JSON.stringify(Array.isArray(body.available_fabrics) ? body.available_fabrics : []),
  available_colors: JSON.stringify(Array.isArray(body.available_colors) ? body.available_colors : []),
  customization_options: JSON.stringify(body.customization_options || {}),
  production_time_days: parseInt(body.production_time_days, 10) || 14,
  is_active: body.is_active === undefined ? true : Boolean(body.is_active),
  sort_order: parseInt(body.sort_order, 10) || 0
});

// Public list (active garments). Admin can pass ?all=1 to include inactive ones.
router.get('/', async (req, res, next) => {
  if (req.query.all) return admin[0](req, res, () => admin[1](req, res, next));
  next();
}, async (req, res) => {
  try {
    const where = req.query.all ? '' : 'WHERE is_active = TRUE';
    const [products] = await pool.query(`SELECT * FROM custom_products ${where} ORDER BY sort_order ASC, created_date DESC`);
    // Tailor pay is internal: only the admin list includes it
    res.json(products.map(parseCustomProduct).map(p => (req.query.all ? p : withoutFee(p))));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [products] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [req.params.id]);
    if (products.length === 0) {
      return res.status(404).json({ error: 'Garment not found' });
    }
    res.json(withoutFee(parseCustomProduct(products[0])));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', admin, async (req, res) => {
  try {
    const p = readBody(req.body);
    if (!p.name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const id = uuidv4();
    await pool.query(
      `INSERT INTO custom_products (id, name, style, description, base_price, tailor_fee, image, available_fabrics, available_colors,
         customization_options, production_time_days, is_active, sort_order, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, p.name, p.style, p.description, p.base_price, p.tailor_fee, p.image, p.available_fabrics, p.available_colors,
        p.customization_options, p.production_time_days, p.is_active, p.sort_order, req.user.email]
    );
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [id]);
    res.json(parseCustomProduct(rows[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', admin, async (req, res) => {
  try {
    const p = readBody(req.body);
    if (!p.name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    await pool.query(
      `UPDATE custom_products SET name = ?, style = ?, description = ?, base_price = ?, tailor_fee = ?, image = ?, available_fabrics = ?,
         available_colors = ?, customization_options = ?, production_time_days = ?, is_active = ?, sort_order = ?,
         updated_date = NOW()
       WHERE id = ?`,
      [p.name, p.style, p.description, p.base_price, p.tailor_fee, p.image, p.available_fabrics, p.available_colors,
        p.customization_options, p.production_time_days, p.is_active, p.sort_order, req.params.id]
    );
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [req.params.id]);
    res.json(rows[0] ? parseCustomProduct(rows[0]) : { message: 'Garment updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM custom_products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Garment deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
