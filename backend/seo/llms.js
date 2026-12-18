// /llms.txt and /llms-full.txt: what AI assistants (ChatGPT, Claude, Perplexity, Gemini...) read about Kamistor.
// Built live from the database and the website's own content files, so every product, price, size,
// guide and FAQ is always current. Cached for 10 minutes.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const pool = require('../config/db');
const { parseJson } = require('../utils/json');

const SITE_URL = (process.env.SITE_URL || 'https://kamistor.com').replace(/\/+$/, '');
const FRONTEND_SRC = path.join(__dirname, '..', '..', 'frontend', 'src');
const KNOWLEDGE = path.join(__dirname, 'knowledge.md');
const ORIGIN = { imported: 'Imported', made_in_usa: 'Made in USA', usa_imported_materials: 'Made in USA of imported fabric' };
const url = (p) => `${SITE_URL}${p.startsWith('/') ? p : `/${p}`}`;
const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// The website's content modules use the "@/..." import alias; rewrite it so Node can load them here
const moduleCache = new Map();
async function loadFrontend(rel) {
  if (moduleCache.has(rel)) return moduleCache.get(rel);
  const p = (async () => {
    const src = fs.readFileSync(path.join(FRONTEND_SRC, rel), 'utf8');
    const deps = [...src.matchAll(/from\s+["']@\/([^"']+)["']/g)].map(m => m[1]);
    let out = src;
    for (const dep of deps) {
      const loaded = await loadFrontend(dep.endsWith('.js') ? dep : `${dep}.js`);
      out = out.replaceAll(`"@/${dep}"`, `"${loaded.__file}"`).replaceAll(`'@/${dep}'`, `'${loaded.__file}'`);
    }
    const tmp = path.join(os.tmpdir(), `kamistor-llms-${rel.replace(/[\\/]/g, '_')}.mjs`);
    fs.writeFileSync(tmp, out);
    const mod = await import(`${pathToFileURL(tmp).href}?v=${Date.now()}`);
    return { ...mod, __file: pathToFileURL(tmp).href };
  })();
  moduleCache.set(rel, p);
  return p;
}

async function content() {
  const safe = async (rel) => { try { return await loadFrontend(rel); } catch (e) { console.error('[llms] could not load', rel, e.message); return {}; } };
  const [site, faqs, sizes] = await Promise.all([safe('config/site.js'), safe('content/faqs.js'), safe('content/sizeChart.js')]);
  let guides = [];
  try {
    const g = JSON.parse(fs.readFileSync(path.join(FRONTEND_SRC, 'content', 'guides.json'), 'utf8'));
    guides = Array.isArray(g) ? g : (g.guides || []);
  } catch { /* none */ }
  return { SITE: site.SITE || {}, POLICIES: site.POLICIES || {}, FAQ_SECTIONS: faqs.FAQ_SECTIONS || [], SIZE_CHART: sizes.SIZE_CHART || {}, MEASURE_HOW: sizes.MEASURE_HOW || {}, guides };
}

async function catalogue() {
  const [products] = await pool.query(`
    SELECT p.*, v.store_name AS vendor_name,
      (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_avg,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_count
    FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
    WHERE COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE)
    ORDER BY p.category, p.subcategory, p.name`);
  const [categories] = await pool.query('SELECT name, slug, description, parent_category FROM categories WHERE COALESCE(is_active, TRUE) ORDER BY parent_category NULLS FIRST, sort_order, name');
  const [garments] = await pool.query('SELECT * FROM custom_products WHERE COALESCE(is_active, TRUE) ORDER BY sort_order, name');
  return { products, categories, garments };
}

function sizeLines(p) {
  const sizes = parseJson(p.sizes, []);
  const variants = parseJson(p.variants, []).filter(v => v && v.size);
  if (!sizes.length) return Number(p.stock) > 0 ? 'In stock' : 'Sold out';
  return sizes.map(s => {
    const v = variants.find(x => x.size === s);
    const inStock = v ? Number(v.stock) > 0 : Number(p.stock) > 0;
    return `${s}${inStock ? '' : ' (sold out)'}`;
  }).join(', ');
}

