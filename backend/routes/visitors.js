// Visitors & AI: page-view tracking (public) and the admin summary.
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { recordVisit } = require('../utils/visitors');

// The website reports each page a person opens. No IP is stored; see utils/visitors.js.
router.post('/track', async (req, res) => {
  const body = req.body || {};
  const path = String(body.path || '').slice(0, 500);
  // Admin and staff screens are not shop traffic
  if (!path.startsWith('/') || /^\/(Admin|Atelier|Seller)\b/i.test(path)) return res.status(204).end();
  let userId = null;
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (token) {
    try { userId = jwt.verify(token, process.env.JWT_SECRET).id || null; } catch { /* signed-out visitor */ }
  }
  recordVisit(req, { path, referrer: body.referrer, utm: body.utm || {}, userId });
  res.status(204).end();
});

const DAYS = [1, 7, 30, 90, 365];

router.get('/summary', admin, async (req, res) => {
  try {
    const days = DAYS.includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const since = `created_date > NOW() - make_interval(days => ${days})`;
    const q = async (sql) => (await pool.query(sql))[0];
    const [
      [totals], daily, countries, cities, pages, referrers, devices, browsers, ai, aiPages, bots, botPages, logins, recent
    ] = await Promise.all([
      q(`SELECT COUNT(*)::int AS views, COUNT(DISTINCT visitor_hash)::int AS visitors,
                COUNT(*) FILTER (WHERE ai_source IS NOT NULL)::int AS ai_views,
                COUNT(DISTINCT visitor_hash) FILTER (WHERE ai_source IS NOT NULL)::int AS ai_visitors,
                COUNT(DISTINCT country) FILTER (WHERE country IS NOT NULL)::int AS countries
         FROM site_visits WHERE ${since}`),
      q(`SELECT to_char((created_date AT TIME ZONE 'America/Los_Angeles')::date, 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS views, COUNT(DISTINCT visitor_hash)::int AS visitors,
                COUNT(DISTINCT visitor_hash) FILTER (WHERE ai_source IS NOT NULL)::int AS ai_visitors
         FROM site_visits WHERE ${since} GROUP BY 1 ORDER BY 1`),
      q(`SELECT COALESCE(country, 'XX') AS country, COUNT(DISTINCT visitor_hash)::int AS visitors, COUNT(*)::int AS views
         FROM site_visits WHERE ${since} GROUP BY 1 ORDER BY visitors DESC LIMIT 20`),
      q(`SELECT city, region, country, COUNT(DISTINCT visitor_hash)::int AS visitors
         FROM site_visits WHERE ${since} AND city IS NOT NULL GROUP BY 1, 2, 3 ORDER BY visitors DESC LIMIT 20`),
      q(`SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT visitor_hash)::int AS visitors
         FROM site_visits WHERE ${since} GROUP BY 1 ORDER BY views DESC LIMIT 20`),
      q(`SELECT referrer_host AS source, COUNT(DISTINCT visitor_hash)::int AS visitors
         FROM site_visits WHERE ${since} AND referrer_host IS NOT NULL GROUP BY 1 ORDER BY visitors DESC LIMIT 15`),
      q(`SELECT device AS name, COUNT(DISTINCT visitor_hash)::int AS visitors FROM site_visits WHERE ${since} GROUP BY 1 ORDER BY visitors DESC`),
      q(`SELECT browser AS name, COUNT(DISTINCT visitor_hash)::int AS visitors FROM site_visits WHERE ${since} GROUP BY 1 ORDER BY visitors DESC LIMIT 8`),
      q(`SELECT ai_source AS source, COUNT(*)::int AS views, COUNT(DISTINCT visitor_hash)::int AS visitors, MAX(created_date) AS last_seen
         FROM site_visits WHERE ${since} AND ai_source IS NOT NULL GROUP BY 1 ORDER BY visitors DESC`),
      q(`SELECT ai_source AS source, path, COUNT(*)::int AS views
         FROM site_visits WHERE ${since} AND ai_source IS NOT NULL GROUP BY 1, 2 ORDER BY views DESC LIMIT 30`),
      q(`SELECT bot, company, purpose, COUNT(*)::int AS hits, MAX(created_date) AS last_seen
         FROM bot_visits WHERE ${since} GROUP BY 1, 2, 3 ORDER BY hits DESC`),
      q(`SELECT bot, path, COUNT(*)::int AS hits FROM bot_visits WHERE ${since} GROUP BY 1, 2 ORDER BY hits DESC LIMIT 30`),
      q(`SELECT e.created_date, e.login, e.role, e.success, e.reason, e.country, e.region, e.city, e.device, e.browser, e.os, u.full_name
         FROM login_events e LEFT JOIN users u ON u.id = e.user_id
         WHERE e.${since} ORDER BY e.created_date DESC LIMIT 100`),
      q(`SELECT v.created_date, v.path, v.referrer_host, v.ai_source, v.country, v.region, v.city, v.device, v.browser, u.full_name, u.email
         FROM site_visits v LEFT JOIN users u ON u.id = v.user_id
         WHERE v.${since} ORDER BY v.created_date DESC LIMIT 40`)
    ]);
    res.json({ days, totals, daily, countries, cities, pages, referrers, devices, browsers, ai, aiPages, bots, botPages, logins, recent });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
