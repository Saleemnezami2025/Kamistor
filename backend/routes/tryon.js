const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { parseJson } = require('../utils/json');

// AI virtual try-on via FASHN (https://docs.fashn.ai, model "tryon-max").
// The shopper's photo is passed straight through to FASHN as a data URI — Kamistor never writes it to disk.
// FASHN deletes generated images after 3 days. Set FASHN_API_KEY in backend/.env to switch this on.
const FASHN = 'https://api.fashn.ai/v1';
const KEY = () => process.env.FASHN_API_KEY;
const TRYON_CATEGORIES = ['women', 'men']; // never offered for kids' items

// Simple per-visitor limit so the feature can't run up the bill
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const usage = new Map();
const allow = (ip) => {
  const now = Date.now();
  const recent = (usage.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return false;
  recent.push(now);
  usage.set(ip, recent);
  return true;
};

const FRIENDLY = {
  ImageLoadError: "We couldn't read that photo. Please try a different JPG or PNG.",
  ContentModerationError: "That photo can't be used. Please try a different, everyday photo.",
  InputValidationError: 'Please use a clear photo (not too small, not a very long or wide image).',
  OutOfCredits: 'Try-on is temporarily unavailable. Please try again later.',
  RateLimitExceeded: 'Lots of people are trying things on right now. Please try again in a minute.',
  ConcurrencyLimitExceeded: 'Lots of people are trying things on right now. Please try again in a minute.'
};
const friendly = (name, fallback) => FRIENDLY[name] || fallback || 'Something went wrong creating your try-on. Please try again.';

// Product photos that live on this server must be sent as data URIs (FASHN can't reach localhost)
const productImageForFashn = (url) => {
  const m = String(url || '').match(/\/uploads\/([^/?#]+)$/);
  if (!m) return url;
  const file = path.join(__dirname, '..', 'uploads', path.basename(m[1]));
  if (!fs.existsSync(file)) return url;
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
};

// The on-device fitting room needs to read the product photo's pixels, which browsers only allow
// for same-origin or CORS images. This serves a product's own photo (never an arbitrary URL).
router.get('/garment/:productId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT images FROM products WHERE id = ?', [req.params.productId]);
    const index = Math.max(0, parseInt(req.query.i, 10) || 0);
    const url = parseJson(rows[0]?.images, [])[index];
    if (!url) return res.status(404).json({ error: 'No photo' });

    const local = String(url).match(/\/uploads\/([^/?#]+)$/);
    if (local) {
      const file = path.join(__dirname, '..', 'uploads', path.basename(local[1]));
      if (!fs.existsSync(file)) return res.status(404).json({ error: 'No photo' });
      res.set('Cache-Control', 'public, max-age=86400');
      return res.sendFile(file);
    }
    if (!/^https:\/\//.test(url)) return res.status(404).json({ error: 'No photo' });
    // Photo links can come from sellers: refuse private/internal addresses (also after redirects) and huge files
    const { res: r, buffer } = await require('./importer').safeFetch(url, { accept: 'image/*', maxBytes: 12 * 1024 * 1024 });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return res.status(502).json({ error: 'Photo unavailable' });
    res.set({ 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ error: 'Photo unavailable' });
  }
});

router.get('/config', (req, res) => {
  res.json({ enabled: Boolean(KEY()), categories: TRYON_CATEGORIES });
});

// Start a try-on: { product_id, image: "data:image/jpeg;base64,..." }
router.post('/', async (req, res) => {
  try {
    if (!KEY()) return res.status(503).json({ error: 'Try-on is not switched on yet.' });
    const { product_id, image } = req.body || {};
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(String(image || ''))) {
      return res.status(400).json({ error: 'Please choose a JPG or PNG photo.' });
    }
    const [rows] = await pool.query('SELECT name, category, images FROM products WHERE id = ?', [product_id]);
    const product = rows[0];
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (!TRYON_CATEGORIES.includes(product.category)) {
      return res.status(400).json({ error: "Try-on isn't available for this item." });
    }
    const garment = parseJson(product.images, [])[0];
    if (!garment) return res.status(400).json({ error: 'This item has no photo to try on.' });
    if (!allow(req.ip)) {
      return res.status(429).json({ error: "You've tried on a lot of outfits! Please come back in an hour." });
    }

    const r = await fetch(`${FASHN}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY()}` },
      body: JSON.stringify({
        model_name: 'tryon-max',
        inputs: {
          product_image: productImageForFashn(garment),
          model_image: image,
          generation_mode: 'fast',
          resolution: '1k',
          output_format: 'jpeg'
        }
      })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.id) {
      return res.status(r.status === 429 ? 429 : 502).json({ error: friendly(data.error, data.message) });
    }
    res.json({ id: data.id });
  } catch (error) {
    res.status(500).json({ error: friendly(null) });
  }
});

// Poll a try-on job
router.get('/:id', async (req, res) => {
  try {
    if (!KEY()) return res.status(503).json({ error: 'Try-on is not switched on yet.' });
    if (!/^[A-Za-z0-9-]{8,80}$/.test(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
    const r = await fetch(`${FASHN}/status/${req.params.id}`, { headers: { Authorization: `Bearer ${KEY()}` } });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: friendly(data.error, data.message) });
    if (data.status === 'completed') return res.json({ status: 'completed', image: (data.output || [])[0] || null });
    if (data.status === 'failed') return res.json({ status: 'failed', error: friendly(data.error?.name, data.error?.message) });
    res.json({ status: data.status || 'processing' });
  } catch (error) {
    res.status(500).json({ error: friendly(null) });
  }
});

module.exports = router;
