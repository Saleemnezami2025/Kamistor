// IndexNow: tells Bing, Yandex, Seznam, Naver and other engines at once when a page is added,
// changed or removed, so it is crawled within minutes instead of weeks. Bing's index also feeds
// ChatGPT search and Copilot answers. Google does not use IndexNow (it reads the sitemap).
//
// The key is public by design (served at /<key>.txt). Set INDEXNOW_KEY in .env, or one is
// derived from DATA_KEY (a one-way hash, so DATA_KEY itself is never exposed).
const crypto = require('crypto');

const SITE_URL = (process.env.SITE_URL || 'https://kamistor.com').replace(/\/+$/, '');

function indexNowKey() {
  const set = (process.env.INDEXNOW_KEY || '').trim();
  if (/^[a-zA-Z0-9-]{8,128}$/.test(set)) return set;
  const seed = process.env.DATA_KEY || process.env.JWT_SECRET || 'kamistor';
  return crypto.createHash('sha256').update(`indexnow:${seed}`).digest('hex').slice(0, 32);
}

// Only the live site pings (not local development or tests)
const enabled = () =>
  process.env.INDEXNOW !== 'off' &&
  (process.env.NODE_ENV === 'production' || process.env.INDEXNOW === 'on') &&
  /^https:\/\//.test(SITE_URL) && !/localhost|127\.0\.0\.1/.test(SITE_URL);

// Changes are collected for a short while and sent together
const pending = new Set();
let timer = null;

async function flush() {
  timer = null;
  const urlList = [...pending].slice(0, 10000);
  pending.clear();
  if (!urlList.length) return;
  const key = indexNowKey();
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE_URL).host, key, keyLocation: `${SITE_URL}/${key}.txt`, urlList }),
      signal: AbortSignal.timeout(15000)
    });
    if (res.status >= 400) console.warn(`[indexnow] ${res.status} for ${urlList.length} URL(s)`);
  } catch (error) {
    console.warn('[indexnow] not sent:', error.message);
  }
}

// paths: site paths ('/products/abc') or full URLs on this site
function pingIndexNow(paths = []) {
  if (!enabled()) return;
  for (const p of [].concat(paths)) {
    if (!p) continue;
    const url = /^https?:\/\//.test(p) ? p : `${SITE_URL}${p.startsWith('/') ? '' : '/'}${p}`;
    if (url.startsWith(SITE_URL)) pending.add(url);
  }
  if (pending.size && !timer) timer = setTimeout(flush, 30 * 1000);
}

// Serves the key file the engines check before accepting the pings
function mountIndexNow(app) {
  const key = indexNowKey();
  app.get(`/${key}.txt`, (req, res) => res.type('text/plain').set('Cache-Control', 'public, max-age=86400').send(key));
}

module.exports = { pingIndexNow, mountIndexNow, indexNowKey };
