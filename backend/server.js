const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { securityHeaders, uploadHeaders, hideServerErrors, rateLimit, corsOrigins } = require('./middleware/security');

const app = express();
app.disable('x-powered-by');
// Behind a hosting proxy (Render, Railway, Nginx…) set TRUST_PROXY=1 so rate limits see the visitor's real IP
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

// Middleware
app.use(securityHeaders);
app.use(hideServerErrors);
app.use(cors({
  origin: corsOrigins(), // any origin in development; only the site's own address in production
  credentials: true,
  // X-Order-Key: a guest's private key for their own order (utils/orderAccess.js)
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Order-Key', 'X-Chat-Key']
}));
// Stripe webhooks must receive the raw body for signature checks, so this route comes before express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), require('./routes/payments').webhook);
// Paid photo try-on (when switched on): one visitor can't run up the bill
app.post('/api/try-on', rateLimit({ windowMs: 60 * 60 * 1000, max: 20 }));
// Try-on uploads carry a photo, so this route gets a larger body limit (mounted before the default parser)
app.use('/api/try-on', express.json({ limit: '15mb' }), require('./routes/tryon'));
app.use(express.json());

// Slow down password guessing and form spam
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: (req) => `${req.ip}|${String(req.body?.login || req.body?.email || '').toLowerCase()}` }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 40 }));
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }));
app.use('/api/auth/google', rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }));
// File uploads: one account can't fill the disk
app.use('/api/upload', rateLimit({ windowMs: 60 * 60 * 1000, max: 150 }));
// Live chat: shoppers can start a few chats and send a message every couple of seconds at most
app.post('/api/chat/start', rateLimit({ windowMs: 60 * 60 * 1000, max: 20 }));
// Address suggestions at checkout (each keystroke pause is one lookup)
app.use('/api/address', rateLimit({ windowMs: 60 * 1000, max: 60 }));
app.use('/api/shipping/quote', rateLimit({ windowMs: 60 * 1000, max: 60 }));
app.post(/^\/api\/chat\/[^/]+\/(messages|human)$/, rateLimit({ windowMs: 60 * 1000, max: 30 }));
// Order tracking is public, so limit how fast numbers can be tried
app.use(['/api/orders/track', '/api/custom-orders/track'], rateLimit({ windowMs: 15 * 60 * 1000, max: 40 }));
// Guest bag checks and payment start/cancel
app.use(['/api/cart/validate', '/api/payments/checkout', '/api/payments/cancel'], rateLimit({ windowMs: 15 * 60 * 1000, max: 120 }));
app.use(['/api/auth/forgot-password', '/api/auth/reset-password'], rateLimit({ windowMs: 60 * 60 * 1000, max: 8 }));
// Only the public forms are limited — the admin reading the inbox is not
app.post(['/api/messages/contact', '/api/messages/newsletter', '/api/messages/stock-alert', '/api/messages/report-listing'], rateLimit({ windowMs: 60 * 60 * 1000, max: 15 }));
app.post('/api/visitors/track', rateLimit({ windowMs: 60 * 60 * 1000, max: 600 }));

// Count AI crawlers (GPTBot, ClaudeBot, PerplexityBot...) reading pages, llms.txt and the sitemap
app.use(require('./utils/visitors').botWatcher);
app.post('/api/orders', rateLimit({ windowMs: 60 * 60 * 1000, max: 30 }));
app.post('/api/custom-orders', rateLimit({ windowMs: 60 * 60 * 1000, max: 15 }));

// Serve static files from uploads directory
app.use('/uploads', uploadHeaders, express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/wishlist', require('./routes/wishlist'));
app.use('/api/custom-products', require('./routes/customProducts'));
app.use('/api/custom-orders', require('./routes/customOrders'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/referrals', require('./routes/referrals'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/style-profiles', require('./routes/styleProfiles'));
app.use('/api/staff', require('./routes/staff'));
app.use('/api/import', require('./routes/importer'));
app.use('/api/payments', require('./routes/payments').router);
app.use('/api/partners', require('./routes/partners'));
app.use('/api/vendors', require('./routes/vendors'));
app.use('/api/payouts', require('./routes/payouts'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/adminOverview'));
app.use('/api/home-tiles', require('./routes/homeTiles'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/address', require('./routes/address'));
app.use('/api/shipping', require('./routes/shipping'));
app.use('/api/visitors', require('./routes/visitors'));

// Sitemap, product feed and (when the site is built) crawler-readable pages for every address
// AI assistants' guide to the store: /llms.txt and /llms-full.txt (built live from the database)
require('./seo/llms').mountLlms(app);
// IndexNow key file (instant indexing on Bing and other engines when products change)
require('./utils/indexnow').mountIndexNow(app);
const servingSite = require('./seo').mountSeo(app);
// Add any new tables/columns from database/schema.sql that this database doesn't have yet (additive only)
require('./utils/ensureSchema').ensureSchema()
  .then(r => r.failed && console.warn(`[schema] ${r.failed} of ${r.ran} schema updates could not be applied`))
  .catch(error => console.error('Schema check failed:', error.message));
require('./utils/slug').backfillProductSlugs().catch(error => console.error('Slug backfill failed:', error.message));
// Automatic emails: back in stock, cart reminders, review requests, delay notices
require('./utils/jobs').startJobs();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'your_jwt_secret_key') {
  console.error('JWT_SECRET is missing or still the example value. Set a long random secret in backend/.env');
  process.exit(1);
}
if (Buffer.from(process.env.DATA_KEY || '', 'base64').length !== 32) {
  console.error('DATA_KEY is missing or invalid. It encrypts private documents — see backend/.env.example');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}${servingSite ? ' (serving the built website too)' : ''}`);
});


