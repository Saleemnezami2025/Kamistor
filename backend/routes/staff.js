const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { tailorSummary } = require('../utils/earnings');
const { verificationOf } = require('./partners');

const STAFF_ROLES = ['tailor', 'admin'];
const PUBLIC_FIELDS = 'id, email, username, full_name, role, is_active, phone, created_date';

// Active work per tailor, so admin can balance assignments
const ACTIVE_STATUSES = ['assigned', 'cutting', 'stitching', 'finishing'];

// List staff accounts (admin)
router.get('/', admin, async (req, res) => {
  try {
    const [staff] = await pool.query(
      `SELECT ${PUBLIC_FIELDS} FROM users WHERE role IN (?) ORDER BY role, full_name`,
      [STAFF_ROLES]
    );
    const [load] = await pool.query(
      'SELECT assigned_tailor_id, COUNT(*) AS active FROM custom_orders WHERE status IN (?) GROUP BY assigned_tailor_id',
      [ACTIVE_STATUSES]
    );
    const loadMap = new Map(load.map(l => [l.assigned_tailor_id, Number(l.active)]));
    const result = [];
    for (const s of staff) {
      const { totals } = await tailorSummary(s.id);
      const [docs] = await pool.query('SELECT doc_type, status FROM partner_documents WHERE user_id = ?', [s.id]);
      result.push({
        ...s,
        is_active: Boolean(s.is_active),
        active_orders: loadMap.get(s.id) || 0,
        totals,
        verification: s.role === 'tailor' ? verificationOf('tailor', docs) : null
      });
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a staff account (admin) - tailors sign in with username or email
router.post('/', admin, async (req, res) => {
  try {
    const { full_name, username, email, password, phone } = req.body;
    const role = STAFF_ROLES.includes(req.body.role) ? req.body.role : 'tailor';
    const cleanUsername = String(username || '').trim().toLowerCase();

    if (!full_name || !cleanUsername || !password) {
      return res.status(400).json({ error: 'Name, username and password are required' });
    }
    if (!/^[a-z0-9._-]{3,50}$/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username can use 3-50 letters, numbers, dots, dashes or underscores' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    // Email is required by the users table; staff without email get an internal placeholder
    const loginEmail = (email || '').trim() || `${cleanUsername}@staff.kamistor.local`;

    const [existing] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [cleanUsername, loginEmail]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'That username or email is already in use' });
    }

    const id = uuidv4();
    await pool.query(
      `INSERT INTO users (id, email, username, password, full_name, role, is_admin, is_active, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, ?)`,
      [id, loginEmail, cleanUsername, await bcrypt.hash(password, 10), full_name, role, role === 'admin', phone || null]
    );

    const [rows] = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [id]);
    res.json({ ...rows[0], is_active: true, active_orders: 0 });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update a staff account: name, phone, active flag, role or password (admin)
router.put('/:id', admin, async (req, res) => {
  try {
    const { full_name, phone, is_active, role, password } = req.body;

    if (req.params.id === req.user.id && (is_active === false || (role && role !== 'admin'))) {
      return res.status(400).json({ error: "You can't deactivate or demote your own account" });
    }

    const updates = [];
    const values = [];
    if (full_name !== undefined) { updates.push('full_name = ?'); values.push(full_name); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone || null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(Boolean(is_active)); }
    if (role !== undefined && STAFF_ROLES.includes(role)) {
      updates.push('role = ?', 'is_admin = ?');
      values.push(role, role === 'admin');
    }
    if (password) {
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
      }
      // New password also signs them out on every device
      updates.push('password = ?', 'token_version = COALESCE(token_version, 0) + 1');
      values.push(await bcrypt.hash(password, 10));
    }
    if (updates.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    const [result] = await pool.query(
      `UPDATE users SET ${updates.join(', ')}, updated_date = NOW() WHERE id = ? AND role IN ('tailor', 'admin')`,
      [...values, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    // Keep the tailor's name on their orders in sync
    if (full_name !== undefined) {
      await pool.query('UPDATE custom_orders SET assigned_tailor_name = ? WHERE assigned_tailor_id = ?', [full_name, req.params.id]);
    }

    res.json({ message: 'Staff member updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
