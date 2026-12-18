const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const requireRole = require('../middleware/roles');
const { parseJson } = require('../utils/json');
const { notify, notifyAdmins } = require('../utils/notify');

// Made-to-measure garment catalog. Customers read it on the Custom Made page.
// Two kinds of garment:
//   - Kamistor's own (tailor_id NULL): admin manages them and assigns a tailor to each order.
//   - Tailor designs (tailor_id set): an approved tailor adds them from the Atelier, Kamistor
//     reviews them and sets the customer price, and every order for one goes to that tailor.

// Garment types a tailor can choose for a design (Kamistor's own garments may use any style)
const DESIGN_STYLES = [
  'shalwar_kameez', 'perahan_tunban', 'kurta', 'waistcoat', 'sherwani', 'kameez',
  'frock', 'anarkali', 'lehenga', 'gharara', 'abaya', 'kids_shalwar_kameez', 'kids_frock', 'other'
];
const MAX_DESIGNS = 50;
const MAX_PHOTOS = 8;
const OPEN_ORDER = "status NOT IN ('shipped', 'delivered', 'cancelled')";

const parseCustomProduct = (p) => ({
  ...p,
  base_price: Number(p.base_price) || 0,
  tailor_fee: Number(p.tailor_fee) || 0,
  production_time_days: Number(p.production_time_days) || 14,
  is_active: Boolean(p.is_active),
  approval_status: p.approval_status || 'approved',
  images: parseJson(p.images, null) || (p.image ? [p.image] : []),
  available_fabrics: parseJson(p.available_fabrics, []),
  available_colors: parseJson(p.available_colors, []),
  customization_options: parseJson(p.customization_options, {}),
  is_tailor_design: Boolean(p.tailor_id)
});

// What shoppers see: no tailor pay, review notes or internal ids
const forShop = ({ tailor_fee, review_note, created_by, tailor_id, approval_status, open_orders, total_orders, tailor_email, ...p }) => p;

// The public name of the tailor behind a design: their workshop name if they gave one, else first name
const MAKER_SQL = `
  COALESCE(
    (SELECT NULLIF(TRIM(a.business_name), '') FROM partner_applications a
      WHERE a.user_id = p.tailor_id AND a.status = 'approved' ORDER BY a.reviewed_date DESC NULLS LAST LIMIT 1),
    SPLIT_PART(u.full_name, ' ', 1)
  ) AS maker_name`;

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

