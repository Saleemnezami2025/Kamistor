// Visitors & AI: where people come from, which AI assistant sent them, which AI crawlers read the site.
// Privacy: IP addresses are never stored. A visitor id is a hash that changes every day,
// and location is approximate (country / region / city).
const crypto = require('crypto');
const geoip = require('geoip-lite');
const pool = require('../config/db');

// AI assistants a shopper can click through from (referrer host or utm_source)
const AI_REFERRERS = [
  [/(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|^openai\.com$/, 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/, 'Perplexity'],
  [/^gemini\.google\.com$|^bard\.google\.com$/, 'Gemini'],
  [/^copilot\.microsoft\.com$|^copilot\.cloud\.microsoft$|^edgeservices\.bing\.com$/, 'Copilot'],
  [/(^|\.)claude\.ai$/, 'Claude'],
  [/(^|\.)meta\.ai$/, 'Meta AI'],
  [/^grok\.com$|(^|\.)x\.ai$/, 'Grok'],
  [/(^|\.)deepseek\.com$/, 'DeepSeek'],
  [/^chat\.mistral\.ai$/, 'Le Chat (Mistral)'],
  [/(^|\.)you\.com$/, 'You.com'],
  [/(^|\.)poe\.com$/, 'Poe'],
  [/(^|\.)phind\.com$/, 'Phind'],
  [/^duck\.ai$/, 'Duck.ai']
];

// Crawlers run by AI companies. purpose: "user" = fetched because a person asked the AI right now,
// "search" = building the AI's search index, "training" = collecting text for model training.
const AI_BOTS = [
  [/ChatGPT-User/i, 'ChatGPT-User', 'OpenAI', 'user'],
  [/OAI-SearchBot/i, 'OAI-SearchBot', 'OpenAI', 'search'],
  [/GPTBot/i, 'GPTBot', 'OpenAI', 'training'],
  [/Claude-User/i, 'Claude-User', 'Anthropic', 'user'],
  [/Claude-SearchBot/i, 'Claude-SearchBot', 'Anthropic', 'search'],
  [/ClaudeBot|anthropic-ai/i, 'ClaudeBot', 'Anthropic', 'training'],
  [/Perplexity-User/i, 'Perplexity-User', 'Perplexity', 'user'],
  [/PerplexityBot/i, 'PerplexityBot', 'Perplexity', 'search'],
  [/Google-CloudVertexBot/i, 'Google-CloudVertexBot', 'Google', 'user'],
  [/Googlebot/i, 'Googlebot', 'Google', 'search'],
  [/bingbot/i, 'Bingbot', 'Microsoft', 'search'],
  [/Applebot/i, 'Applebot', 'Apple', 'search'],
  [/DuckAssistBot/i, 'DuckAssistBot', 'DuckDuckGo', 'user'],
  [/MistralAI-User/i, 'MistralAI-User', 'Mistral', 'user'],
  [/meta-externalagent|meta-externalfetcher|FacebookBot/i, 'Meta-ExternalAgent', 'Meta', 'training'],
  [/Amazonbot/i, 'Amazonbot', 'Amazon', 'search'],
  [/Bytespider/i, 'Bytespider', 'ByteDance', 'training'],
  [/CCBot/i, 'CCBot', 'Common Crawl', 'training'],
  [/cohere-ai|cohere-training/i, 'Cohere', 'Cohere', 'training'],
  [/YouBot/i, 'YouBot', 'You.com', 'search']
];
const OTHER_BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse|curl|wget|python-requests|axios|node-fetch/i;

const clip = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);

function clientIp(req) {
  const ip = req.ip || req.socket?.remoteAddress || '';
  return ip.replace(/^::ffff:/, '');
}

const isLocal = (ip) => !ip || ip === '::1' || /^127\./.test(ip) || /^10\./.test(ip) || /^192\.168\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);

// Approximate location: host headers first (Cloudflare / Vercel), then the offline GeoLite database
function geo(req) {
  const h = req.headers;
  const country = h['cf-ipcountry'] || h['x-vercel-ip-country'];
  if (country && country !== 'XX') {
    return {
      country: clip(country, 2),
      region: clip(h['x-vercel-ip-country-region'] || h['cf-region'], 80),
      city: clip(decodeURIComponent(h['x-vercel-ip-city'] || h['cf-ipcity'] || ''), 120)
    };
  }
  const ip = clientIp(req);
  if (isLocal(ip)) return { country: null, region: null, city: 'Local network' };
  const g = geoip.lookup(ip);
  return g ? { country: g.country || null, region: g.region || null, city: g.city || null } : { country: null, region: null, city: null };
}

