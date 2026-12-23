// Sold-out products are removed automatically after 30 days, to keep the shop tidy and free up space.
//  - A product's sold_out_since is set the first time it is seen with no stock, and cleared when restocked.
//  - After SOLD_OUT_DAYS with no stock it is deleted, with its uploaded photos.
//  - Never deleted while it is part of an order that is still being handled.
//  - A photo is only deleted when nothing else uses it (another product, an order, the homepage,
//    a category, a made-to-measure garment, a profile), so old orders keep their pictures.
const fs = require('fs');
const { pingIndexNow } = require('./indexnow');
const path = require('path');
const pool = require('../config/db');
const { notify, notifyAdmins } = require('./notify');
const { parseJson } = require('./json');

const SOLD_OUT_DAYS = 30;
const UPLOADS = path.join(__dirname, '..', 'uploads');
const OPEN_ORDER = "('pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery')";

// "/uploads/abc.webp" or "http://host/uploads/abc.webp" -> "abc.webp" (only our own uploads)
const uploadedFile = (url) => {
  const m = /\/uploads\/([\w.-]+)$/.exec(String(url || '').split('?')[0]);
  return m && !m[1].startsWith('.') ? m[1] : null;
};

async function stillUsed(file) {
  const like = `%/uploads/${file}%`;
  const [[r]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM products WHERE images::text LIKE ?)
          + (SELECT COUNT(*) FROM orders WHERE items::text LIKE ?)
          + (SELECT COUNT(*) FROM home_tiles WHERE image LIKE ?)
          + (SELECT COUNT(*) FROM categories WHERE image LIKE ?)
          + (SELECT COUNT(*) FROM custom_products WHERE image LIKE ? OR COALESCE(images::text, '') LIKE ?)
          + (SELECT COUNT(*) FROM users WHERE profile_photo LIKE ?) AS n`,
    [like, like, like, like, like, like, like]
  );
  return Number(r.n) > 0;
}

async function cleanSoldOutProducts({ days = SOLD_OUT_DAYS } = {}) {
  // Start or stop each product's sold-out clock
  await pool.query('UPDATE products SET sold_out_since = NOW() WHERE COALESCE(stock, 0) <= 0 AND sold_out_since IS NULL');
  await pool.query('UPDATE products SET sold_out_since = NULL WHERE stock > 0 AND sold_out_since IS NOT NULL');

  const [due] = await pool.query(
    `SELECT p.id, p.slug, p.category, p.name, p.images, p.vendor_id, v.user_id AS seller_user_id
       FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
      WHERE COALESCE(p.stock, 0) <= 0 AND p.sold_out_since < NOW() - make_interval(days => ?)
        AND NOT EXISTS (
          SELECT 1 FROM orders o
           WHERE o.status IN ${OPEN_ORDER}
             AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(o.items::jsonb) = 'array' THEN o.items::jsonb ELSE '[]'::jsonb END) it
                          WHERE it->>'product_id' = p.id))`,
    [days]
  );
  if (!due.length) return { removed: [], filesDeleted: 0 };

  const removed = [];
  let filesDeleted = 0;
  for (const p of due) {
    await pool.query('DELETE FROM products WHERE id = ?', [p.id]);
    pingIndexNow([`/products/${p.slug || p.id}`, p.category ? `/${p.category}` : null]);
    removed.push(p.name);
    for (const file of parseJson(p.images, []).map(uploadedFile).filter(Boolean)) {
      try {
        if (await stillUsed(file)) continue;
        const full = path.join(UPLOADS, path.basename(file));
        if (fs.existsSync(full)) { fs.unlinkSync(full); filesDeleted += 1; }
      } catch (error) {
        console.error('[cleanup] photo not removed:', file, error.message);
      }
    }
    if (p.seller_user_id) {
      notify(p.seller_user_id, { title: 'Sold-out product removed', body: `“${p.name}” had no stock for ${days} days and was removed. Add it again any time.`, url: '/Seller' });
    }
  }
  notifyAdmins({
    title: `${removed.length} sold-out product${removed.length === 1 ? '' : 's'} removed`,
    body: `No stock for ${days} days: ${removed.slice(0, 5).join(', ')}${removed.length > 5 ? ` and ${removed.length - 5} more` : ''}.`,
    url: '/Admin?tab=products'
  });
  console.log(`[cleanup] removed ${removed.length} sold-out products, ${filesDeleted} photos`);
  return { removed, filesDeleted };
}

module.exports = { cleanSoldOutProducts, SOLD_OUT_DAYS };
