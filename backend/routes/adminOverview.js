// Admin overview: what needs the owner's attention today, and whether payments/email are set up.
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const admin = require('../middleware/admin');

const LOW_STOCK = 3;
const count = async (sql, params = []) => Number((await pool.query(sql, params))[0][0]?.n || 0);

router.get('/attention', admin, async (req, res) => {
  try {
    const [
      toShip, unpaid, unpaidOld, customAction, applications, documents,
      productsReview, reports, messages, reviews, outOfStock, lowStock, designsReview, chatsWaiting
    ] = await Promise.all([
      // Paid but not on its way yet
      count(`SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'paid' AND status IN ('pending', 'confirmed', 'processing')`),
      count(`SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'pending' AND status <> 'cancelled'`),
      count(`SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'pending' AND status <> 'cancelled' AND created_date < NOW() - INTERVAL '2 days'`),
      count(`SELECT COUNT(*) AS n FROM custom_orders WHERE status IN ('pending', 'confirmed', 'quality_check', 'ready_to_ship')`),
      count(`SELECT COUNT(*) AS n FROM partner_applications WHERE status = 'pending'`),
      count(`SELECT COUNT(*) AS n FROM partner_documents WHERE status = 'pending'`),
      count(`SELECT COUNT(*) AS n FROM products WHERE approval_status = 'pending'`),
      count(`SELECT COUNT(*) AS n FROM listing_reports WHERE status = 'open'`),
      count(`SELECT COUNT(*) AS n FROM contact_messages WHERE is_read = FALSE`),
      count(`SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'`),
      count(`SELECT COUNT(*) AS n FROM products WHERE COALESCE(approval_status, 'approved') = 'approved' AND COALESCE(stock, 0) <= 0`),
      count(`SELECT COUNT(*) AS n FROM products WHERE COALESCE(approval_status, 'approved') = 'approved' AND stock > 0 AND stock <= ?`, [LOW_STOCK]),
      // Tailor designs waiting for Kamistor to review them and set a price
      count(`SELECT COUNT(*) AS n FROM custom_products WHERE tailor_id IS NOT NULL AND approval_status = 'pending'`),
      // Live chats where a customer asked for a person, or wrote since the team last looked
      count(`SELECT COUNT(*) AS n FROM chat_conversations WHERE status = 'waiting' OR (status = 'open' AND unread_admin > 0)`)
    ]);
    res.json({
      orders_to_ship: toShip,
      orders_unpaid: unpaid,
      orders_unpaid_old: unpaidOld,
      custom_orders_action: customAction,
      applications_waiting: applications,
      documents_pending: documents,
      products_review: productsReview,
      listing_reports_open: reports,
      messages_unread: messages,
      reviews_pending: reviews,
      products_out_of_stock: outOfStock,
      products_low_stock: lowStock,
      low_stock_level: LOW_STOCK,
      designs_review: designsReview,
      chats_waiting: chatsWaiting
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Which outside services are switched on. Never returns the keys themselves.
router.get('/setup-status', admin, async (req, res) => {
  const key = process.env.STRIPE_SECRET_KEY || '';
  res.json({
    stripe: {
      enabled: Boolean(key),
      mode: key.startsWith('sk_live_') || key.startsWith('rk_live_') ? 'live' : key ? 'test' : null,
      webhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET)
    },
    email: { enabled: Boolean(process.env.RESEND_API_KEY), from: process.env.EMAIL_FROM || null },
    push: { enabled: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) },
    site_url: process.env.SITE_URL || process.env.FRONTEND_URL || null
  });
});

module.exports = router;