const clean = (v, max) => String(v ?? '').trim().slice(0, max);
const isPhotoUrl = (u) => typeof u === 'string' && u.length < 1000 && (/^https?:\/\//.test(u) || u.startsWith('/uploads/'));
const money = (v) => Math.round(Number(v) * 100) / 100;
const bad = (message) => Object.assign(new Error(message), { status: 400 });

// Checks a tailor's design form and returns clean values (throws a 400 with a plain message)
const readDesign = (body) => {
  const name = clean(body.name, 120);
  if (name.length < 3) throw bad('Give the design a name');
  const style = DESIGN_STYLES.includes(body.style) ? body.style : null;
  if (!style) throw bad('Choose what kind of garment it is');
  const description = clean(body.description, 2000);
  if (description.length < 20) throw bad('Describe the design in a sentence or two (at least 20 characters)');

  const images = (Array.isArray(body.images) ? body.images : []).filter(isPhotoUrl).slice(0, MAX_PHOTOS);
  if (images.length === 0) throw bad('Add at least one photo of the design');

  const fabrics = (Array.isArray(body.available_fabrics) ? body.available_fabrics : [])
    .map(f => ({
      fabric: clean(f?.fabric, 60),
      additional_cost: money(f?.additional_cost || 0),
      description: clean(f?.description, 200) || undefined,
      image: isPhotoUrl(f?.image) ? f.image : undefined
    }))
    .filter(f => f.fabric);
  if (fabrics.length === 0) throw bad('Add at least one fabric you can make it in');
  if (fabrics.length > 12) throw bad('Up to 12 fabrics per design');
  if (fabrics.some(f => !(f.additional_cost >= 0 && f.additional_cost <= 1000))) throw bad('Fabric extra cost must be between $0 and $1000');
  if (new Set(fabrics.map(f => f.fabric.toLowerCase())).size !== fabrics.length) throw bad('Each fabric should be listed once');

  const colors = (Array.isArray(body.available_colors) ? body.available_colors : [])
    .map(c => ({ name: clean(c?.name, 40), hex: /^#[0-9a-f]{6}$/i.test(c?.hex || '') ? c.hex.toUpperCase() : null }))
    .filter(c => c.name);
  if (colors.length === 0) throw bad('Add at least one colour');
  if (colors.length > 24) throw bad('Up to 24 colours per design');
  if (new Set(colors.map(c => c.name.toLowerCase())).size !== colors.length) throw bad('Each colour should be listed once');

  const tailor_fee = money(body.tailor_fee);
  if (!(tailor_fee > 0 && tailor_fee <= 5000)) throw bad('Enter what you want to be paid for this design (more than $0)');
  const days = parseInt(body.production_time_days, 10);
  if (!(days >= 2 && days <= 90)) throw bad('Days to make it must be between 2 and 90');

  const opts = body.customization_options || {};
  const embroidery_available = Boolean(opts.embroidery_available);
  const embroidery_cost = embroidery_available ? money(opts.embroidery_cost || 0) : 0;
  if (!(embroidery_cost >= 0 && embroidery_cost <= 500)) throw bad('Embroidery extra must be between $0 and $500');

  return {
    name, style, description, images, image: images[0],
    available_fabrics: JSON.stringify(fabrics),
    available_colors: JSON.stringify(colors),
    customization_options: JSON.stringify({ embroidery_available, embroidery_cost }),
    tailor_fee, production_time_days: days
  };
};

// ---------- Tailor: my designs (must come before /:id) ----------

const tailorOnly = requireRole('tailor');

router.get('/mine', tailorOnly, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
         (SELECT COUNT(*) FROM custom_orders o WHERE o.custom_product_id = p.id AND o.${OPEN_ORDER})::int AS open_orders,
         (SELECT COUNT(*) FROM custom_orders o WHERE o.custom_product_id = p.id AND o.status <> 'cancelled')::int AS total_orders
       FROM custom_products p WHERE p.tailor_id = ? ORDER BY p.created_date DESC`,
      [req.user.id]
    );
    res.json({ designs: rows.map(parseCustomProduct), styles: DESIGN_STYLES, max_photos: MAX_PHOTOS });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const loadOwn = async (req) => {
  const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [req.params.id]);
  const design = rows[0];
  if (!design || design.tailor_id !== req.user.id) throw Object.assign(new Error('Design not found'), { status: 404 });
  return design;
};

router.post('/mine', tailorOnly, async (req, res) => {
  try {
    const d = readDesign(req.body);
    const [[{ n }]] = await pool.query('SELECT COUNT(*)::int AS n FROM custom_products WHERE tailor_id = ?', [req.user.id]);
    if (n >= MAX_DESIGNS) return res.status(400).json({ error: `You can have up to ${MAX_DESIGNS} designs` });
    const id = uuidv4();
    await pool.query(
      `INSERT INTO custom_products (id, name, style, description, base_price, tailor_fee, image, images, available_fabrics,
         available_colors, customization_options, production_time_days, is_active, sort_order, created_by,
         tailor_id, approval_status)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, TRUE, 100, ?, ?, 'pending')`,
      [id, d.name, d.style, d.description, d.tailor_fee, d.image, JSON.stringify(d.images), d.available_fabrics,
        d.available_colors, d.customization_options, d.production_time_days, req.user.email, req.user.id]
    );
    notifyAdmins({ title: 'New tailor design to review', body: `${d.name} · tailor asks $${d.tailor_fee.toFixed(2)}`, url: '/Admin?tab=custom_products' });
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [id]);
    res.json(parseCustomProduct(rows[0]));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Any change to a design goes back to Kamistor for review before shoppers see it again
router.put('/mine/:id', tailorOnly, async (req, res) => {
  try {
    const design = await loadOwn(req);
    const d = readDesign(req.body);
    await pool.query(
      `UPDATE custom_products SET name = ?, style = ?, description = ?, tailor_fee = ?, image = ?, images = ?,
         available_fabrics = ?, available_colors = ?, customization_options = ?, production_time_days = ?,
         approval_status = 'pending', review_note = NULL, updated_date = NOW()
       WHERE id = ?`,
      [d.name, d.style, d.description, d.tailor_fee, d.image, JSON.stringify(d.images), d.available_fabrics,
        d.available_colors, d.customization_options, d.production_time_days, design.id]
    );
    notifyAdmins({ title: 'Tailor design changed — review it', body: `${d.name} · tailor asks $${d.tailor_fee.toFixed(2)}`, url: '/Admin?tab=custom_products' });
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [design.id]);
    res.json(parseCustomProduct(rows[0]));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Pause or resume taking orders for a design (no review needed)
router.put('/mine/:id/active', tailorOnly, async (req, res) => {
  try {
    const design = await loadOwn(req);
    await pool.query('UPDATE custom_products SET is_active = ?, updated_date = NOW() WHERE id = ?', [Boolean(req.body.is_active), design.id]);
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [design.id]);
    res.json(parseCustomProduct(rows[0]));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

router.delete('/mine/:id', tailorOnly, async (req, res) => {
  try {
    const design = await loadOwn(req);
    const [[{ n }]] = await pool.query(`SELECT COUNT(*)::int AS n FROM custom_orders WHERE custom_product_id = ? AND ${OPEN_ORDER}`, [design.id]);
    if (n > 0) return res.status(409).json({ error: `This design has ${n} order${n === 1 ? '' : 's'} still in progress. Pause it instead, and delete it once they're sent.` });
    await pool.query('DELETE FROM custom_products WHERE id = ?', [design.id]);
    res.json({ message: 'Design deleted' });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

// ---------- Public ----------

// Public list: active, approved garments whose tailor (if any) is still active.
// Admin can pass ?all=1 to see everything, including designs waiting for review.
router.get('/', async (req, res, next) => {
  if (req.query.all) return admin[0](req, res, () => admin[1](req, res, next));
  next();
}, async (req, res) => {
  try {
    const where = req.query.all
      ? ''
      : `WHERE p.is_active = TRUE AND COALESCE(p.approval_status, 'approved') = 'approved'
           AND (p.tailor_id IS NULL OR (u.is_active = TRUE AND u.role = 'tailor'))`;
    const [products] = await pool.query(
      `SELECT p.*, ${MAKER_SQL}, u.email AS tailor_email,
         (SELECT COUNT(*) FROM custom_orders o WHERE o.custom_product_id = p.id AND o.${OPEN_ORDER})::int AS open_orders
       FROM custom_products p LEFT JOIN users u ON u.id = p.tailor_id
       ${where}
       ORDER BY ${req.query.all ? "CASE WHEN p.approval_status = 'pending' THEN 0 ELSE 1 END," : ''} p.sort_order ASC, p.created_date DESC`
    );
    const list = products.map(parseCustomProduct);
    res.json(req.query.all ? list : list.map(forShop));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, ${MAKER_SQL} FROM custom_products p LEFT JOIN users u ON u.id = p.tailor_id
       WHERE p.id = ? AND COALESCE(p.approval_status, 'approved') = 'approved'`,
      [req.params.id]
    );
    if (products.length === 0) {
      return res.status(404).json({ error: 'Garment not found' });
    }
    res.json(forShop(parseCustomProduct(products[0])));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Admin ----------

// Approve a tailor's design (setting the price shoppers pay) or send it back with a note
router.put('/:id/review', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [req.params.id]);
    const design = rows[0];
    if (!design || !design.tailor_id) return res.status(404).json({ error: 'Tailor design not found' });
    const note = clean(req.body.note, 1000) || null;

    if (req.body.decision === 'approve') {
      const price = money(req.body.base_price);
      const fee = Number(design.tailor_fee) || 0;
      if (!(price > 0)) return res.status(400).json({ error: 'Set the price customers pay' });
      if (price < fee) return res.status(400).json({ error: `The price can't be less than the tailor's pay ($${fee.toFixed(2)})` });
      await pool.query(
        `UPDATE custom_products SET approval_status = 'approved', base_price = ?, review_note = ?, updated_date = NOW() WHERE id = ?`,
        [price, note, design.id]
      );
      notify(design.tailor_id, {
        key: 'design_live', vars: { design: design.name, price, fee },
        title: 'Your design is live',
        body: `${design.name} is now on Kamistor. Customers pay from $${price.toFixed(2)}; you're paid $${fee.toFixed(2)} plus fabric and embroidery extras.`,
        url: '/Atelier?tab=designs'
      });
    } else if (req.body.decision === 'reject') {
      if (!note) return res.status(400).json({ error: 'Tell the tailor what to change' });
      await pool.query(
        `UPDATE custom_products SET approval_status = 'rejected', review_note = ?, updated_date = NOW() WHERE id = ?`,
        [note, design.id]
      );
      notify(design.tailor_id, { key: 'design_changes', vars: { design: design.name, note }, title: 'Changes needed on your design', body: `${design.name}: ${note}`, url: '/Atelier?tab=designs' });
    } else {
      return res.status(400).json({ error: 'Choose approve or reject' });
    }
    const [fresh] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [design.id]);
    res.json(parseCustomProduct(fresh[0]));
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
    // Keep the gallery in step when the main photo changes
    const [current] = await pool.query('SELECT image, images FROM custom_products WHERE id = ?', [req.params.id]);
    if (!current[0]) return res.status(404).json({ error: 'Garment not found' });
    let images = parseJson(current[0].images, null);
    if (p.image && images && images[0] !== p.image) images = [p.image, ...images.filter(u => u !== p.image)];
    await pool.query(
      `UPDATE custom_products SET name = ?, style = ?, description = ?, base_price = ?, tailor_fee = ?, image = ?, images = ?,
         available_fabrics = ?, available_colors = ?, customization_options = ?, production_time_days = ?, is_active = ?,
         sort_order = ?, updated_date = NOW()
       WHERE id = ?`,
      [p.name, p.style, p.description, p.base_price, p.tailor_fee, p.image, images ? JSON.stringify(images) : null,
        p.available_fabrics, p.available_colors, p.customization_options, p.production_time_days, p.is_active,
        p.sort_order, req.params.id]
    );
    const [rows] = await pool.query('SELECT * FROM custom_products WHERE id = ?', [req.params.id]);
    res.json(parseCustomProduct(rows[0]));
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
module.exports.DESIGN_STYLES = DESIGN_STYLES;
