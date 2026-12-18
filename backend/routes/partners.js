const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const requireRole = require('../middleware/roles');
const { uploadDocuments, DOCS_DIR, removeFiles, encryptStoredFile, readStoredFile } = require('../config/privateUpload');
const { parseJson } = require('../utils/json');
const { notify, notifyAdmins } = require('../utils/notify');
const email = require('../utils/email');

// Documents we ask for. Required ones must be approved before an application is approved;
// the W-9 is needed before the first payout (US tax reporting).
const DOC_TYPES = {
  photo_id: 'Government photo ID',
  seller_permit: "Seller's permit or business licence",
  w9: 'IRS Form W-9',
  proof_of_address: 'Proof of address',
  work_sample: 'Work sample',
  other: 'Other document'
};
const REQUIRED_DOCS = { tailor: ['photo_id'], seller: ['photo_id', 'seller_permit'] };
const PAYOUT_DOCS = ['w9'];

const DEFAULT_COMMISSION = 10;

// Simple per-IP limit on public applications
const recent = new Map();
const tooMany = (ip) => {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter(t => now - t < 60 * 60 * 1000);
  list.push(now);
  recent.set(ip, list);
  return list.length > 5;
};

const optionalUser = (req) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) {
    return null;
  }
};

const clean = (v, max = 255) => String(v ?? '').trim().slice(0, max);
const toList = (v) => (Array.isArray(v) ? v : parseJson(v, typeof v === 'string' && v ? v.split(',') : [])).map(x => clean(x, 60)).filter(Boolean);

const publicDoc = (d) => ({
  id: d.id,
  created_date: d.created_date,
  doc_type: d.doc_type,
  label: DOC_TYPES[d.doc_type] || d.doc_type,
  original_name: d.original_name,
  mime_type: d.mime_type,
  size_bytes: d.size_bytes,
  status: d.status,
  review_note: d.review_note,
  reviewed_date: d.reviewed_date
});

// Which required documents are approved / still missing for a partner
const verificationOf = (type, docs) => {
  const approved = new Set(docs.filter(d => d.status === 'approved').map(d => d.doc_type));
  const uploaded = new Set(docs.filter(d => d.status !== 'rejected').map(d => d.doc_type));
  const required = REQUIRED_DOCS[type] || [];
  return {
    required: required.map(t => ({ doc_type: t, label: DOC_TYPES[t], uploaded: uploaded.has(t), approved: approved.has(t) })),
    payout: PAYOUT_DOCS.map(t => ({ doc_type: t, label: DOC_TYPES[t], uploaded: uploaded.has(t), approved: approved.has(t) })),
    verified: required.every(t => approved.has(t)),
    payout_ready: PAYOUT_DOCS.every(t => approved.has(t))
  };
};

const saveDocuments = async (files, { applicationId = null, userId = null }) => {
  const saved = [];
  for (const f of files) {
    const docType = String(f.fieldname || '').replace(/^doc_/, '');
    if (!DOC_TYPES[docType]) continue;
    const id = uuidv4();
    await encryptStoredFile(f.path);
    await pool.query(
      `INSERT INTO partner_documents (id, application_id, user_id, doc_type, file_name, original_name, mime_type, size_bytes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, applicationId, userId, docType, f.filename, clean(f.originalname), f.mimetype, f.size]
    );
    saved.push(id);
  }
  return saved;
};

const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 60) || 'shop';

const uniqueValue = async (base, sql) => {
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}${i + 1}`;
    const [rows] = await pool.query(sql, [candidate]);
    if (rows.length === 0) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};

const withUploads = (handler) => (req, res) => {
  uploadDocuments.any()(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be under 10 MB' : err.message });
    }
    try {
      await handler(req, res);
    } catch (error) {
      removeFiles(req.files);
      res.status(error.status || 500).json({ error: error.message });
    }
  });
};

const fail = (status, message) => Object.assign(new Error(message), { status });

// ---------- Public: apply ----------

router.get('/requirements', (req, res) => {
  res.json({
    doc_types: DOC_TYPES,
    required: REQUIRED_DOCS,
    payout: PAYOUT_DOCS,
    default_commission: DEFAULT_COMMISSION
  });
});

