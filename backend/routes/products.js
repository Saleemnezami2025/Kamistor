const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const requireRole = require('../middleware/roles');
const { uploadImages, processUploadedFiles } = require('../config/multer');
const { notify, notifyAdmins } = require('../utils/notify');
const { uniqueProductSlug } = require('../utils/slug');
const { pingIndexNow } = require('../utils/indexnow');
// Product pages the engines should re-read (the product and its shop pages)
const productUrls = (p) => [`/products/${p.slug || p.id}`, p.category ? `/${p.category}` : null, p.category && p.subcategory ? `/${p.category}/${p.subcategory}` : null];

// Safe JSON parser - handles various formats
const safeJsonParse = (value, defaultValue = []) => {
  if (!value || value === '') return defaultValue;
  if (typeof value === 'object') return value; // Already parsed
  if (typeof value !== 'string') return defaultValue;

  try {
    // Try parsing as JSON
    return JSON.parse(value);
  } catch (e) {
    // If it's a comma-separated string, convert it
    if (value.includes(',') && !value.startsWith('[')) {
      return value.split(',').map(item => item.trim()).filter(Boolean);
    }
    // Return default if all else fails
    return defaultValue;
  }
};

// Likes, real review ratings and the seller's shop for every product row
const SELECT_PRODUCTS = `SELECT p.*,
  (SELECT COUNT(*) FROM wishlist w WHERE w.product_id = p.id) AS likes_count,
  (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_avg,
  (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_count,
  v.store_name AS vendor_name, v.slug AS vendor_slug, v.is_active AS vendor_active, v.location AS vendor_location
  FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id`;

// What shoppers may see: approved products from Kamistor or from active sellers
const PUBLIC_WHERE = `COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE)`;

const parseProduct = (p) => ({
  ...p,
  price: Number(p.price) || 0,
  original_price: p.original_price ? Number(p.original_price) : null,
  stock: Number(p.stock) || 0,
  likes_count: Number(p.likes_count) || 0,
  rating_avg: p.rating_avg !== null && p.rating_avg !== undefined ? Number(p.rating_avg) : null,
  rating_count: Number(p.rating_count) || 0,
  tax_rate: Number(p.tax_rate) || 0,
  weight: p.weight ? Number(p.weight) : null,
  approval_status: p.approval_status || 'approved',
  sizes: safeJsonParse(p.sizes, []),
  colors: safeJsonParse(p.colors, []),
  variants: safeJsonParse(p.variants, []),
  images: safeJsonParse(p.images, []),
  style_tags: safeJsonParse(p.style_tags, []),
  occasion: safeJsonParse(p.occasion, [])
});

// Who is asking (optional sign-in): { id, role, vendor_id }
const viewer = async (req) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.query(
      'SELECT u.id, u.role, u.is_active, v.id AS vendor_id FROM users u LEFT JOIN vendors v ON v.user_id = u.id WHERE u.id = ?',
      [id]
    );
    return rows[0] && rows[0].is_active !== false ? rows[0] : null;
  } catch (e) {
    return null;
  }
};

const vendorOf = async (userId) => {
  const [rows] = await pool.query('SELECT * FROM vendors WHERE user_id = ?', [userId]);
  return rows[0] || null;
};

