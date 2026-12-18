const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { sellerSummary, tailorSummary, currentMonth, round2 } = require('../utils/earnings');
const { verificationOf } = require('./partners');
const { notify } = require('../utils/notify');
const { openField } = require('../utils/crypto');

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthName = (period) => new Date(`${period}-15T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

const docsOf = async (userId, type) => {
  const [docs] = await pool.query('SELECT doc_type, status FROM partner_documents WHERE user_id = ?', [userId]);
  return verificationOf(type, docs);
};

// Everyone to pay for one month: sellers (sales − commission + shipping share) and tailors (garment fees)
router.get('/', admin, async (req, res) => {
  try {
    const period = PERIOD.test(req.query.period || '') ? req.query.period : currentMonth();
    const rows = [];

    const [vendors] = await pool.query(
      'SELECT v.*, u.full_name, u.email FROM vendors v JOIN users u ON u.id = v.user_id ORDER BY v.store_name'
    );
    for (const v of vendors) {
      const { months, totals } = await sellerSummary(v);
      const m = months.find(x => x.period === period);
      if (!m) continue; // only people who earned (or were paid) in this month
      rows.push({
        payee_id: v.id,
        payee_type: 'seller',
        name: v.store_name,
        person: v.full_name,
        email: v.email,
        count: m?.count || 0,
        gross: m?.gross || 0,
        commission: m?.commission || 0,
        amount: m?.amount || 0,
        payout: m?.payout || null,
        payout_method: v.payout_method,
        payout_details: openField(v.payout_details),
        balance: totals.balance,
        verification: await docsOf(v.user_id, 'seller')
      });
    }

    const [tailors] = await pool.query(
      `SELECT DISTINCT u.id, u.full_name, u.email FROM users u
       WHERE u.role = 'tailor' OR u.id IN (SELECT assigned_tailor_id FROM custom_orders WHERE completed_date IS NOT NULL)
       ORDER BY u.full_name`
    );
    for (const t of tailors) {
      const { months, totals } = await tailorSummary(t.id);
      const m = months.find(x => x.period === period);
      if (!m) continue; // only people who earned (or were paid) in this month
      rows.push({
        payee_id: t.id,
        payee_type: 'tailor',
        name: t.full_name,
        person: t.full_name,
        email: t.email,
        count: m?.count || 0,
        gross: m?.amount || 0,
        commission: 0,
        amount: m?.amount || 0,
        payout: m?.payout || null,
        balance: totals.balance,
        verification: await docsOf(t.id, 'tailor')
      });
    }

    const due = rows.filter(r => !r.payout);
    res.json({
      period,
      current: currentMonth(),
      rows,
      totals: {
        to_pay: round2(due.reduce((s, r) => s + r.amount, 0)),
        paid: round2(rows.reduce((s, r) => s + (r.payout ? Number(r.payout.amount) : 0), 0)),
        commission: round2(rows.reduce((s, r) => s + r.commission, 0))
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Record that a seller or tailor has been paid for a month
router.post('/', admin, async (req, res) => {
  try {
    const { payee_id, payee_type, period } = req.body;
    const amount = round2(req.body.amount);
    if (!['seller', 'tailor'].includes(payee_type) || !payee_id) return res.status(400).json({ error: 'Choose who to pay' });
    if (!PERIOD.test(period || '')) return res.status(400).json({ error: 'Choose the month' });
    if (!(amount > 0)) return res.status(400).json({ error: 'Enter the amount paid' });

    let userId = payee_id;
    if (payee_type === 'seller') {
      const [v] = await pool.query('SELECT user_id FROM vendors WHERE id = ?', [payee_id]);
      if (!v[0]) return res.status(404).json({ error: 'Seller not found' });
      userId = v[0].user_id;
    }
    const id = uuidv4();
    await pool.query(
      `INSERT INTO payouts (id, payee_id, payee_type, period, amount, method, reference, note, paid_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, payee_id, payee_type, period, amount, String(req.body.method || '').slice(0, 50) || null,
        String(req.body.reference || '').slice(0, 255) || null, String(req.body.note || '').slice(0, 1000) || null,
        req.user.full_name || req.user.email]
    );
    notify(userId, {
      key: 'paid', vars: { amount, period, method: req.body.method ? String(req.body.method).replace(/_/g, ' ') : '' },
      title: `You've been paid $${amount.toFixed(2)}`,
      body: `Payment for ${monthName(period)}${req.body.method ? ` by ${String(req.body.method).replace(/_/g, ' ')}` : ''}.`,
      url: payee_type === 'seller' ? '/Seller?tab=payments' : '/Atelier?tab=earnings'
    });
    res.json({ id, message: 'Payment recorded' });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'This month is already marked as paid' });
    res.status(500).json({ error: error.message });
  }
});

// Year-end summary for the accountant (CSV): what each seller and tailor was paid, W-9 status and
// which 1099 form may apply. Thresholds: 1099-NEC $600 (paid in 2025) / $2,000 (from 2026);
// 1099-K over $20,000 and over 200 sales. Confirm with a CPA.
router.get('/tax-summary.csv', admin, async (req, res) => {
  try {
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : String(new Date().getFullYear());
    const [vendors] = await pool.query('SELECT v.id, v.store_name, v.user_id, u.full_name, u.email FROM vendors v JOIN users u ON u.id = v.user_id');
    const [tailors] = await pool.query("SELECT DISTINCT u.id, u.full_name, u.email FROM users u WHERE u.role = 'tailor' OR u.id IN (SELECT payee_id FROM payouts WHERE payee_type = 'tailor')");
    const [paid] = await pool.query('SELECT payee_id, payee_type, SUM(amount) AS total, COUNT(*) AS payments FROM payouts WHERE period LIKE ? GROUP BY payee_id, payee_type', [`${year}-%`]);
    const paidOf = (id, type) => paid.find(p => p.payee_id === id && p.payee_type === type);
    const necLimit = Number(year) >= 2026 ? 2000 : 600;
    const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Type', 'Name', 'Shop', 'Email', `Paid in ${year}`, 'Sales in year', 'Orders in year', 'W-9 verified', 'Form to check with CPA']];

    for (const v of vendors) {
      const p = paidOf(v.id, 'seller');
      const { lines } = await sellerSummary(v);
      const yearLines = lines.filter(l => l.counts && String(l.period || '').startsWith(year));
      const sales = round2(yearLines.reduce((s, l) => s + l.gross, 0));
      if (!p && !yearLines.length) continue;
      const w9 = (await docsOf(v.user_id, 'seller')).payout_ready;
      rows.push(['Seller', v.full_name, v.store_name, v.email, round2(p?.total), sales, yearLines.length, w9 ? 'Yes' : 'No',
        sales > 20000 && yearLines.length > 200 ? '1099-K' : 'Below 1099-K threshold']);
    }
    for (const t of tailors) {
      const p = paidOf(t.id, 'tailor');
      if (!p) continue;
      const w9 = (await docsOf(t.id, 'tailor')).payout_ready;
      rows.push(['Tailor', t.full_name, '', t.email, round2(p.total), '', '', w9 ? 'Yes' : 'No',
        Number(p.total) >= necLimit ? `1099-NEC (+ CA DE 542)` : `Below $${necLimit} 1099-NEC threshold`]);
    }
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kamistor-payouts-${year}.csv"` });
    res.send(rows.map(r => r.map(csvCell).join(',')).join('\r\n'));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Undo a payment recorded by mistake
router.delete('/:id', admin, async (req, res) => {
  try {
    await pool.query('DELETE FROM payouts WHERE id = ?', [req.params.id]);
    res.json({ message: 'Removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
