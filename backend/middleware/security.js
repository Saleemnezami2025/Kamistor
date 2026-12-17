// Security basics for every response: browser security headers, no internal error details in
// production, and simple per-IP rate limits for login, sign-up and public forms.
const isProd = process.env.NODE_ENV === 'production';

// Content Security Policy for the website's HTML. 'wasm-unsafe-eval' is needed by the in-browser
// fitting room (MediaPipe runs as WebAssembly); images come from our uploads and photo CDNs.
// accounts.google.com/gsi is Google's own "Continue with Google" button and sign-in window.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "connect-src 'self' https://accounts.google.com/gsi/",
  "frame-src 'self' https://accounts.google.com/gsi/",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "object-src 'none'"
].join('; ');

function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Camera only for this site (fitting room photo); no microphone, location or payment APIs
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=()',
    // allow-popups: the Google sign-in window has to report back to the page that opened it
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
  });
  if (isProd && req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // Pages of the website itself get the Content Security Policy
  if (!req.path.startsWith('/api/') && !req.path.startsWith('/uploads/')) res.set('Content-Security-Policy', CSP);
  next();
}

// Uploaded files are only ever shown as images: never run as a page or script
function uploadHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'cross-origin'
  });
  next();
}

// In production, 500 errors don't reveal database or code details to visitors (they go to the log)
function hideServerErrors(req, res, next) {
  if (!isProd) return next();
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 500 && body && body.error) {
      console.error(`[${req.method} ${req.originalUrl}]`, body.error);
      return json({ error: 'Something went wrong. Please try again.' });
    }
    return json(body);
  };
  next();
}

// rateLimit({ windowMs, max, key }) — in-memory, per server process
function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Too many attempts. Please wait a few minutes and try again.' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, list] of hits) {
      const fresh = list.filter(t => now - t < windowMs);
      if (fresh.length) hits.set(k, fresh); else hits.delete(k);
    }
  }, windowMs).unref();
  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    const list = (hits.get(k) || []).filter(t => now - t < windowMs);
    if (list.length >= max) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message });
    }
    list.push(now);
    hits.set(k, list);
    next();
  };
}

// Only the site itself may call the API from a browser in production (CORS_ORIGINS, comma separated)
function corsOrigins() {
  if (!isProd) return true;
  const list = String(process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '').split(',').map(s => s.trim()).filter(Boolean);
  return list.length ? list : false;
}

module.exports = { securityHeaders, uploadHeaders, hideServerErrors, rateLimit, corsOrigins, CSP };
