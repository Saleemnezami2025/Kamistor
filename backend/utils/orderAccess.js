// Who may see an order or start/cancel its payment:
//   - an admin,
//   - the signed-in shopper who placed it (same email or account),
//   - or the browser that placed it, which holds the order's private key (guests).
// Order ids and order numbers alone are not enough.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const newOrderKey = () => crypto.randomBytes(24).toString('base64url');

// Short, unguessable order number, e.g. KAM-7Q4MZ2XK (no 0/O/1/I to avoid mix-ups)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newOrderNumber = () => 'KAM-' + Array.from(crypto.randomBytes(8), b => ALPHABET[b % ALPHABET.length]).join('');

const sameKey = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

// The signed-in user, re-read from the database (role and active flag), or null
async function viewer(req) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.query('SELECT id, email, role, is_active, token_version FROM users WHERE id = ?', [decoded.id]);
    const u = rows[0];
    if (!u || u.is_active === false || (Number(u.token_version) || 0) !== (Number(decoded.tv) || 0)) return null;
    return u;
  } catch {
    return null;
  }
}

async function canAccessOrder(req, order) {
  if (!order) return false;
  const key = req.header('X-Order-Key') || req.body?.order_key || req.query?.key;
  if (order.access_key && sameKey(key, order.access_key)) return true;
  const who = await viewer(req);
  if (!who) return false;
  if (who.role === 'admin') return true;
  return String(order.customer_email || '').toLowerCase() === String(who.email || '').toLowerCase();
}

// Never send the key back except to the browser that just placed the order
const withoutKey = ({ access_key, ...order }) => order;

module.exports = { newOrderKey, newOrderNumber, canAccessOrder, withoutKey };
