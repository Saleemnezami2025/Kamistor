const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { uploadImages } = require('../config/multer');
const { getSections, clearSections, RESERVED_SLUGS } = require('../utils/sections');

// A category is either a section (no parent: Women, Men, Kids, Accessories…) or a type inside one.
// Returns a message when the parent or web address can't be used.
async function checkPlace(c, currentId = null) {
  if (c.parent_category) {
    const sections = await getSections();
    if (!sections.some(s => s.slug === c.parent_category && s.id !== currentId)) return 'Choose a section that exists';
  } else if (RESERVED_SLUGS.has(c.slug)) {
    return `“${c.slug}” is already used by another page of the site — choose a different web address`;
  }
  return null;
}

const toBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === 1 || value === '1';
};

const parseCategory = (c) => ({
  ...c,
  is_active: Boolean(c.is_active),
  sort_order: Number(c.sort_order) || 0,
  // Homepage circle for this category (see routes/homeTiles.js)
  show_on_home: Boolean(c.home_tile_id) && Boolean(c.home_active),
  home_label: c.home_label || '',
  home_alt: c.home_alt || ''
});
const WITH_HOME = `SELECT c.*, t.id AS home_tile_id, t.is_active AS home_active, t.name AS home_label, t.alt AS home_alt
  FROM categories c LEFT JOIN home_tiles t ON t.category_id = c.id`;

// Pulls the editable fields out of a JSON or multipart body
const readCategoryBody = (req) => {
  const body = req.body || {};
  let image = body.image;
  if (req.file) {
    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:5000';
    image = `${protocol}://${host}/uploads/${req.file.filename}`;
  }
  const parentCategory = body.parent_category && body.parent_category !== 'null' ? body.parent_category : null;
  return {
    name: body.name,
    slug: body.slug,
    description: body.description || null,
    image,
    parent_category: parentCategory,
    category_type: body.category_type || (parentCategory ? 'subcategory' : 'main'),
    sort_order: Number(body.sort_order) || 0,
    is_active: toBool(body.is_active, true),
    parent_id: body.parent_id || null
  };
};

