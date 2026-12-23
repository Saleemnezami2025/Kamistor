// Address help at checkout: suggestions while typing a US street address, and city/state from a ZIP code.
// Lookups go through this server (the shopper's browser never talks to the outside services) and are cached.
//   Suggestions: Photon (OpenStreetMap data, free, no key)  ·  ZIP codes: Zippopotam.us (free, no key)
// If a service is down the shopper simply types the address; nothing here blocks checkout.
const express = require('express');
const { stateCode } = require('../utils/tax');

const router = express.Router();
const UA = 'Kamistor-shop/1.0 (+https://kamistor.com)';

// Small in-memory cache (most shoppers type the same streets as they go)
const cache = new Map();
const remember = (key, value) => {
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  cache.set(key, { value, at: Date.now() });
  return value;
};
const recall = (key) => {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < 24 * 60 * 60 * 1000 ? hit.value : undefined;
};

const getJson = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
};

// GET /api/address/suggest?q=1600 Pennsylvania
router.get('/suggest', async (req, res) => {
  const q = String(req.query.q || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (q.length < 4 || !/[a-z]/i.test(q)) return res.json([]);
  const key = `s:${q.toLowerCase()}`;
  const cached = recall(key);
  if (cached) return res.json(cached);
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lang=en&layer=house&layer=street`;
    const data = await getJson(url);
    // The house number the shopper typed, kept when the map only knows the street
    const typedNumber = (q.match(/^\s*(\d+[a-z]?(?:-\d+)?)\b/i) || [])[1] || '';
    const seen = new Set();
    const out = [];
    for (const f of data.features || []) {
      const p = f.properties || {};
      if (p.countrycode !== 'US') continue;
      const street = p.street || (p.type === 'street' ? p.name : '');
      if (!street) continue;
      const number = p.housenumber || typedNumber;
      const line1 = [number, street].filter(Boolean).join(' ');
      const city = p.city || p.town || p.village || p.district || p.county || '';
      const state = stateCode(p.state) || '';
      const zip = String(p.postcode || '').slice(0, 10);
      const id = `${line1}|${city}|${state}|${zip}`.toLowerCase();
      if (seen.has(id) || !city || !state) continue;
      seen.add(id);
      out.push({ line1, city, state, zip, label: `${line1}, ${city}, ${state}${zip ? ` ${zip}` : ''}` });
      if (out.length >= 5) break;
    }
    res.json(remember(key, out));
  } catch (error) {
    res.json([]); // the shopper keeps typing by hand
  }
});

// GET /api/address/zip/95814 → { city, state }
router.get('/zip/:zip', async (req, res) => {
  const zip = String(req.params.zip || '').slice(0, 5);
  if (!/^\d{5}$/.test(zip)) return res.status(400).json({ error: 'Enter a 5-digit ZIP code' });
  const key = `z:${zip}`;
  const cached = recall(key);
  if (cached !== undefined) return cached ? res.json(cached) : res.status(404).json({ error: 'ZIP code not found' });
  try {
    const data = await getJson(`https://api.zippopotam.us/us/${zip}`);
    const place = (data.places || [])[0];
    const found = place ? { city: place['place name'], state: place['state abbreviation'] } : null;
    remember(key, found);
    return found ? res.json(found) : res.status(404).json({ error: 'ZIP code not found' });
  } catch (error) {
    if (/status 404/.test(error.message)) {
      remember(key, null);
      return res.status(404).json({ error: 'ZIP code not found' });
    }
    res.status(503).json({ error: 'ZIP lookup unavailable' });
  }
});

module.exports = router;
