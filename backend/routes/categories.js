const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { uploadImages } = require('../config/multer');

const toBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === 1 || value === '1';
};

const parseCategory = (c) => ({
  ...c,
  is_active: Boolean(c.is_active),
  sort_order: Number(c.sort_order) || 0
});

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
    const [categories] = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC, name ASC');
    res.json(categories.map(parseCategory));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single category
router.get('/:id', async (req, res) => {
  try {
    const [categories] = await pool.query('SELECT * FROM categories WHERE id = ? OR slug = ?', [req.params.id, req.params.id]);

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

    await pool.query(
      `INSERT INTO categories (id, name, slug, description, image, parent_category, category_type, sort_order, is_active, parent_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, c.name, c.slug, c.description, c.image || null, c.parent_category, c.category_type,
        c.sort_order, c.is_active, c.parent_id, req.user.email]
    );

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

    await pool.transaction(async (tx) => {
      // COALESCE keeps the stored image when the form doesn't send one
      await tx.query(
        `UPDATE categories SET name = ?, slug = ?, description = ?, image = COALESCE(?, image),
           parent_category = ?, category_type = ?, sort_order = ?, is_active = ?, parent_id = ?, updated_date = NOW()
         WHERE id = ?`,
        [c.name, c.slug, c.description, c.image || null, c.parent_category, c.category_type,
          c.sort_order, c.is_active, c.parent_id, req.params.id]
      );
      // A new web address: move the products filed under the old one, and fix homepage links to it
      if (current.slug !== c.slug) {
        await tx.query('UPDATE products SET subcategory = ? WHERE subcategory = ?', [c.slug, current.slug]);
        if (current.parent_category) {
          await tx.query('UPDATE home_tiles SET link = ? WHERE link = ?',
            [`/${c.parent_category || current.parent_category}/${c.slug}`, `/${current.parent_category}/${current.slug}`]);
        }
      }
    });

    res.json({ message: 'Category updated' });
  } catch (error) {
    console.error('Category update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete category (admin only)
router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