router.post('/applications', withUploads(async (req, res) => {
  const user = optionalUser(req);
  const b = req.body;
  const type = b.type === 'seller' ? 'seller' : b.type === 'tailor' ? 'tailor' : null;

  if (tooMany(req.ip)) throw fail(429, 'Too many applications from this connection. Please try again later.');
  if (!type) throw fail(400, 'Choose whether you are applying as a tailor or a seller');

  const fullName = clean(b.full_name);
  let applicantEmail = clean(b.email).toLowerCase();
  const phone = clean(b.phone, 50);
  if (!fullName || !phone || !clean(b.city) || !clean(b.state)) throw fail(400, 'Name, phone, city and state are required');
  if (type === 'seller' && !clean(b.business_name)) throw fail(400, 'Your shop or brand name is required');
  if (b.agree !== 'true' && b.agree !== true) throw fail(400, 'Please accept the partner terms');

  const docTypes = new Set((req.files || []).map(f => f.fieldname.replace(/^doc_/, '')));
  const missing = REQUIRED_DOCS[type].filter(t => !docTypes.has(t));
  if (missing.length) throw fail(400, `Please upload: ${missing.map(t => DOC_TYPES[t]).join(', ')}`);

  let userId = null;
  let passwordHash = null;
  if (user) {
    const [rows] = await pool.query('SELECT id, email, role FROM users WHERE id = ?', [user.id]);
    if (!rows[0]) throw fail(401, 'Please sign in again');
    if (rows[0].role !== 'user') throw fail(400, 'This account already has partner access');
    userId = rows[0].id;
    applicantEmail = rows[0].email;
  } else {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) throw fail(400, 'Enter a valid email address');
    const [existing] = await pool.query('SELECT id FROM users WHERE LOWER(email) = ?', [applicantEmail]);
    if (existing.length) throw fail(409, 'This email already has a Kamistor account. Sign in first, then apply.');
    if (String(b.password || '').length < 8) throw fail(400, 'Choose a password of at least 8 characters');
    passwordHash = await bcrypt.hash(String(b.password), 10);
  }

  const [pending] = await pool.query(
    "SELECT id FROM partner_applications WHERE LOWER(email) = ? AND type = ? AND status = 'pending'",
    [applicantEmail, type]
  );
  if (pending.length) throw fail(409, 'You already have an application waiting for review. We will be in touch soon.');

  const details = type === 'tailor'
    ? {
        experience_years: clean(b.experience_years, 10),
        specialties: toList(b.specialties),
        weekly_capacity: clean(b.weekly_capacity, 10),
        own_machine: b.own_machine === 'true',
        about: clean(b.about, 2000)
      }
    : {
        product_types: toList(b.product_types),
        product_count: clean(b.product_count, 20),
        ships_from: clean(b.ships_from, 255),
        about: clean(b.about, 2000)
      };

  const id = uuidv4();
  await pool.query(
    `INSERT INTO partner_applications (id, type, full_name, email, phone, city, state, business_name, website, details, user_id, password_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, type, fullName, applicantEmail, phone, clean(b.city, 100), clean(b.state, 50),
      clean(b.business_name) || null, clean(b.website, 500) || null, JSON.stringify(details), userId, passwordHash]
  );
  await saveDocuments(req.files || [], { applicationId: id, userId });

  email.partnerApplicationReceived({ type, full_name: fullName, email: applicantEmail });
  notifyAdmins({
    title: `New ${type} application`,
    body: `${fullName}${b.business_name ? ` · ${clean(b.business_name)}` : ''} · ${clean(b.city)}, ${clean(b.state)}`,
    url: '/Admin?tab=applications'
  });
  res.json({ id, message: 'Application received' });
}));

// ---------- Partner: my documents ----------

router.get('/documents/mine', requireRole('tailor', 'vendor'), async (req, res) => {
  try {
    const [docs] = await pool.query('SELECT * FROM partner_documents WHERE user_id = ? ORDER BY created_date DESC', [req.user.id]);
    const type = req.user.role === 'vendor' ? 'seller' : 'tailor';
    res.json({ documents: docs.map(publicDoc), verification: verificationOf(type, docs), doc_types: DOC_TYPES });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/documents', requireRole('tailor', 'vendor'), withUploads(async (req, res) => {
  const files = (req.files || []).filter(f => DOC_TYPES[f.fieldname.replace(/^doc_/, '')]);
  if (!files.length) throw fail(400, 'Choose a document to upload');
  await saveDocuments(files, { userId: req.user.id });
  notifyAdmins({
    title: 'New document to verify',
    body: `${req.user.full_name} uploaded ${files.map(f => DOC_TYPES[f.fieldname.replace(/^doc_/, '')]).join(', ')}`,
    url: '/Admin?tab=applications'
  });
  res.json({ message: 'Uploaded' });
}));

// View a document file: admins, or the person it belongs to
router.get('/documents/:id/file', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM partner_documents WHERE id = ?', [req.params.id]);
    const doc = rows[0];
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const [users] = await pool.query('SELECT role, is_active FROM users WHERE id = ?', [req.user.id]);
    const isAdmin = users[0]?.role === 'admin' && users[0]?.is_active !== false;
    if (!isAdmin && doc.user_id !== req.user.id) return res.status(403).json({ error: 'Not allowed' });

    const filePath = path.join(DOCS_DIR, path.basename(doc.file_name));
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' });
    const content = await readStoredFile(doc.file_name);
    res.set({
      'Content-Type': doc.mime_type,
      'Content-Disposition': `inline; filename="${String(doc.original_name || 'document').replace(/[^\w.-]/g, '_')}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox"
    });
    res.send(content);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- Admin ----------

router.get('/applications', admin, async (req, res) => {
  try {
    const [apps] = await pool.query('SELECT * FROM partner_applications ORDER BY (status = \'pending\') DESC, created_date DESC');
    const [docs] = await pool.query('SELECT * FROM partner_documents WHERE application_id IS NOT NULL');
    res.json(apps.map(a => {
      const own = docs.filter(d => d.application_id === a.id);
      const { password_hash, ...rest } = a;
      return {
        ...rest,
        details: parseJson(a.details, {}),
        documents: own.map(publicDoc),
        verification: verificationOf(a.type, own)
      };
    }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Documents uploaded by approved partners that still need checking (e.g. a W-9 added later)
router.get('/documents/pending', admin, async (req, res) => {
  try {
    const [docs] = await pool.query(
      `SELECT d.*, u.full_name, u.role, v.store_name FROM partner_documents d
       JOIN users u ON u.id = d.user_id LEFT JOIN vendors v ON v.user_id = u.id
       WHERE d.status = 'pending' AND (d.application_id IS NULL
         OR d.application_id IN (SELECT id FROM partner_applications WHERE status = 'approved'))
       ORDER BY d.created_date`
    );
    res.json(docs.map(d => ({ ...publicDoc(d), owner: d.store_name || d.full_name, owner_role: d.role === 'vendor' ? 'Seller' : 'Tailor' })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Documents of an approved partner (tailor or seller account)
router.get('/documents', admin, async (req, res) => {
  try {
    const [users] = await pool.query('SELECT id, role FROM users WHERE id = ?', [req.query.user_id]);
    if (!users[0]) return res.status(404).json({ error: 'User not found' });
    const [docs] = await pool.query('SELECT * FROM partner_documents WHERE user_id = ? ORDER BY created_date DESC', [users[0].id]);
    const type = users[0].role === 'vendor' ? 'seller' : 'tailor';
    res.json({ documents: docs.map(publicDoc), verification: verificationOf(type, docs) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/documents/:id/review', admin, async (req, res) => {
  try {
    const status = ['approved', 'rejected', 'pending'].includes(req.body.status) ? req.body.status : null;
    if (!status) return res.status(400).json({ error: 'Choose approve or reject' });
    const note = clean(req.body.note, 1000) || null;
    const [rows] = await pool.query(
      `UPDATE partner_documents SET status = ?, review_note = ?, reviewed_by = ?, reviewed_date = NOW()
       WHERE id = ? RETURNING *`,
      [status, note, req.user.full_name || req.user.email, req.params.id]
    );
    const doc = rows.rows?.[0];
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (doc.user_id && status !== 'pending') {
      const portal = (await pool.query('SELECT role FROM users WHERE id = ?', [doc.user_id]))[0][0]?.role === 'vendor' ? '/Seller' : '/Atelier';
      notify(doc.user_id, {
        key: status === 'approved' ? 'doc_ok' : 'doc_bad', vars: { doc: doc.doc_type, note: status === 'rejected' ? note || '' : '' },
        title: status === 'approved' ? 'Document verified' : 'Document needs attention',
        body: `${DOC_TYPES[doc.doc_type] || doc.doc_type}${status === 'rejected' && note ? `: ${note}` : status === 'approved' ? ' was approved.' : ' was not accepted. Please upload a new one.'}`,
        url: `${portal}?tab=documents`
      });
    }
    res.json(publicDoc(doc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Approve: creates the tailor or seller account (or upgrades the applicant's customer account)
router.put('/applications/:id/approve', admin, async (req, res) => {
  try {
    const [apps] = await pool.query('SELECT * FROM partner_applications WHERE id = ?', [req.params.id]);
    const app = apps[0];
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (app.status === 'approved') return res.status(400).json({ error: 'Already approved' });

    const [docs] = await pool.query('SELECT * FROM partner_documents WHERE application_id = ?', [app.id]);
    const verification = verificationOf(app.type, docs);
    if (!verification.verified && req.body.skip_verification !== true) {
      return res.status(400).json({
        error: `Verify the required documents first: ${verification.required.filter(r => !r.approved).map(r => r.label).join(', ')}`
      });
    }

    const role = app.type === 'seller' ? 'vendor' : 'tailor';
    const commission = Math.min(50, Math.max(0, Number(req.body.commission_rate ?? DEFAULT_COMMISSION)));
    let userId = app.user_id;
    let username = null;

    await pool.transaction(async (tx) => {
      if (userId) {
        const [u] = await tx.query('SELECT id, role, username FROM users WHERE id = ?', [userId]);
        if (!u[0]) throw fail(400, 'The applicant account no longer exists');
        if (u[0].role !== 'user') throw fail(400, `This account is already a ${u[0].role}`);
        await tx.query('UPDATE users SET role = ?, phone = COALESCE(phone, ?) WHERE id = ?', [role, app.phone, userId]);
        username = u[0].username;
      } else {
        const [taken] = await tx.query('SELECT id FROM users WHERE LOWER(email) = ?', [app.email.toLowerCase()]);
        if (taken.length) throw fail(409, 'Someone has registered with this email since applying. Ask them to apply while signed in.');
        const base = slugify(app.full_name).replace(/-/g, '.').slice(0, 30) || 'partner';
        username = await uniqueValue(base, 'SELECT id FROM users WHERE username = ?');
        userId = uuidv4();
        await tx.query(
          `INSERT INTO users (id, email, username, password, full_name, role, is_admin, is_active, phone)
           VALUES (?, ?, ?, ?, ?, ?, FALSE, TRUE, ?)`,
          [userId, app.email, username, app.password_hash, app.full_name, role, app.phone]
        );
      }
      if (role === 'vendor') {
        const slug = await uniqueValue(slugify(app.business_name || app.full_name), 'SELECT id FROM vendors WHERE slug = ?');
        await tx.query(
          `INSERT INTO vendors (id, user_id, store_name, slug, description, location, commission_rate)
           VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user_id) DO NOTHING`,
          [uuidv4(), userId, app.business_name || app.full_name, slug, parseJson(app.details, {}).about || null,
            [app.city, app.state].filter(Boolean).join(', '), commission]
        );
      }
      await tx.query('UPDATE partner_documents SET user_id = ? WHERE application_id = ?', [userId, app.id]);
      await tx.query(
        `UPDATE partner_applications SET status = 'approved', user_id = ?, password_hash = NULL, admin_note = ?,
           reviewed_by = ?, reviewed_date = NOW() WHERE id = ?`,
        [userId, clean(req.body.note, 1000) || null, req.user.full_name || req.user.email, app.id]
      );
    });

    email.partnerApplicationDecision({ ...app, approved: true, username, commission });
    notify(userId, {
      ...(role === 'vendor' ? {} : { key: 'welcome_tailor' }),
      title: 'Welcome to Kamistor',
      body: role === 'vendor' ? 'Your seller account is ready. Add your first product.' : 'Your tailor account is ready. New orders will appear here.',
      url: role === 'vendor' ? '/Seller' : '/Atelier'
    });
    res.json({ message: 'Approved', user_id: userId, username, role });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

router.put('/applications/:id/reject', admin, async (req, res) => {
  try {
    const note = clean(req.body.note, 1000) || null;
    const [rows] = await pool.query(
      `UPDATE partner_applications SET status = 'rejected', password_hash = NULL, admin_note = ?, reviewed_by = ?, reviewed_date = NOW()
       WHERE id = ? AND status = 'pending' RETURNING *`,
      [note, req.user.full_name || req.user.email, req.params.id]
    );
    const app = rows.rows?.[0];
    if (!app) return res.status(400).json({ error: 'Only pending applications can be declined' });
    email.partnerApplicationDecision({ ...app, approved: false, note });
    res.json({ message: 'Declined' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
module.exports.verificationOf = verificationOf;
module.exports.DOC_TYPES = DOC_TYPES;
