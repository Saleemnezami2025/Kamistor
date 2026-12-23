// Automatic emails, checked every 15 minutes. Each email is recorded in email_log so it is sent once.
//  - back in stock:  people who asked to be told when a size returns
//  - cart reminder:  signed-in shoppers who left items in their bag 3+ hours ago (once a week at most)
//  - review request: 3 days after an order is delivered
//  - delay notices:  orders that missed their ship-by promise (FTC Mail Order Rule)
//  - sold-out clean-up: products with no stock for 30 days are removed (utils/productCleanup.js)
//  - subscriber updates: new arrivals and price drops, at most twice a month
const pool = require('../config/db');
const { parseJson } = require('./json');
const email = require('./email');
const { notifyAdmins } = require('./notify');
const { cleanSoldOutProducts } = require('./productCleanup');

const once = async (kind, ref, to) => {
  const [r] = await pool.query(
    'INSERT INTO email_log (kind, ref, email) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING kind',
    [kind, String(ref).slice(0, 120), to]
  );
  return Boolean(r.rows?.length);
};
const optedOut = async (to) => {
  const [r] = await pool.query('SELECT 1 FROM email_optouts WHERE email = LOWER(?)', [to]);
  return r.length > 0;
};

async function backInStock() {
  const [alerts] = await pool.query(
    `SELECT a.*, p.name, p.slug, p.stock, p.variants FROM stock_alerts a JOIN products p ON p.id = a.product_id
     WHERE a.notified_at IS NULL AND COALESCE(p.approval_status, 'approved') = 'approved' AND p.stock > 0`
  );
  for (const a of alerts) {
    const variants = parseJson(a.variants, []).filter(v => v && v.size);
    const available = a.size && variants.length ? variants.some(v => v.size === a.size && Number(v.stock) > 0) : a.stock > 0;
    if (!available) continue;
    await pool.query('UPDATE stock_alerts SET notified_at = NOW() WHERE id = ?', [a.id]);
    if (!(await optedOut(a.email))) email.backInStock(a.email, a, a.size || null);
  }
}

async function cartReminders() {
  const [carts] = await pool.query(
    `SELECT c.user_email, MAX(c.updated_date) AS last_change FROM cart_items c
     GROUP BY c.user_email
     HAVING MAX(c.updated_date) < NOW() - INTERVAL '3 hours' AND MAX(c.updated_date) > NOW() - INTERVAL '3 days'`
  );
  for (const c of carts) {
    // Skip if they ordered after changing the bag, or opted out
    const [ordered] = await pool.query('SELECT 1 FROM orders WHERE LOWER(customer_email) = LOWER(?) AND created_date > ?', [c.user_email, c.last_change]);
    if (ordered.length || (await optedOut(c.user_email))) continue;
    const week = Math.floor(Date.now() / (7 * 86400000));
    if (!(await once('cart', `${c.user_email}:${week}`, c.user_email))) continue;
    const [items] = await pool.query(
      `SELECT p.name, p.slug, p.id, p.price, c.size FROM cart_items c JOIN products p ON p.id = c.product_id
       WHERE c.user_email = ? LIMIT 6`,
      [c.user_email]
    );
    const [users] = await pool.query('SELECT email, full_name FROM users WHERE email = ?', [c.user_email]);
    if (items.length && users[0]) email.cartReminder(users[0], items.map(i => ({ ...i, price: Number(i.price) })));
  }
}

async function reviewRequests() {
  const [orders] = await pool.query(
    `SELECT id, order_number, customer_email, items FROM orders
     WHERE status = 'delivered' AND delivered_date < NOW() - INTERVAL '3 days' AND delivered_date > NOW() - INTERVAL '30 days'`
  );
  for (const o of orders) {
    if (await optedOut(o.customer_email)) continue;
    if (!(await once('review', o.id, o.customer_email))) continue;
    const ids = [...new Set(parseJson(o.items, []).map(i => i.product_id))];
    const [products] = ids.length ? await pool.query('SELECT id, slug, name FROM products WHERE id IN (?)', [ids]) : [[]];
    if (products.length) email.reviewRequest(o, products);
  }
}