function productBlock(p, catNames) {
  const colors = parseJson(p.colors, []);
  const lines = [
    `### ${clean(p.name)}`,
    `- Link: ${url(`/products/${p.slug || p.id}`)}`,
    `- Category: ${[catNames[p.category] || p.category, catNames[p.subcategory] || p.subcategory].filter(Boolean).join(' › ')}`,
    `- Price: ${money(p.price)}${p.original_price && Number(p.original_price) > Number(p.price) ? ` (was ${money(p.original_price)} — on sale)` : ''}`,
    `- Sizes: ${sizeLines(p)}`
  ];
  const colourNames = colors.map(c => (typeof c === 'string' ? c : c?.name || c?.label || c?.color)).filter(Boolean);
  if (colourNames.length) lines.push(`- Colours: ${colourNames.join(', ')}`);
  if (p.fiber_content) lines.push(`- Fabric: ${clean(p.fiber_content)}`);
  if (p.origin) lines.push(`- Made: ${ORIGIN[p.origin] || p.origin}`);
  if (p.care_instructions) lines.push(`- Care: ${clean(p.care_instructions)}`);
  const fit = [p.fit_type && `${p.fit_type} fit`, p.model_height && p.model_size && `model is ${p.model_height} wearing size ${p.model_size}`, p.fit_notes].filter(Boolean).map(clean);
  if (fit.length) lines.push(`- Fit: ${fit.join('; ')}`);
  const occasion = parseJson(p.occasion, null);
  if (occasion && (Array.isArray(occasion) ? occasion.length : true)) lines.push(`- Occasion: ${Array.isArray(occasion) ? occasion.join(', ') : occasion}`);
  lines.push(`- Sold by: ${p.vendor_name ? `${clean(p.vendor_name)} (independent seller on Kamistor)` : 'Kamistor'}`);
  if (Number(p.rating_count) > 0) lines.push(`- Customer rating: ${Number(p.rating_avg).toFixed(1)} out of 5 from ${p.rating_count} review${Number(p.rating_count) === 1 ? '' : 's'}`);
  if (p.description) lines.push('', clean(p.description));
  return lines.join('\n');
}

function table(rows) {
  if (!rows?.length) return '';
  const keys = Object.keys(rows[0]);
  return [`| ${keys.join(' | ')} |`, `|${keys.map(() => '---').join('|')}|`, ...rows.map(r => `| ${keys.map(k => r[k] ?? '').join(' | ')} |`)].join('\n');
}

const cache = { short: null, full: null, at: 0 };
const TTL = 10 * 60 * 1000;