// Get all categories
router.get('/', async (req, res) => {
  try {
    const [categories] = await pool.query(`${WITH_HOME} ORDER BY c.sort_order ASC, c.name ASC`);
    res.json(categories.map(parseCategory));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single category
router.get('/:id', async (req, res) => {
  try {
    const [categories] = await pool.query(`${WITH_HOME} WHERE c.id = ? OR c.slug = ?`, [req.params.id, req.params.id]);

    if (categories.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json(parseCategory(categories[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Filter categories
router.post('/filter', async (req, res) => {
  try {
    const { slug, parent_id, parent_category, category_type, is_active } = req.body;

    let query = 'SELECT * FROM categories WHERE 1=1';
    const params = [];

    if (slug) {
      query += ' AND slug = ?';
      params.push(slug);
    }
    if (parent_id !== undefined) {
      query += ' AND parent_id = ?';
      params.push(parent_id);
    }
    if (parent_category) {
      query += ' AND parent_category = ?';
      params.push(parent_category);
    }
    if (category_type) {
      query += ' AND category_type = ?';
      params.push(category_type);
    }
    if (is_active !== undefined) {
      query += ' AND is_active = ?';
      params.push(toBool(is_active, true));
    }

    query += ' ORDER BY sort_order ASC, name ASC';

    const [categories] = await pool.query(query, params);
    res.json(categories.map(parseCategory));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create category (admin only) - supports multipart/form-data with file upload
router.post('/', admin, uploadImages.single('image'), async (req, res) => {
  try {
    const id = uuidv4();
    const c = readCategoryBody(req);

    if (!c.name || !c.slug) {
      return res.status(400).json({ error: 'Name and slug are required' });
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)) {
      return res.status(400).json({ error: 'The web address can use lowercase letters, numbers and dashes only' });
    }
    const [[taken]] = await pool.query('SELECT id FROM categories WHERE slug = ?', [c.slug]);
    if (taken) return res.status(400).json({ error: 'Another category already uses that web address' });
    const placeError = await checkPlace(c);
    if (placeError) return res.status(400).json({ error: placeError });

    await pool.query(
      `INSERT INTO categories (id, name, slug, description, image, parent_category, category_type, sort_order, is_active, parent_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, c.name, c.slug, c.description, c.image || null, c.parent_category, c.category_type,
        c.sort_order, c.is_active, c.parent_id, req.user.email]
    );

    clearSections();
    res.json({ id, message: 'Category created' });
  } catch (error) {
    console.error('Category creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update category (admin only) - supports multipart/form-data with file upload
router.put('/:id', admin, uploadImages.single('image'), async (req, res) => {
  try {
    const c = readCategoryBody(req);
    if (!c.name || !c.slug) {
      return res.status(400).json({ error: 'Name and slug are required' });
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)) {
      return res.status(400).json({ error: 'The web address can use lowercase letters, numbers and dashes only' });
    }
    const [[current]] = await pool.query('SELECT id, slug, parent_category FROM categories WHERE id = ?', [req.params.id]);
    if (!current) return res.status(404).json({ error: 'Category not found' });
    const [[taken]] = await pool.query('SELECT id FROM categories WHERE slug = ? AND id <> ?', [c.slug, req.params.id]);
    if (taken) return res.status(400).json({ error: 'Another category already uses that web address' });
    const placeError = await checkPlace(c, current.id);
    if (placeError) return res.status(400).json({ error: placeError });
    // A type with products can't become a section of its own (move its products first)
    if (current.parent_category && !c.parent_category) {
      const [[used]] = await pool.query('SELECT COUNT(*)::int AS n FROM products WHERE subcategory = ?', [current.slug]);
      if (used.n) return res.status(400).json({ error: `${used.n} products are filed under this type. Move them first, or add a new section instead.` });
    }
    // A section with types or products can't be turned into a type of another section
    if (!current.parent_category && c.parent_category) {
      const [[used]] = await pool.query(
        'SELECT (SELECT COUNT(*) FROM categories WHERE parent_category = ?)::int AS types, (SELECT COUNT(*) FROM products WHERE category = ?)::int AS products',
        [current.slug, current.slug]);
      if (used.types || used.products) {
        return res.status(400).json({ error: `This section has ${used.types} types and ${used.products} products. Move them first.` });
      }
    }

    await pool.transaction(async (tx) => {
      // COALESCE keeps the stored image when the form doesn't send one
      await tx.query(
        `UPDATE categories SET name = ?, slug = ?, description = ?, image = COALESCE(?, image),
           parent_category = ?, category_type = ?, sort_order = ?, is_active = ?, parent_id = ?, updated_date = NOW()
         WHERE id = ?`,
        [c.name, c.slug, c.description, c.image || null, c.parent_category, c.category_type,
          c.sort_order, c.is_active, c.parent_id, req.params.id]
      );
      // A section's new web address: its products and types move with it
      if (!current.parent_category && !c.parent_category && current.slug !== c.slug) {
        await tx.query('UPDATE products SET category = ? WHERE category = ?', [c.slug, current.slug]);
        await tx.query('UPDATE categories SET parent_category = ? WHERE parent_category = ?', [c.slug, current.slug]);
      }
      // A type moved to another section: its products move too
      if (current.parent_category && c.parent_category && current.parent_category !== c.parent_category) {
        await tx.query('UPDATE products SET category = ? WHERE subcategory = ?', [c.parent_category, current.slug]);
      }
      // A type's new web address: move the products filed under the old one, and fix homepage links to it
      if (current.parent_category && current.slug !== c.slug) {
        await tx.query('UPDATE products SET subcategory = ? WHERE subcategory = ?', [c.slug, current.slug]);
        if (current.parent_category) {
          await tx.query('UPDATE home_tiles SET link = ? WHERE link = ?',
            [`/${c.parent_category || current.parent_category}/${c.slug}`, `/${current.parent_category}/${current.slug}`]);
        }
      }
    });

    clearSections();
    res.json({ message: 'Category updated' });
  } catch (error) {
    console.error('Category update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Show a category on the homepage (or take it off): { show_on_home, home_label, home_alt }
router.put('/:id/homepage', admin, async (req, res) => {
  try {
    const [[cat]] = await pool.query('SELECT id, name, image, is_active FROM categories WHERE id = ?', [req.params.id]);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    const show = toBool(req.body?.show_on_home, false);
    if (!show) {
      // Hidden, not deleted: switching it back on keeps its homepage name, description and place
      await pool.query('UPDATE home_tiles SET is_active = FALSE, updated_date = NOW() WHERE category_id = ?', [cat.id]);
      return res.json({ message: 'Removed from the homepage' });
    }
    if (!cat.image) return res.status(400).json({ error: 'Add a photo to the category first — the homepage circle uses it' });
    const [[tile]] = await pool.query('SELECT id, name, alt FROM home_tiles WHERE category_id = ?', [cat.id]);
    // Fields not sent keep what was saved before
    const label = String(req.body?.home_label ?? tile?.name ?? '').trim().slice(0, 80);
    const alt = String(req.body?.home_alt ?? tile?.alt ?? '').trim().slice(0, 200) || null;
    if (tile) {
      await pool.query('UPDATE home_tiles SET name = ?, alt = ?, is_active = TRUE, updated_date = NOW() WHERE id = ?',
        [label && label.toLowerCase() !== cat.name.toLowerCase() ? label : null, alt, tile.id]);
    } else {
      const [[last]] = await pool.query('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM home_tiles');
      await pool.query('INSERT INTO home_tiles (id, position, name, alt, is_active, category_id) VALUES (?, ?, ?, ?, TRUE, ?)',
        [uuidv4(), last.next, label && label.toLowerCase() !== cat.name.toLowerCase() ? label : null, alt, cat.id]);
    }
    res.json({ message: cat.is_active ? 'On the homepage' : 'Saved — it shows on the homepage once the category is active' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete category (admin only) — its homepage circle goes with it
router.delete('/:id', admin, async (req, res) => {
  try {
    const [[cat]] = await pool.query('SELECT slug, parent_category FROM categories WHERE id = ?', [req.params.id]);
    if (cat && !cat.parent_category) {
      const [[used]] = await pool.query(
        'SELECT (SELECT COUNT(*) FROM categories WHERE parent_category = ?)::int AS types, (SELECT COUNT(*) FROM products WHERE category = ?)::int AS products',
        [cat.slug, cat.slug]);
      if (used.types || used.products) {
        return res.status(400).json({ error: `This section still has ${used.types} types and ${used.products} products. Move or delete them first, or switch the section off instead.` });
      }
    }
    await pool.query('DELETE FROM home_tiles WHERE category_id = ?', [req.params.id]);
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    clearSections();
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
