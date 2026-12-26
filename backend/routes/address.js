// Address help at checkout: suggestions while typing a street address (any country), and city/state from a
// ZIP or postal code.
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

// GET /api/address/suggest?q=221B Baker Street&country=GB  (country optional: only that country's addresses)
router.get('/suggest', async (req, res) => {
  const q = String(req.query.q || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const country = /^[a-z]{2}$/i.test(String(req.query.country || '')) ? String(req.query.country).toUpperCase() : '';
  if (q.length < 4 || !/\p{L}/u.test(q)) return res.json([]);
  const key = `s:${country}:${q.toLowerCase()}`;
  const cached = recall(key);
  if (cached) return res.json(cached);
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${country ? 20 : 10}&lang=en&layer=house&layer=street`;
    const data = await getJson(url);
    // The house number the shopper typed, kept when the map only knows the street
    const typedNumber = (q.match(/^\s*(\d+[a-z]?(?:-\d+)?)\b/i) || [])[1] || '';
    const seen = new Set();
    const out = [];
    for (const f of data.features || []) {
      const p = f.properties || {};
      const cc = String(p.countrycode || '').toUpperCase();
      if (!cc || (country && cc !== country)) continue;
      const street = p.street || (p.type === 'street' ? p.name : '');
      if (!street) continue;
      const number = p.housenumber || typedNumber;
      const line1 = [number, street].filter(Boolean).join(' ');
      const city = p.city || p.town || p.village || p.district || p.county || '';
      // US: the state's postal code (tax uses it); elsewhere the region's name as the map has it
      const state = cc === 'US' ? stateCode(p.state) || '' : String(p.state || '').slice(0, 80);
      const zip = String(p.postcode || '').slice(0, 12);
      const id = `${line1}|${city}|${state}|${zip}|${cc}`.toLowerCase();
      if (seen.has(id) || !city || (cc === 'US' && !state)) continue;
      seen.add(id);
      out.push({ line1, city, state, zip, country_code: cc, label: [line1, city, [state, zip].filter(Boolean).join(' '), cc].filter(Boolean).join(', ') });
      if (out.length >= 5) break;
    }
    res.json(remember(key, out));
  } catch (error) {
    res.json([]); // the shopper keeps typing by hand
  }
});

// Zippopotam.us knows these countries. Not used for the UK and Ireland: there it returns landmarks
// ("Westminster Abbey") rather than towns. For Canada it only knows the first part (M5V).
const ZIP_COUNTRIES = new Set('AD AR AS AT AU BD BE BG BR CA CH CZ DE DK DO ES FI FO FR GF GG GL GP GT GU HR HU IM IN IS IT JE JP LI LK LT LU LV MC MD MH MK MP MQ MT MX MY NL NO NZ PH PK PL PM PR PT RE RU SE SI SJ SK SM TH TR US VA VI YT ZA'.split(' '));
const zipForLookup = (country, zip) => {
  const z = String(zip || '').trim().toUpperCase();
  if (country === 'US') return z.slice(0, 5);
  if (country === 'GB' || country === 'IE') return z.includes(' ') ? z.split(' ')[0] : z.slice(0, Math.max(2, z.length - 3));
  if (country === 'CA') return z.replace(/\s+/g, '').slice(0, 3);
  return z.replace(/\s+/g, '');
};

// GET /api/address/zip/95814 → { city, state }   (?country=GB for other countries)
router.get('/zip/:zip', async (req, res) => {
  const country = /^[a-z]{2}$/i.test(String(req.query.country || '')) ? String(req.query.country).toUpperCase() : 'US';
  const zip = zipForLookup(country, req.params.zip);
  if (country === 'US' && !/^\d{5}$/.test(zip)) return res.status(400).json({ error: 'Enter a 5-digit ZIP code' });
  if (!ZIP_COUNTRIES.has(country) || !/^[A-Z0-9-]{2,10}$/.test(zip)) return res.status(404).json({ error: 'Postal code not found' });
  const key = `z:${country}:${zip}`;
  const cached = recall(key);
  if (cached !== undefined) return cached ? res.json(cached) : res.status(404).json({ error: 'ZIP code not found' });
  try {
    const data = await getJson(`https://api.zippopotam.us/${country.toLowerCase()}/${encodeURIComponent(zip)}`);
    const place = (data.places || [])[0];
    const found = place ? { city: place['place name'], state: country === 'US' ? place['state abbreviation'] : (place.state || '') } : null;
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