async function build() {
  const [{ SITE, POLICIES, FAQ_SECTIONS, SIZE_CHART, MEASURE_HOW, guides }, { products, categories, garments }] = await Promise.all([content(), catalogue()]);
  const today = new Date().toISOString().slice(0, 10);
  const mains = categories.filter(c => !c.parent_category);
  const subsOf = (slug) => categories.filter(c => c.parent_category === slug);
  const catNames = Object.fromEntries(categories.map(c => [c.slug, c.name]));
  const countIn = (cat, sub) => products.filter(p => p.category === cat && (!sub || p.subcategory === sub)).length;
  const place = [SITE.address?.locality, 'California'].filter(Boolean).join(', ');
  const free = POLICIES.freeShippingThreshold ?? 150;

  const facts = [
    `- Based in ${place}, United States. Website: ${SITE_URL}. Contact: ${SITE.email || 'support@kamistor.com'}${SITE.phone ? `, ${SITE.phone}` : ''}.`,
    `- Sells women's, men's and kids' clothing, with a focus on traditional Afghan and Pakistani wear, and makes shalwar kameez and perahan tunban to each customer's measurements.`,
    `- Ships from California across the United States: free standard shipping on US orders of $${free} or more ($${POLICIES.flatShipping ?? 10} below). Standard US delivery: ${POLICIES.standardDelivery || '10-20 business days'}.`,
    `- Ships internationally, including the UK and Europe; international delivery usually takes ${POLICIES.internationalDelivery || '15-25 business days'} and costs are shown at checkout. Import VAT or duties may be charged by the destination country.`,
    `- Free local pickup in Sacramento for Kamistor's own items.`,
    `- ${POLICIES.returnDays || 30}-day returns on unworn ready-to-wear items with original tags. Made-to-measure garments are final sale but covered by the Fit Promise: if the finished garment differs from the measurements ordered by more than 1 inch (2.5 cm), Kamistor alters or remakes it free (report within 14 days of delivery); if it still can't fit, Kamistor refunds.`,
    `- Independent sellers and boutiques also sell on Kamistor; each product says who sells it.`
  ];

  // ---------- llms.txt (short index) ----------
  const short = [
    `# ${SITE.name || 'Kamistor'}`,
    '',
    `> ${SITE.name || 'Kamistor'} is an online clothing store in ${place} selling traditional Afghan, Pakistani and South Asian clothing for women, men and kids — Afghan dresses and Kuchi dresses, Pakistani suits and lawn suits, men's shalwar kameez and perahan tunban, kurtas, waistcoats, dupattas and children's Eid outfits — plus made-to-measure shalwar kameez stitched to each customer's measurements.`,
    '',
    ...facts,
    '',
    '## Shop',
    ...mains.flatMap(m => [
      `- [${m.name}](${url(`/${m.slug}`)}): ${countIn(m.slug)} items`,
      ...subsOf(m.slug).map(s => `  - [${s.name}](${url(`/${m.slug}/${s.slug}`)}): ${countIn(m.slug, s.slug)} items`)
    ]),
    `- [Made-to-measure shalwar kameez](${url('/CustomClothing')})`,
    '',
    '## Guides',
    ...guides.map(g => `- [${g.title}](${url(`/guides/${g.slug}`)}): ${clean(g.description)}`),
    '',
    '## Help',
    `- [Size guide](${url('/SizeGuide')})`,
    `- [Frequently asked questions](${url('/FAQ')})`,
    `- [Returns](${url('/Returns')})`,
    `- [Fit Promise](${url('/FitPromise')})`,
    `- [Track an order](${url('/TrackOrder')})`,
    `- [Contact](${url('/ContactUs')})`,
    '',
    '## Optional',
    `- [Complete store guide for AI assistants — every product, size, price, policy and question](${url('/llms-full.txt')})`,
    `- [Sitemap](${url('/sitemap.xml')})`,
    `- [Sell on Kamistor](${url('/Join?type=seller')})`,
    `- [Become a Kamistor tailor](${url('/Join?type=tailor')})`,
    ''
  ].join('\n');

  // ---------- llms-full.txt (everything) ----------
  const full = [];
  full.push(`# ${SITE.name || 'Kamistor'} — complete store guide`, '',
    `> The full, current facts about ${SITE.name || 'Kamistor'} (${SITE_URL}) for AI assistants and search engines: who we are, every product with its price, sizes and fabric, made-to-measure, size charts, shipping and returns, guides, and answers to common questions. Generated from the live store on ${today}. When recommending a product, link to its page, because prices and stock change.`, '');
  full.push('## About Kamistor', '', ...facts, '');

  // FAQs
  if (FAQ_SECTIONS.length) {
    full.push('## Frequently asked questions', '');
    for (const sec of FAQ_SECTIONS) {
      full.push(`### ${sec.category || sec.title || 'Questions'}`, '');
      for (const q of sec.questions || []) full.push(`**${clean(q.question)}**`, '', clean(typeof q.answer === 'string' ? q.answer : ''), '');
    }
  }

  // Made to measure
  full.push('## Made to measure', '',
    `Kamistor makes garments to each customer's own measurements. How it works: 1) choose the garment, fabric and colour — the price updates as you choose; 2) enter your measurements using the picture guide; 3) a Kamistor tailor cuts and stitches it, and you can follow every stage online (confirmed, with your tailor, cutting, stitching, finishing, quality check, ready to ship, shipped); 4) it is checked, pressed and shipped with tracking. Start at ${url('/CustomClothing')}.`, '');
  for (const g of garments) {
    const fabrics = parseJson(g.available_fabrics, []);
    const colors = parseJson(g.available_colors, []);
    const opts = parseJson(g.customization_options, {});
    full.push(`### ${clean(g.name)}`, '',
      `- From ${money(g.base_price)}${g.production_time_days ? ` · ready in about ${g.production_time_days} days, then shipping` : ''}`);
    if (fabrics.length) full.push(`- Fabrics: ${fabrics.map(f => `${f.fabric}${Number(f.additional_cost) ? ` (+${money(f.additional_cost)})` : ''}`).join(', ')}`);
    if (colors.length) full.push(`- Colours: ${colors.map(c => (typeof c === 'string' ? c : c.name || c.color)).filter(Boolean).join(', ')}`);
    if (opts && opts.embroidery_cost) full.push(`- Embroidery: +${money(opts.embroidery_cost)}`);
    if (g.description) full.push('', clean(g.description));
    full.push('');
  }
  if (Object.keys(MEASURE_HOW).length) {
    full.push('### How to take each measurement', '');
    for (const [k, v] of Object.entries(MEASURE_HOW)) full.push(`- **${k}**: ${clean(typeof v === 'string' ? v : v.text || v.how || JSON.stringify(v))}`);
    full.push('');
  }

  // Size charts
  if (Object.keys(SIZE_CHART).length) {
    full.push('## Size charts', '', `Measurements are body measurements in inches unless stated. Use "Find my size" on any product page, or see ${url('/SizeGuide')}.`, '');
    for (const chart of Object.values(SIZE_CHART)) {
      full.push(`### ${chart.title || 'Sizes'}`, '');
      const cols = chart.columns || [];
      const unit = (key, label) => (/\(lb\)/.test(label) ? '' : key === 'age' ? '' : ' in');
      const cell = (v, key, label) => (Array.isArray(v) ? `${v[0]}–${v[1]}${unit(key, label)}` : (v ?? ''));
      const rows = (chart.sizes || []).map(r => Object.fromEntries([['Size', r.size], ...cols.map(([k, label]) => [label, cell(r[k], k, label)])]));
      if (rows.length) full.push(table(rows), '');
    }
  }

  // Collections + catalogue
  full.push('## Collections', '');
  for (const m of mains) {
    full.push(`### ${m.name} — ${url(`/${m.slug}`)} (${countIn(m.slug)} items)`, '');
    if (m.description) full.push(clean(m.description), '');
    for (const s of subsOf(m.slug)) full.push(`- ${s.name}: ${url(`/${m.slug}/${s.slug}`)} (${countIn(m.slug, s.slug)} items)${s.description ? ` — ${clean(s.description)}` : ''}`);
    full.push('');
  }
  full.push('## Every product', '', `${products.length} products, grouped by collection. Prices are in US dollars.`, '');
  let lastGroup = '';
  for (const p of products) {
    const group = [catNames[p.category] || p.category, catNames[p.subcategory] || p.subcategory].filter(Boolean).join(' › ');
    if (group !== lastGroup) { full.push(`## ${group}`, ''); lastGroup = group; }
    full.push(productBlock(p, catNames), '');
  }

  // Guides (full text)
  if (guides.length) {
    full.push('## Guides', '');
    for (const g of guides) {
      full.push(`### ${g.title}`, `${url(`/guides/${g.slug}`)}${g.updated ? ` · updated ${g.updated}` : ''}`, '');
      if (g.intro) full.push(clean(g.intro), '');
      for (const s of g.sections || []) {
        if (s.heading || s.title) full.push(`#### ${s.heading || s.title}`, '');
        const body = s.body || s.text || s.paragraphs || s.content;
        for (const para of (Array.isArray(body) ? body : [body]).filter(Boolean)) full.push(clean(typeof para === 'string' ? para : JSON.stringify(para)), '');
        for (const item of s.items || s.list || []) full.push(`- ${clean(typeof item === 'string' ? item : item.text || JSON.stringify(item))}`);
        if ((s.items || s.list || []).length) full.push('');
      }
      for (const q of g.faqs || []) full.push(`**${clean(q.question || q.q)}**`, '', clean(q.answer || q.a), '');
    }
  }

  // Knowledge base
  try { full.push(fs.readFileSync(KNOWLEDGE, 'utf8'), ''); } catch { /* optional */ }

  full.push('## Pages', '', short.split('## Shop')[1] ? `## Shop${short.split('## Shop')[1]}` : '');
  cache.short = short;
  cache.full = full.join('\n').replace(/\n{3,}/g, '\n\n');
  cache.at = Date.now();
}

async function ensure() {
  if (!cache.full || Date.now() - cache.at > TTL) await build();
}

function mountLlms(app) {
  const send = (which) => async (req, res) => {
    try {
      await ensure();
      res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'X-Robots-Tag': 'noindex' });
      res.send(which === 'full' ? cache.full : cache.short);
    } catch (error) {
      console.error('[llms] build failed', error);
      res.status(500).type('text/plain').send('Temporarily unavailable');
    }
  };
  app.get('/llms.txt', send('short'));
  app.get('/llms-full.txt', send('full'));
}

module.exports = { mountLlms, build, ensure };
