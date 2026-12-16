// Readable, unique web addresses ("slugs") for products: /products/laila-embroidered-lawn-suit
const pool = require('../config/db');

const slugify = (text) => String(text || '')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80)
  .replace(/-+$/, '') || 'item';

async function uniqueProductSlug(name, excludeId = null) {
  const base = slugify(name);
  for (let i = 1; i < 500; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    const [rows] = await pool.query('SELECT id FROM products WHERE slug = ? AND id <> ?', [candidate, excludeId || '']);
    if (rows.length === 0) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// Give every product without a slug one (runs at server start; safe to repeat)
async function backfillProductSlugs() {
  const [rows] = await pool.query('SELECT id, name FROM products WHERE slug IS NULL ORDER BY created_date');
  for (const p of rows) {
    await pool.query('UPDATE products SET slug = ? WHERE id = ?', [await uniqueProductSlug(p.name, p.id), p.id]);
  }
  if (rows.length) console.log(`Created web addresses for ${rows.length} products`);
}

module.exports = { slugify, uniqueProductSlug, backfillProductSlugs };
