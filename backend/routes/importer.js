const express = require('express');
const router = express.Router();
const dns = require('dns').promises;
const net = require('net');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// Admin and marketplace sellers can import a product draft from their own website
const admin = require('../middleware/roles')('admin', 'vendor');
const pool = require('../config/db');
const { classify, extractDetails } = require('../utils/importClassify');

// Admin tool: read a product page on another website (a supplier or brand you resell) and return
// its details as an editable draft. Nothing is saved as a product until the admin saves the form.

const MAX_HTML_BYTES = 12 * 1024 * 1024; // some fashion sites ship very heavy product pages
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES = 10;
const TIMEOUT_MS = 12000;
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// ---------- Safe fetching (no requests into private/internal networks) ----------

const isPrivateAddress = (ip) => {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateAddress(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
};

const assertPublicUrl = async (raw) => {
  let url;
  try {
    url = new URL(raw);
  } catch (e) {
    throw Object.assign(new Error('That is not a valid web address'), { status: 400 });
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw Object.assign(new Error('Only http and https links can be imported'), { status: 400 });
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw Object.assign(new Error('That address is not allowed'), { status: 400 });
  }
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (addresses.some(a => isPrivateAddress(a.address))) {
    throw Object.assign(new Error('That address is not allowed'), { status: 400 });
  }
  return url;
};

// Follows up to 4 redirects, re-checking every hop, with a timeout and a size cap
const safeFetch = async (raw, { accept = '*/*', maxBytes }) => {
  let current = raw;
  for (let hop = 0; hop < 5; hop++) {
    const url = await assertPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': BROWSER_UA, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9' }
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location'), url).toString();
        continue;
      }
      const declared = Number(res.headers.get('content-length') || 0);
      if (declared > maxBytes) throw Object.assign(new Error('The page or image is too large'), { status: 413 });
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > maxBytes) throw Object.assign(new Error('The page or image is too large'), { status: 413 });
      return { res, buffer, finalUrl: url.toString() };
    } catch (error) {
      if (error.name === 'AbortError') throw Object.assign(new Error('The website took too long to respond'), { status: 504 });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw Object.assign(new Error('Too many redirects'), { status: 400 });
};

// ---------- Text helpers ----------

const decodeEntities = (s) => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const htmlToText = (html) => decodeEntities(String(html || '')
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
  .replace(/<li[^>]*>/gi, '• ')
  .replace(/<[^>]+>/g, ''))
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();

const metaContent = (html, key) => {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? decodeEntities(tag.match(/content=["']([^"']*)["']/i)?.[1] || '') : '';
};

const allMetaContent = (html, key) => {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'gi');
  return (html.match(re) || []).map(t => decodeEntities(t.match(/content=["']([^"']*)["']/i)?.[1] || '')).filter(Boolean);
};

const COLOR_HEX = {
  black: '#151515', white: '#FFFFFF', ivory: '#F8F1E4', cream: '#F5EBDC', off: '#F2EDE4', beige: '#D9C7A7', skin: '#E8C9A9',
  red: '#C62828', maroon: '#7A1F2B', burgundy: '#6D1A36', wine: '#722F37', pink: '#E91E63', rose: '#E8A0B4', peach: '#F7B89A',
  coral: '#F27D6B', orange: '#EF7D27', rust: '#B7472A', mustard: '#D4A017', yellow: '#F4D03F', gold: '#C9A253', lemon: '#F7E967',
  green: '#2E7D32', emerald: '#0F6B4F', mint: '#A8E6CF', olive: '#6B7A2E', sage: '#9CAF88', teal: '#00897B', turquoise: '#30C5C9',
  blue: '#1E62C8', navy: '#1F2F5C', sky: '#8EC5E8', ferozi: '#30C5C9', aqua: '#4FD1C5', purple: '#6A1B9A', lilac: '#B9A2D8',
  lavender: '#C8B6E2', mauve: '#B784A7', plum: '#5E2750', magenta: '#C2185B', grey: '#8E8E8E', gray: '#8E8E8E', silver: '#C0C0C0',
  brown: '#6D4C41', camel: '#C19A6B', tan: '#D2B48C', khaki: '#BDB76B', charcoal: '#36454F'
};
const colorHex = (name) => {
  const words = String(name).toLowerCase().split(/[^a-z]+/);
  const hit = words.map(w => COLOR_HEX[w]).filter(Boolean).pop();
  return hit || '#D9D9D9';
};

const uniq = (arr) => [...new Set(arr.map(v => String(v).trim()).filter(Boolean))];