// Reads the product form (multipart) into column values
const readForm = (req) => {
  let {
    name, description, price, category, subcategory, sizes, colors,
    variants, stock, featured, sale, original_price, tax_rate,
    weight, style_tags, occasion, fit_type, model_height, model_size, fit_notes,
    fiber_content, origin, care_instructions
  } = req.body;

  // Process uploaded images (pass req to get full URLs)
  const uploadedImageUrls = processUploadedFiles(req.files, req, 'images');

  // Get existing images from separate field to avoid conflict with file uploads
  let existingImages = [];
  if (req.body.existing_images) {
    try {
      existingImages = typeof req.body.existing_images === 'string'
        ? JSON.parse(req.body.existing_images)
        : req.body.existing_images;
    } catch (e) {
      console.error('Error parsing existing_images:', e);
    }
  }

  return {
    name, description, price, category, subcategory: subcategory || null,
    sizes: typeof sizes === 'string' ? safeJsonParse(sizes, []) : (sizes || []),
    colors: typeof colors === 'string' ? safeJsonParse(colors, []) : (colors || []),
    variants: typeof variants === 'string' ? safeJsonParse(variants, []) : (variants || []),
    images: [...existingImages, ...uploadedImageUrls],
    stock: stock || 0,
    featured: featured === 'true' || featured === true,
    // "Was" price: shown crossed out on cards. A sale only when the old price is really higher
    // than today's price (a made-up "was" price is deceptive pricing under US/California law).
    ...(() => {
      const now = Number(price);
      const was = Number(original_price);
      const onSale = was > 0 && now > 0 && was > now;
      return { sale: onSale, original_price: onSale ? Math.round(was * 100) / 100 : null };
    })(),
    tax_rate: tax_rate === '' || tax_rate === undefined ? 0 : tax_rate,
    weight: weight === '' ? null : weight,
    style_tags: typeof style_tags === 'string' ? safeJsonParse(style_tags, []) : (style_tags || []),
    occasion: typeof occasion === 'string' ? safeJsonParse(occasion, []) : (occasion || []),
    fit_type: fit_type || null,
    model_height: model_height || null,
    model_size: model_size || null,
    fit_notes: fit_notes || null,
    fiber_content: String(fiber_content || '').trim().slice(0, 255) || null,
    origin: ORIGINS.includes(origin) ? origin : null,
    care_instructions: String(care_instructions || '').trim().slice(0, 255) || null
  };
};

// US law (FTC Textile Act) requires fiber content and country of origin on every clothing listing
const ORIGINS = ['made_in_usa', 'imported', 'usa_imported_materials'];
const missingLegalFacts = (f) => (!f.fiber_content || !f.origin)
  ? 'Add the fabric (fiber content, e.g. "100% cotton") and where it was made (Made in USA or Imported) — US law requires both on clothing listings'
  : null;


// The section (Women, Men, Kids or one added in Admin -> Categories) must exist, and the type,
// if given, must belong to that section. Returns a message when something is wrong.
const { isSection } = require('../utils/sections');
async function checkPlacement(f) {
  if (!(await isSection(f.category))) return "Choose a category that exists (Admin → Categories)";
  if (f.subcategory) {
    const [[type]] = await pool.query('SELECT parent_category FROM categories WHERE slug = ?', [f.subcategory]);
    if (!type) return 'That type of clothing no longer exists — choose another';
    if (type.parent_category !== f.category) return 'That type of clothing belongs to another section';
  }
  return null;
}

