// Shop sections (Women, Men, Kids, and any new one added in Admin -> Categories).
// A section is a category with no parent: it gets its own page (/accessories), a menu item,
// and the types filed under it (/accessories/belts).
const pool = require('../config/db');

// First parts of web addresses the site already uses — a section can't take one of these
const RESERVED_SLUGS = new Set([
  'shop', 'products', 'shops', 'guides', 'privacy', 'terms', 'accessibility', 'api', 'uploads', 'feeds',
  'sitemap', 'sitemap.xml', 'robots.txt', 'llms.txt', 'llms-full.txt', 'mediapipe', 'images', 'assets',
  'home', 'productdetails', 'cart', 'admin', 'checkout', 'orderconfirmation', 'trackorder', 'wishlist',
  'adminlogin', 'contactus', 'sizeguide', 'returns', 'faq', 'accountdashboard', 'customclothing', 'atelier',
  'seller', 'join', 'store', 'resetpassword', 'fitpromise', 'legal', 'adminsetup', 'sw.js', 'favicon.ico'
]);

let cache = null;
let cachedAt = 0;

// Every section, active or not: [{ id, slug, name, description, is_active, sort_order }]
async function getSections() {
  if (cache && Date.now() - cachedAt < 30 * 1000) return cache;
  const [rows] = await pool.query(
    `SELECT id, slug, name, description, image, COALESCE(is_active, TRUE) AS is_active, COALESCE(sort_order, 0) AS sort_order
       FROM categories WHERE parent_category IS NULL ORDER BY sort_order, name`
  );
  cache = rows.map(r => ({ ...r, is_active: Boolean(r.is_active) }));
  cachedAt = Date.now();
  return cache;
}

const clearSections = () => { cache = null; };

async function isSection(slug, { activeOnly = false } = {}) {
  const s = String(slug || '').toLowerCase();
  return (await getSections()).some(x => x.slug === s && (!activeOnly || x.is_active));
}

module.exports = { getSections, clearSections, isSection, RESERVED_SLUGS };