function device(ua = '') {
  const deviceType = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? 'Tablet' : /Mobi|iPhone|iPod|Android/i.test(ua) ? 'Phone' : 'Computer';
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
  return { device: deviceType, browser, os };
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; }
}

function aiSource(referrerHost, utmSource) {
  const candidates = [referrerHost, String(utmSource || '').toLowerCase().replace(/^www\./, '')].filter(Boolean);
  for (const c of candidates) {
    for (const [re, name] of AI_REFERRERS) if (re.test(c)) return name;
  }
  return null;
}

function aiBot(ua = '') {
  for (const [re, name, company, purpose] of AI_BOTS) if (re.test(ua)) return { bot: name, company, purpose };
  return null;
}
const isBot = (ua = '') => Boolean(aiBot(ua)) || OTHER_BOT.test(ua) || !ua;

// One-day visitor id: the same person on the same day counts once; it cannot follow anyone across days
function visitorHash(req) {
  const day = new Date().toISOString().slice(0, 10);
  const secret = process.env.JWT_SECRET || 'kamistor';
  return crypto.createHash('sha256').update(`${day}|${clientIp(req)}|${req.headers['user-agent'] || ''}|${secret}`).digest('hex').slice(0, 32);
}

// ---- recorders (never throw: analytics must not break the shop) ----
async function recordVisit(req, { path, referrer, utm = {}, userId = null }) {
  try {
    const ua = req.headers['user-agent'] || '';
    if (isBot(ua)) return;
    const refHost = hostOf(referrer);
    const ownHost = hostOf(`http://${req.headers.host || ''}`);
    const external = refHost && refHost !== ownHost && !/^localhost$|^127\./.test(refHost) ? refHost : null;
    const g = geo(req);
    const d = device(ua);
    await pool.query(
      `INSERT INTO site_visits (visitor_hash, user_id, path, referrer_host, utm_source, utm_medium, utm_campaign, ai_source, country, region, city, device, browser, os)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [visitorHash(req), userId, clip(path, 500), clip(external, 255), clip(utm.source, 100), clip(utm.medium, 100), clip(utm.campaign, 100),
        aiSource(external, utm.source), g.country, g.region, g.city, d.device, d.browser, d.os]
    );
  } catch (error) {
    console.error('[visitors] visit not recorded:', error.message);
  }
}

async function recordBot(req) {
  try {
    const b = aiBot(req.headers['user-agent'] || '');
    if (!b) return;
    await pool.query('INSERT INTO bot_visits (bot, company, purpose, path) VALUES (?, ?, ?, ?)', [b.bot, b.company, b.purpose, clip(req.originalUrl || req.url, 500)]);
  } catch (error) {
    console.error('[visitors] bot visit not recorded:', error.message);
  }
}

async function recordLogin(req, { user = null, login = null, success, reason = null }) {
  try {
    const g = geo(req);
    const d = device(req.headers['user-agent'] || '');
    await pool.query(
      `INSERT INTO login_events (user_id, login, role, success, reason, country, region, city, device, browser, os)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [user?.id || null, clip(user?.email || user?.username || login, 255), user?.role || null, Boolean(success), clip(reason, 40),
        g.country, g.region, g.city, d.device, d.browser, d.os]
    );
  } catch (error) {
    console.error('[visitors] login not recorded:', error.message);
  }
}

// Express middleware: count AI crawler page reads (pages, llms.txt, sitemap — not API calls or files)
function botWatcher(req, res, next) {
  if (req.method === 'GET' && !req.path.startsWith('/api/') && !req.path.startsWith('/uploads/') && !/\.(js|css|png|jpe?g|webp|svg|ico|woff2?|map|task|tflite|wasm)$/i.test(req.path)) {
    if (aiBot(req.headers['user-agent'] || '')) recordBot(req);
  }
  next();
}

module.exports = { recordVisit, recordBot, recordLogin, botWatcher, aiSource, aiBot, device, geo, isBot, AI_BOTS };