// ---------- Extractors ----------

// Shopify exposes every product as JSON at /products/<handle>.json
const fromShopify = async (pageUrl) => {
  const m = new URL(pageUrl).pathname.match(/\/products\/([^/?#]+)/);
  if (!m) return null;
  const jsonUrl = `${new URL(pageUrl).origin}/products/${m[1]}.json`;
  try {
    const { res, buffer } = await safeFetch(jsonUrl, { accept: 'application/json', maxBytes: MAX_HTML_BYTES });
    if (!res.ok) return null;
    const p = JSON.parse(buffer.toString('utf8')).product;
    if (!p) return null;
    const optionValues = (re) => uniq((p.options || []).filter(o => re.test(o.name)).flatMap(o => o.values || []));
    const prices = (p.variants || []).map(v => Number(v.price)).filter(n => n > 0);
    const compare = (p.variants || []).map(v => Number(v.compare_at_price)).filter(n => n > 0);
    return {
      source: 'shopify',
      name: p.title,
      description: htmlToText(p.body_html),
      price: prices.length ? Math.min(...prices) : null,
      compare_at_price: compare.length ? Math.max(...compare) : null,
      sizes: optionValues(/size/i),
      colors: optionValues(/colou?r|shade/i),
      images: (p.images || []).map(i => i.src),
      fabric_options: optionValues(/fabric|material/i),
      hints: {
        title: p.title,
        type: p.product_type,
        tags: [].concat(p.tags || []).join(' ') + ' ' + optionValues(/size/i).join(' '),
        vendor: p.vendor,
        url: pageUrl
      },
      raw_description: p.body_html
    };
  } catch (e) {
    return null;
  }
};

// schema.org Product / ProductGroup in JSON-LD (WooCommerce, Magento, most modern stores)
const fromJsonLd = (html) => {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const nodes = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    nodes.push(n);
    if (n['@graph']) walk(n['@graph']);
  };
  for (const b of blocks) {
    try { walk(JSON.parse(b[1].trim())); } catch (e) { /* ignore broken blocks */ }
  }
  const isType = (n, t) => [].concat(n['@type'] || []).some(x => String(x).toLowerCase() === t);
  const product = nodes.find(n => isType(n, 'product') || isType(n, 'productgroup'));
  if (!product) return null;
  const crumbs = nodes.filter(n => isType(n, 'breadcrumblist'))
    .flatMap(n => [].concat(n.itemListElement || []).map(i => i.name || i.item?.name)).filter(Boolean).join(' ');

  const variants = [].concat(product.hasVariant || []);
  const images = uniq([].concat(product.image || [], ...variants.map(v => v.image || []))
    .map(i => (typeof i === 'string' ? i : i?.url || i?.contentUrl)));
  const offers = [].concat(product.offers || [], ...variants.map(v => v.offers || []))
    .flatMap(o => [].concat(o.offers || o));
  const prices = offers.map(o => Number(o.price ?? o.lowPrice)).filter(n => n > 0);
  return {
    source: 'structured-data',
    name: decodeEntities(product.name),
    description: htmlToText(product.description),
    price: prices.length ? Math.min(...prices) : null,
    currency: offers.find(o => o.priceCurrency)?.priceCurrency || null,
    sizes: uniq([].concat(product.size || [], ...variants.map(v => v.size || []))),
    colors: uniq([].concat(product.color || [], ...variants.map(v => v.color || []))),
    images,
    fabric_options: uniq([].concat(product.material || [])),
    hints: {
      title: product.name,
      type: [product.category, product.audience?.suggestedGender, product.brand?.name].filter(Boolean).join(' '),
      breadcrumbs: crumbs,
      tags: uniq([].concat(product.size || [], ...variants.map(v => v.size || []))).join(' ')
    }
  };
};

// Last resort: Open Graph / product meta tags
const fromMeta = (html) => {
  const name = metaContent(html, 'og:title') || decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '');
  if (!name) return null;
  const price = Number(metaContent(html, 'product:price:amount') || metaContent(html, 'og:price:amount')) || null;
  return {
    source: 'page-meta',
    name,
    description: metaContent(html, 'og:description') || metaContent(html, 'description'),
    price,
    currency: metaContent(html, 'product:price:currency') || metaContent(html, 'og:price:currency') || null,
    sizes: [],
    colors: [],
    images: allMetaContent(html, 'og:image'),
    is_product: /^product/i.test(metaContent(html, 'og:type')) || Boolean(price),
    hints: { title: name }
  };
};

// Copy remote images into our own uploads so the product never depends on the other site.
// We ask for JPEG/PNG/WebP only: many image servers send AVIF to anyone who accepts it.
const IMAGE_ACCEPT = 'image/webp,image/jpeg,image/png;q=0.9,image/gif;q=0.5';
const sizedUrl = (abs) => {
  const u = new URL(abs);
  // Shopify's image server makes a 1600px copy on request: sharp enough for zoom, a fraction of the size
  if (/(^|\.)shopify\.com$|\/cdn\/shop\//.test(u.hostname + u.pathname) && !u.searchParams.has('width')) u.searchParams.set('width', '1600');
  return u.toString();
};
const copyOne = async (raw, pageUrl, base) => {
  const abs = new URL(String(raw).replace(/^\/\//, 'https://'), pageUrl).toString();
  for (const candidate of [sizedUrl(abs), abs]) {
    try {
      let { res, buffer } = await safeFetch(candidate, { accept: IMAGE_ACCEPT, maxBytes: MAX_IMAGE_BYTES });
      let type = (res.headers.get('content-type') || '').split(';')[0].trim();
      if (res.ok && !IMAGE_TYPES[type]) {
        // Still AVIF or similar: ask once more for a plain JPEG
        ({ res, buffer } = await safeFetch(candidate, { accept: 'image/jpeg,image/png', maxBytes: MAX_IMAGE_BYTES }));
        type = (res.headers.get('content-type') || '').split(';')[0].trim();
      }
      const ext = IMAGE_TYPES[type];
      if (!res.ok || !ext || buffer.length < 1500) continue; // skips SVG, icons and tracking pixels
      const filename = `import-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
      return `${base}/uploads/${filename}`;
    } catch (e) {
      // try the next address; one bad image shouldn't stop the import
    }
  }
  return null;
};
const copyImages = async (urls, pageUrl, req) => {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const base = `${req.protocol}://${req.get('host')}`;
  const list = urls.slice(0, MAX_IMAGES);
  const saved = new Array(list.length).fill(null);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < list.length) {
      const i = next++;
      saved[i] = await copyOne(list[i], pageUrl, base);
    }
  }));
  return saved.filter(Boolean);
};

router.post('/product', admin, async (req, res) => {
  try {
    const sourceUrl = String(req.body.url || '').trim();
    if (!sourceUrl) return res.status(400).json({ error: 'Paste the link to a product page' });

    await assertPublicUrl(sourceUrl);
    // Shopify's product feed is the richest source and works even when the page itself can't be read
    let shopify = await fromShopify(sourceUrl);
    let html = '';
    let finalUrl = sourceUrl;
    try {
      const { res: page, buffer, finalUrl: resolved } = await safeFetch(sourceUrl, { accept: 'text/html,application/xhtml+xml', maxBytes: MAX_HTML_BYTES });
      finalUrl = resolved;
      if (page.ok) {
        html = buffer.toString('utf8');
      } else if (!shopify) {
        return res.status(422).json({ error: `The website answered with an error (${page.status}). Some sites block automatic reading — add this product manually.` });
      }
    } catch (error) {
      if (!shopify) throw error;
    }
    // A removed product often redirects to the shop's home page: don't import the home page as a product
    if (!shopify && new URL(finalUrl).pathname.replace(/\/+$/, '') === '' && new URL(sourceUrl).pathname.replace(/\/+$/, '') !== '') {
      return res.status(422).json({ error: 'That link now opens the shop\'s home page — the product may have been removed. Check the link and try again.' });
    }
    // Sold-out or removed products often redirect to a search or category page
    const landed = new URL(finalUrl);
    if (!shopify && finalUrl !== sourceUrl && (/\/search\b/.test(landed.pathname) || landed.searchParams.has('cgid') || landed.searchParams.has('q'))) {
      return res.status(422).json({ error: "That link now opens the shop's search page — the product is probably sold out or removed. Open a product that is still for sale and paste its link." });
    }
    if (!shopify && finalUrl !== sourceUrl) shopify = await fromShopify(finalUrl);
    const ld = html ? fromJsonLd(html) : null;
    const meta = html ? fromMeta(html) : null;
    const data = shopify || ld || (meta?.is_product ? meta : null);
    if (!data && meta && new URL(finalUrl).pathname.replace(/\/+$/, '') === '') {
      return res.status(422).json({ error: "That's the shop's home page. Open one product on that website and paste that product's link." });
    }
    if (!data || !data.name) {
      const jsShell = html && !/<h1[\s>]/i.test(html) && /<script/i.test(html);
      return res.status(422).json({ error: jsShell
        ? "This shop builds its product pages inside the browser, so the details can't be read from the link. Add this product with Add Product instead."
        : "We couldn't find product details on that page. Make sure it is one product's own page (not a collection), or add it with Add Product." });
    }

    // Shopify JSON has no currency, so take it from the page (structured data, meta tags or Shopify's own script)
    const scriptCurrency = html.match(/Shopify\.currency\s*=\s*\{\s*"active"\s*:\s*"([A-Z]{3})"/)?.[1] ||
      html.match(/"currencyCode"\s*:\s*"([A-Z]{3})"/)?.[1] ||
      html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/)?.[1];
    const currency = (data.currency || ld?.currency || meta?.currency || scriptCurrency || '').toUpperCase() || null;
    const warnings = [];
    let price = data.price;
    if (currency !== 'USD') {
      // Never pre-fill a foreign or unknown-currency number as dollars (13,990 PKR is not $13,990)
      warnings.push(currency
        ? `The source price is ${data.price ?? '?'} ${currency}. Enter your US dollar price.`
        : `The source price is ${data.price ?? '?'} in an unknown currency. Enter your US dollar price.`);
      price = null;
    }
    if (!price) warnings.push('Set a price before saving.');

    // Product photos first; the page's share images fill in when the store lists only one or two
    const imageUrls = uniq([...(data.images || []), ...((data.images || []).length < 3 ? meta?.images || [] : [])]);
    const images = await copyImages(imageUrls, finalUrl, req);
    if (images.length === 0) warnings.push('No photos could be copied — upload them yourself.');
    warnings.push('Set the stock (items available) before saving.');

    const colors = (data.colors?.length ? data.colors : ld?.colors || []).map(name => ({ name, hex: colorHex(name) }));
    const sizes = data.sizes?.length ? data.sizes : ld?.sizes || [];
    if (colors.length) warnings.push('Colour swatches were guessed from the colour names — adjust them if needed.');

    const onSale = Boolean(data.compare_at_price && price && data.compare_at_price > price && (!currency || currency === 'USD'));

    const description = data.description || ld?.description || meta?.description || '';
    const [cats] = await pool.query('SELECT slug, name, parent_category, is_active FROM categories');
    const place = classify({ ...(ld?.hints || {}), ...(data.hints || {}), breadcrumbs: ld?.hints?.breadcrumbs || '', description }, cats);
    if (!place.confident) warnings.push(`Check the category: we guessed ${place.category}${place.subcategory_name ? ` → ${place.subcategory_name}` : ''}.`);

    const details = extractDetails(htmlToText(data.raw_description || '') + '\n' + description, {
      fabricOptions: data.fabric_options || ld?.fabric_options || [],
      title: data.name, tags: data.hints?.tags || '', type: data.hints?.type || ''
    });
    if (!details.fiber_content) warnings.push('Add the fabric (fiber content) — US law requires it on every clothing listing.');
    else if (!/%/.test(details.fiber_content)) warnings.push(`Fabric read as “${details.fiber_content}”. Add the fiber percentages if you know them (e.g. 100% cotton).`);
    if (!details.care_instructions) warnings.push('Add care instructions (e.g. hand wash cold).');

    // Clothing from shops outside the US is "Imported"
    const host = new URL(finalUrl).hostname;
    const abroad = /\.(pk|in|bd|ae|af|lk|np|uk|co\.uk)$/.test(host) || ['PKR', 'INR', 'BDT', 'AED', 'AFN', 'GBP', 'LKR'].includes(currency);
    if (abroad) warnings.push('“Where it was made” set to Imported because the shop is outside the US — change it if that is wrong.');

    res.json({
      source: data.source,
      source_url: finalUrl,
      source_price: data.price,
      source_currency: currency,
      name: data.name,
      description,
      price,
      sale: onSale,
      original_price: onSale ? data.compare_at_price : null,
      category: place.category,
      subcategory: place.subcategory,
      subcategory_name: place.subcategory_name,
      category_reason: place.reason,
      fiber_content: details.fiber_content,
      care_instructions: details.care_instructions,
      model_size: details.model_size,
      model_height: details.model_height,
      origin: abroad ? 'imported' : '',
      sizes,
      colors,
      images,
      warnings
    });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.status ? error.message : `Import failed: ${error.message}` });
  }
});

module.exports = router;

// Shared with the fitting room, which also downloads product photos from other sites
module.exports.safeFetch = safeFetch;
