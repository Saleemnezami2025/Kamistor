const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { verifyTotp, newTotpSecret, encryptText, decryptText, sha256 } = require('../utils/crypto');
const emailService = require('../utils/email');
const { recordLogin } = require('../utils/visitors');
const { notifyAdmins } = require('../utils/notify');
const { LANGS } = require('../utils/partnerMessages');

// Compared against when an account doesn't exist, so failed sign-ins all take the same time
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

// Tailors and sellers use their portal as a phone app, so they stay signed in longer.
// "tv" (token version) lets a password change sign the account out everywhere.
const signIn = (user) => ({
  token: jwt.sign(
    { id: user.id, email: user.email, role: user.role, tv: Number(user.token_version) || 0 },
    process.env.JWT_SECRET,
    { expiresIn: ['tailor', 'vendor', 'admin'].includes(user.role) ? '180d' : '7d' }
  ),
  user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role }
});

// Register
router.post('/register', async (req, res) => {
  try {
    const { password } = req.body;
    const email = String(req.body.email || '').trim().toLowerCase();
    const full_name = String(req.body.full_name || '').trim().slice(0, 255);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const id = uuidv4();

    await pool.query(
      'INSERT INTO users (id, email, password, full_name, role) VALUES (?, ?, ?, ?, ?)',
      [id, email, hashedPassword, full_name, 'user']
    );

    notifyAdmins({ title: 'New customer account', body: `${full_name || 'Someone'} · ${email}`, url: '/Admin?tab=customers' });
    emailService.accountWelcome({ email, full_name });
    res.json(signIn({ id, email, full_name, role: 'user', token_version: 0 }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    // Customers sign in with email; staff accounts may also use their username
    const { email, password } = req.body;
    const login = String(req.body.login || email || '').trim();

    if (!login || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' });
    }

    const [users] = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR username = ? LIMIT 1', [login, login]);
    const user = users[0];
    // Same work whether or not the account exists, so response time doesn't reveal which emails are registered
    const isMatch = await bcrypt.compare(String(password), user?.password || DUMMY_HASH);
    if (!user || !user.password || !isMatch) {
      recordLogin(req, { user: user && user.password ? user : null, login, success: false, reason: user ? 'Wrong password' : 'Unknown account' });
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    if (user.is_active === false || user.is_active === 0) {
      recordLogin(req, { user, success: false, reason: 'Account blocked' });
      return res.status(403).json({ error: 'This account has been deactivated' });
    }

    // Admins with two-step sign-in must also enter the 6-digit code from their phone
    if (user.totp_enabled) {
      const mfaToken = jwt.sign({ id: user.id, purpose: 'mfa' }, process.env.JWT_SECRET, { expiresIn: '5m' });
      return res.json({ mfa_required: true, mfa_token: mfaToken });
    }
    recordLogin(req, { user, success: true });
    res.json(signIn(user));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// "Continue with Google" — the browser gets a signed ID token from Google; we check the signature
// and that it was issued for our own Client ID before trusting the email inside it.
// Switched on by GOOGLE_CLIENT_ID in backend/.env (from Google Cloud → Credentials).
let googleClient = null;
const googleClientId = () => String(process.env.GOOGLE_CLIENT_ID || '').trim();

router.get('/google/config', (req, res) => {
  res.json({ client_id: googleClientId() || null });
});

router.post('/google', async (req, res) => {
  try {
    const clientId = googleClientId();
    if (!clientId) return res.status(503).json({ error: "Google sign-in isn't switched on yet" });
    const credential = String(req.body?.credential || '');
    if (!credential) return res.status(400).json({ error: 'Missing Google sign-in' });

    let payload;
    try {
      if (!googleClient) {
        const { OAuth2Client } = require('google-auth-library');
        googleClient = new OAuth2Client(clientId);
      }
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      recordLogin(req, { login: 'google', success: false, reason: 'Bad Google token' });
      return res.status(401).json({ error: 'Google sign-in could not be confirmed. Please try again.' });
    }

    const email = String(payload?.email || '').trim().toLowerCase();
    if (!email || payload.email_verified !== true) {
      return res.status(400).json({ error: 'Your Google account email is not verified' });
    }

    const [users] = await pool.query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    let user = users[0];

    if (user) {
      // Staff keep their password (and two-step code for admins); Google is for shoppers only
      if (user.role && user.role !== 'user') {
        recordLogin(req, { user, success: false, reason: 'Google: staff account' });
        return res.status(403).json({ error: 'This is a staff account. Please sign in with your email and password.' });
      }
      if (user.is_active === false || user.is_active === 0) {
        recordLogin(req, { user, success: false, reason: 'Account blocked' });
        return res.status(403).json({ error: 'This account has been deactivated' });
      }
      // Fill in name and photo only if the customer never set them
      const name = String(payload.name || '').trim().slice(0, 255);
      const photo = String(payload.picture || '').slice(0, 1000);
      if ((!user.full_name && name) || (!user.profile_photo && photo)) {
        await pool.query(
          'UPDATE users SET full_name = COALESCE(NULLIF(full_name, \'\'), ?), profile_photo = COALESCE(NULLIF(profile_photo, \'\'), ?), updated_date = CURRENT_TIMESTAMP WHERE id = ?',
          [name || null, photo || null, user.id]
        );
        user = { ...user, full_name: user.full_name || name };
      }
    } else {
      // New customer: an account without a password (they can add one later with "Forgot password")
      const id = uuidv4();
      const full_name = String(payload.name || '').trim().slice(0, 255);
      await pool.query(
        'INSERT INTO users (id, email, password, full_name, role, profile_photo) VALUES (?, ?, NULL, ?, ?, ?)',
        [id, email, full_name, 'user', String(payload.picture || '').slice(0, 1000) || null]
      );
      user = { id, email, full_name, role: 'user', token_version: 0 };
      notifyAdmins({ title: 'New customer account (Google)', body: `${full_name || 'Someone'} · ${email}`, url: '/Admin?tab=customers' });
      emailService.accountWelcome({ email, full_name });
    }

    recordLogin(req, { user, success: true, reason: 'Google' });
    res.json({ ...signIn(user), created: !users[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Second step of sign-in for accounts with two-step sign-in
router.post('/login/mfa', async (req, res) => {
  try {
    let decoded;
    try {
      decoded = jwt.verify(String(req.body.mfa_token || ''), process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'The sign-in took too long. Please start again.' });
    }
    if (decoded.purpose !== 'mfa') return res.status(401).json({ error: 'Please start again' });
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [decoded.id]);
    const user = rows[0];
    if (!user?.totp_enabled || user.is_active === false) return res.status(401).json({ error: 'Please start again' });
    if (!verifyTotp(decryptText(user.totp_secret), req.body.code)) {
      recordLogin(req, { user, success: false, reason: 'Wrong 2-step code' });
      return res.status(400).json({ error: 'That code is not right. Check the time on your phone and try again.' });
    }
    recordLogin(req, { user, success: true, reason: '2-step' });
    res.json(signIn(user));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Forgot / reset password ----------

// Always answers the same way, so it can't be used to find out who has an account
router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const [rows] = email ? await pool.query('SELECT id, email, full_name, is_active FROM users WHERE LOWER(email) = ?', [email]) : [[]];
    const user = rows[0];
    if (user && user.is_active !== false && !user.email.endsWith('.local')) {
      const token = crypto.randomBytes(32).toString('base64url');
      await pool.query(
        "INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL '1 hour')",
        [uuidv4(), user.id, sha256(token)]
      );
      emailService.passwordReset(user, token);
    }
    res.json({ message: "If that email has an account, we've sent a link to reset the password. It works for 1 hour." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const [rows] = await pool.query(
      'SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()',
      [sha256(String(req.body.token || ''))]
    );
    const reset = rows[0];
    if (!reset) return res.status(400).json({ error: 'This link has expired or was already used. Ask for a new one.' });
    await pool.transaction(async (tx) => {
      await tx.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [reset.id]);
      // New password signs the account out on every other device
      await tx.query('UPDATE users SET password = ?, token_version = COALESCE(token_version, 0) + 1 WHERE id = ?',
        [await bcrypt.hash(password, 10), reset.user_id]);
    });
    res.json({ message: 'Password changed. You can sign in now.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Change password while signed in (needs the current password)
router.put('/me/password', auth, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    if (String(new_password || '').length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0] || !(await bcrypt.compare(String(current_password || ''), rows[0].password || DUMMY_HASH))) {
      return res.status(400).json({ error: 'Your current password is not right' });
    }
    await pool.query('UPDATE users SET password = ?, token_version = COALESCE(token_version, 0) + 1 WHERE id = ?',
      [await bcrypt.hash(String(new_password), 10), req.user.id]);
    const [fresh] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ message: 'Password changed. Other devices have been signed out.', ...signIn(fresh[0]) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Two-step sign-in (admins) ----------

router.get('/2fa', requireRole('admin'), async (req, res) => {
  const [rows] = await pool.query('SELECT totp_enabled FROM users WHERE id = ?', [req.user.id]);
  res.json({ enabled: Boolean(rows[0]?.totp_enabled) });
});

// Start setup: a new secret + QR code to scan with an authenticator app
router.post('/2fa/setup', requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT email, totp_enabled FROM users WHERE id = ?', [req.user.id]);
    if (rows[0]?.totp_enabled) return res.status(400).json({ error: 'Two-step sign-in is already on' });
    const secret = newTotpSecret();
    await pool.query('UPDATE users SET totp_secret = ? WHERE id = ?', [encryptText(secret), req.user.id]);
    const otpauth = `otpauth://totp/Kamistor:${encodeURIComponent(rows[0].email)}?secret=${secret}&issuer=Kamistor&digits=6&period=30`;
    res.json({ secret, qr: await QRCode.toDataURL(otpauth, { margin: 1, width: 220 }) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/2fa/enable', requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT totp_secret FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0]?.totp_secret) return res.status(400).json({ error: 'Start the setup first' });
    if (!verifyTotp(decryptText(rows[0].totp_secret), req.body.code)) return res.status(400).json({ error: 'That code is not right' });
    await pool.query('UPDATE users SET totp_enabled = TRUE WHERE id = ?', [req.user.id]);
    res.json({ message: 'Two-step sign-in is on' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/2fa/disable', requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT totp_secret, totp_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0]?.totp_enabled) return res.status(400).json({ error: 'Two-step sign-in is not on' });
    if (!verifyTotp(decryptText(rows[0].totp_secret), req.body.code)) return res.status(400).json({ error: 'That code is not right' });
    await pool.query('UPDATE users SET totp_enabled = FALSE, totp_secret = NULL WHERE id = ?', [req.user.id]);
    res.json({ message: 'Two-step sign-in is off' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user
// Keep a signed-in person signed in: a fresh token each time the app opens, so tailors and sellers
// are only signed out when they choose to (or change their password, or are blocked).
router.post('/refresh', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0]) return res.status(401).json({ error: 'Please sign in again' });
    res.json(signIn(rows[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT id, email, username, full_name, role, is_active, phone, profile_photo, birthday, store_credit, email_preferences, language FROM users WHERE id = ?',
      [req.user.id]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(users[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all users (admin only)
router.get('/users', auth, async (req, res) => {
  try {
    // Check if user has admin role
    const [currentUser] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
    if (currentUser.length === 0 || currentUser[0].role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    // Order count and spend count only paid, not cancelled/refunded orders
    const [users] = await pool.query(
      `SELECT u.id, u.email, u.username, u.full_name, u.role, u.phone, u.profile_photo, u.birthday, u.store_credit,
              u.created_date, COALESCE(u.is_active, TRUE) AS is_active,
              COUNT(o.id) AS paid_orders, COALESCE(SUM(o.total_amount), 0) AS total_spent, MAX(o.created_date) AS last_order_date
       FROM users u
       LEFT JOIN orders o ON LOWER(o.customer_email) = LOWER(u.email) AND o.payment_status = 'paid' AND o.status <> 'cancelled'
       GROUP BY u.id
       ORDER BY u.created_date DESC`
    );

    res.json(users.map(u => ({ ...u, paid_orders: Number(u.paid_orders), total_spent: Number(u.total_spent), store_credit: Number(u.store_credit) || 0 })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: block / unblock a customer, or set their store credit.
// Staff accounts are managed under Tailors & Staff; admins can't be changed here.
router.put('/users/:id', requireRole('admin'), async (req, res) => {
  try {
    if (req.params.id === req.user.id) return res.status(400).json({ error: "You can't change your own account here" });
    const [rows] = await pool.query('SELECT id, role FROM users WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Customer not found' });
    if (rows[0].role === 'admin') return res.status(403).json({ error: 'Admin accounts are managed under Tailors & Staff' });

    const sets = [];
    const params = [];
    if (req.body.is_active !== undefined) {
      sets.push('is_active = ?');
      params.push(req.body.is_active === true || req.body.is_active === 'true');
    }
    if (req.body.store_credit !== undefined) {
      const credit = Number(req.body.store_credit);
      if (!Number.isFinite(credit) || credit < 0 || credit > 100000) return res.status(400).json({ error: 'Store credit must be between $0 and $100,000' });
      sets.push('store_credit = ?');
      params.push(Math.round(credit * 100) / 100);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to change' });
    params.push(req.params.id);
    // A blocked account is signed out everywhere at once (the auth check reads is_active on every request)
    await pool.query(`UPDATE users SET ${sets.join(', ')}, updated_date = NOW() WHERE id = ?`, params);
    res.json({ message: 'Customer updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update current user
router.put('/me', auth, async (req, res) => {
  try {
    const { full_name, profile_photo, birthday, email_preferences, language } = req.body;
    
    // Build update query dynamically based on provided fields
    const updates = [];
    const values = [];
    
    if (full_name !== undefined) {
      updates.push('full_name = ?');
      values.push(full_name);
    }
    if (profile_photo !== undefined) {
      updates.push('profile_photo = ?');
      values.push(profile_photo);
    }
    if (birthday !== undefined) {
      updates.push('birthday = ?');
      values.push(birthday);
    }
    if (email_preferences !== undefined) {
      updates.push('email_preferences = ?');
      values.push(JSON.stringify(email_preferences));
    }
    // App language (tailor app: English, Dari, Pashto, Urdu); also used for their notifications
    if (language !== undefined) {
      if (!LANGS.includes(language)) return res.status(400).json({ error: 'Unknown language' });
      updates.push('language = ?');
      values.push(language);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    updates.push('updated_date = NOW()');
    values.push(req.user.id);
    
    await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    res.json({ message: 'Profile updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