// Mail Order Rule: paid orders not shipped within 7 days, and made-to-measure orders past their due date
async function delayNotices() {
  const [late] = await pool.query(
    `SELECT id, order_number, customer_name, customer_email, tracking_number FROM orders
     WHERE payment_status = 'paid' AND status IN ('pending', 'confirmed', 'processing')
       AND created_date < NOW() - INTERVAL '7 days'`
  );
  for (const o of late) {
    if (!(await once('delay', o.id, o.customer_email))) continue;
    email.delayNotice({ email: o.customer_email, name: o.customer_name, orderNumber: o.order_number, what: 'shipping your order', trackPath: `/TrackOrder?tracking=${encodeURIComponent(o.tracking_number || o.order_number)}` });
    notifyAdmins({ title: `Late order ${o.order_number}`, body: 'Not shipped after 7 days — the customer was told they may cancel.', url: '/Admin?tab=orders' });
  }
  const [lateMtm] = await pool.query(
    `SELECT id, order_number, customer_name, customer_email, garment_name, due_date FROM custom_orders
     WHERE due_date IS NOT NULL AND due_date < CURRENT_DATE AND status NOT IN ('shipped', 'delivered', 'cancelled')`
  );
  for (const o of lateMtm) {
    if (!(await once('delay-mtm', `${o.id}:${o.due_date}`, o.customer_email))) continue;
    email.delayNotice({ email: o.customer_email, name: o.customer_name, orderNumber: o.order_number, what: `making your ${o.garment_name || 'garment'}`, trackPath: `/TrackOrder?tracking=${encodeURIComponent(o.order_number)}` });
    notifyAdmins({ title: `Late made-to-measure ${o.order_number}`, body: 'Past its due date — the customer was told they may cancel.', url: '/Admin?tab=custom_orders' });
  }
}

// Subscribers: new arrivals and price drops, at most once per half-month (1st–15th, 16th–end),
// only when there is something to show. Each subscriber gets it once per period (email_log).
async function subscriberUpdates() {
  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getDate() <= 15 ? 'a' : 'b'}`;
  const pub = `COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE) AND p.stock > 0`;
  const [arrivals] = await pool.query(
    `SELECT p.id, p.slug, p.name, p.price, p.images FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
      WHERE ${pub} AND p.created_date > NOW() - INTERVAL '15 days' ORDER BY p.created_date DESC LIMIT 6`);
  const [reduced] = await pool.query(
    `SELECT p.id, p.slug, p.name, p.price, p.original_price, p.images FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
      WHERE ${pub} AND p.sale = TRUE AND p.original_price > p.price AND p.price_dropped_at > NOW() - INTERVAL '15 days'
      ORDER BY p.price_dropped_at DESC LIMIT 6`);
  if (!arrivals.length && !reduced.length) return;
  const shape = (p) => ({ id: p.id, slug: p.slug, name: p.name, price: Number(p.price), was: p.original_price ? Number(p.original_price) : null, image: parseJson(p.images, [])[0] || null });
  const content = { arrivals: arrivals.map(shape), reduced: reduced.map(shape) };
  const [subs] = await pool.query(
    `SELECT s.email FROM newsletter_subscribers s
      WHERE s.is_active = TRUE AND NOT EXISTS (SELECT 1 FROM email_optouts o WHERE o.email = LOWER(s.email))`);
  for (const { email: to } of subs) {
    if (await once('digest', `${period}:${String(to).toLowerCase()}`.slice(0, 120), to)) {
      await email.newsletterDigest(to, content);
    }
  }
}

// Once a day: the pages that change with the catalogue (home, shop, the AI guides) are re-announced via IndexNow
let lastDailyPing = 0;
async function dailyIndexPing() {
  if (Date.now() - lastDailyPing < 24 * 60 * 60 * 1000) return;
  lastDailyPing = Date.now();
  require('./indexnow').pingIndexNow(['/', '/shop', '/llms.txt', '/llms-full.txt']);
}

async function runJobs() {
  for (const job of [backInStock, cartReminders, reviewRequests, delayNotices, cleanSoldOutProducts, subscriberUpdates, dailyIndexPing]) {
    try {
      await job();
    } catch (error) {
      console.error(`[jobs] ${job.name} failed:`, error.message);
    }
  }
}

function startJobs() {
  setTimeout(runJobs, 30 * 1000).unref();
  setInterval(runJobs, 15 * 60 * 1000).unref();
}

module.exports = { startJobs, runJobs, subscriberUpdates };