// Get all products (shoppers). Admin: ?scope=all includes products waiting for review.
router.get('/', async (req, res) => {
  try {
    const who = req.query.scope === 'all' ? await viewer(req) : null;
    const where = who?.role === 'admin' ? '' : ` WHERE ${PUBLIC_WHERE}`;
    const [products] = await pool.query(`${SELECT_PRODUCTS}${where} ORDER BY p.created_date DESC`);
    res.json(products.map(parseProduct));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// A seller's own products, whatever their review status
router.get('/mine', requireRole('vendor'), async (req, res) => {
  try {
    const vendor = await vendorOf(req.user.id);
    if (!vendor) return res.json([]);
    const [products] = await pool.query(`${SELECT_PRODUCTS} WHERE p.vendor_id = ? ORDER BY p.created_date DESC`, [vendor.id]);
    res.json(products.map(parseProduct));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product (unapproved products only for admin and the seller who listed them)
router.get('/:id', async (req, res) => {
  try {
    // Accepts the product id or its readable slug (/products/<slug>)
    const [products] = await pool.query(`${SELECT_PRODUCTS} WHERE p.id = ? OR p.slug = ?`, [req.params.id, req.params.id]);
    const p = products[0];
    if (!p) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const visible = (p.approval_status || 'approved') === 'approved' && (!p.vendor_id || p.vendor_active);
    if (!visible) {
      const who = await viewer(req);
      if (!(who?.role === 'admin' || (who?.vendor_id && who.vendor_id === p.vendor_id))) {
        return res.status(404).json({ error: 'Product not found' });
      }
    }
    res.json(parseProduct(p));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Filter products
router.post('/filter', async (req, res) => {
  try {
    const { category, subcategory, featured, sale, vendor_slug } = req.body;

    let query = `${SELECT_PRODUCTS} WHERE ${PUBLIC_WHERE}`;
    const params = [];

    if (category) {
      query += ' AND p.category = ?';
      params.push(category);
    }
    if (subcategory) {
      query += ' AND p.subcategory = ?';
      params.push(subcategory);
    }
    if (featured !== undefined) {
      query += ' AND p.featured = ?';
      params.push(featured === true || featured === 'true' || featured === 1);
    }
    if (sale !== undefined) {
      query += ' AND p.sale = ?';
      params.push(sale === true || sale === 'true' || sale === 1);
    }
    if (vendor_slug) {
      query += ' AND v.slug = ?';
      params.push(vendor_slug);
    }

    query += ' ORDER BY p.created_date DESC';

    const limit = parseInt(req.body.limit, 10);
    if (limit > 0) {
      query += ' LIMIT ?';
      params.push(limit);
    }

    const [products] = await pool.query(query, params);
    res.json(products.map(parseProduct));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create product - admin, or a seller listing their own product (goes to review unless trusted)
router.post('/', requireRole('admin', 'vendor'), uploadImages.array('images', 10), async (req, res) => {
  try {
    const f = readForm(req);
    let vendorId = null;
    let approval = 'approved';
    let vendor = null;

    if (req.user.role === 'vendor') {
      vendor = await vendorOf(req.user.id);
      if (!vendor || !vendor.is_active) {
        return res.status(403).json({ error: 'Your shop is not active' });
      }
      vendorId = vendor.id;
      approval = vendor.auto_approve ? 'approved' : 'pending';
      f.featured = false; // only Kamistor chooses featured products
    }
    if (!f.name || !(Number(f.price) > 0) || !f.category) {
      return res.status(400).json({ error: 'Name, price and category are required' });
    }
    const placement = await checkPlacement(f);
    if (placement) return res.status(400).json({ error: placement });
    const legal = missingLegalFacts(f);
    if (legal) return res.status(400).json({ error: legal });

    const id = uuidv4();
    const slug = await uniqueProductSlug(f.name);
    await pool.query(
      `INSERT INTO products (id, slug, name, description, price, category, subcategory, sizes, colors, variants, images, stock, featured, sale, original_price, tax_rate, weight, style_tags, occasion, fit_type, model_height, model_size, fit_notes, fiber_content, origin, care_instructions, vendor_id, approval_status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, slug, f.name, f.description, f.price, f.category, f.subcategory,
        JSON.stringify(f.sizes), JSON.stringify(f.colors), JSON.stringify(f.variants), JSON.stringify(f.images),
        f.stock, f.featured, f.sale, f.original_price, f.tax_rate, f.weight,
        JSON.stringify(f.style_tags), JSON.stringify(f.occasion),
        f.fit_type, f.model_height, f.model_size, f.fit_notes,
        f.fiber_content, f.origin, f.care_instructions,
        vendorId, approval, req.user.email
      ]
    );

    if (approval === 'pending') {
      notifyAdmins({ title: 'New product to review', body: `${vendor.store_name}: ${f.name}`, url: '/Admin?tab=products' });
    }
    if (approval === 'approved') pingIndexNow(productUrls({ slug, category: f.category, subcategory: f.subcategory }));
    res.json({ id, slug, approval_status: approval, message: approval === 'pending' ? 'Sent for review' : 'Product created' });
  } catch (error) {
    console.error('Product creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update product - admin, or the seller who owns it
router.put('/:id', requireRole('admin', 'vendor'), uploadImages.array('images', 10), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'Product not found' });

    const f = readForm(req);
    let approval = current.approval_status || 'approved';
    let vendor = null;

    if (req.user.role === 'vendor') {
      vendor = await vendorOf(req.user.id);
      if (!vendor || current.vendor_id !== vendor.id) {
        return res.status(403).json({ error: 'You can only edit your own products' });
      }
      f.featured = current.featured;
      // Changing what shoppers see (name, description, photos) sends the product back for review
      const contentChanged = f.name !== current.name || (f.description || '') !== (current.description || '')
        || JSON.stringify(f.images) !== JSON.stringify(safeJsonParse(current.images, []));
      if (!vendor.auto_approve && (contentChanged || approval === 'rejected')) approval = 'pending';
    }

    const placement = await checkPlacement(f);
    if (placement) return res.status(400).json({ error: placement });
    const legal = missingLegalFacts(f);
    if (legal) return res.status(400).json({ error: legal });

    await pool.query(
      `UPDATE products SET
        name = ?, description = ?, price = ?, category = ?, subcategory = ?,
        sizes = ?, colors = ?, variants = ?, images = ?, stock = ?,
        featured = ?, sale = ?, original_price = ?, tax_rate = ?, weight = ?,
        style_tags = ?, occasion = ?, fit_type = ?, model_height = ?, model_size = ?, fit_notes = ?,
        fiber_content = ?, origin = ?, care_instructions = ?,
        approval_status = ?, updated_date = NOW(),
        -- Remember price drops: subscribers hear about them in the next update email
        price_dropped_at = CASE WHEN ?::numeric < price THEN NOW() ELSE price_dropped_at END
       WHERE id = ?`,
      [
        f.name, f.description, f.price, f.category, f.subcategory,
        JSON.stringify(f.sizes), JSON.stringify(f.colors), JSON.stringify(f.variants), JSON.stringify(f.images),
        f.stock, f.featured, f.sale, f.original_price, f.tax_rate, f.weight,
        JSON.stringify(f.style_tags), JSON.stringify(f.occasion),
        f.fit_type, f.model_height, f.model_size, f.fit_notes,
        f.fiber_content, f.origin, f.care_instructions,
        approval, Number(f.price) || 0, req.params.id
      ]
    );
    if (approval === 'approved') pingIndexNow(productUrls({ slug: current?.slug, id: req.params.id, category: f.category, subcategory: f.subcategory }));

    if (vendor && approval === 'pending' && current.approval_status !== 'pending') {
      notifyAdmins({ title: 'Product changed — review again', body: `${vendor.store_name}: ${f.name}`, url: '/Admin?tab=products' });
    }
    res.json({ message: approval === 'pending' && vendor ? 'Saved — sent for review' : 'Product updated', approval_status: approval });
  } catch (error) {
    console.error('Product update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Approve or reject a seller's product (admin)
router.put('/:id/review', admin, async (req, res) => {
  try {
    const status = ['approved', 'rejected'].includes(req.body.status) ? req.body.status : null;
    if (!status) return res.status(400).json({ error: 'Choose approve or reject' });
    const note = String(req.body.note || '').slice(0, 1000) || null;
    const [result] = await pool.query(
      'UPDATE products SET approval_status = ?, review_note = ?, updated_date = NOW() WHERE id = ? RETURNING id, slug, name, vendor_id, category, subcategory',
      [status, note, req.params.id]
    );
    const product = result.rows?.[0];
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.vendor_id) {
      const [v] = await pool.query('SELECT user_id FROM vendors WHERE id = ?', [product.vendor_id]);
      notify(v[0]?.user_id, {
        title: status === 'approved' ? 'Product approved — now live' : 'Product needs changes',
        body: `${product.name}${status === 'rejected' && note ? `: ${note}` : ''}`,
        url: '/Seller?tab=products'
      });
    }
    pingIndexNow(productUrls(product));
    res.json({ message: status === 'approved' ? 'Approved' : 'Rejected' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete product - admin, or the seller who owns it
router.delete('/:id', requireRole('admin', 'vendor'), async (req, res) => {
  try {
    const [[gone]] = await pool.query('SELECT id, slug, category, subcategory FROM products WHERE id = ?', [req.params.id]);
    if (req.user.role === 'vendor') {
      const vendor = await vendorOf(req.user.id);
      const [result] = await pool.query('DELETE FROM products WHERE id = ? AND vendor_id = ?', [req.params.id, vendor?.id || '']);
      if (!result.affectedRows) return res.status(403).json({ error: 'You can only delete your own products' });
    } else {
      await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    }
    if (gone) pingIndexNow(productUrls(gone));
    res.json({ message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
