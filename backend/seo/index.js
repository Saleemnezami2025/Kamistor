// Search-engine and AI-crawler support.
//
//  - /sitemap.xml             live sitemap from the database (products with images, categories, shops, guides)
//  - /feeds/google.xml        product feed for Google Merchant Center (also usable for Bing, ChatGPT, Perplexity)
//  - production page HTML      every page is sent with its real title, description, canonical, structured data
//                              and readable content, so crawlers that don't run JavaScript still see the page.
//                              React then takes over in the browser.
//  - 301 redirects             old /ProductDetails?id=… /Shop?category=… /Store?shop=… addresses → clean ones
const express = require('express');
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { parseJson } = require('../utils/json');

const SITE_URL = (process.env.SITE_URL || 'https://kamistor.com').replace(/\/+$/, '');
const DIST = path.join(__dirname, '..', '..', 'frontend', 'dist');
const GUIDES_FILE = path.join(__dirname, '..', '..', 'frontend', 'src', 'content', 'guides.json');
const CATEGORY_COPY_FILE = path.join(__dirname, '..', '..', 'frontend', 'src', 'content', 'categoryCopy.json');
const loadCategoryCopy = () => { try { return JSON.parse(fs.readFileSync(CATEGORY_COPY_FILE, 'utf8')); } catch { return {}; } };
const { getSections } = require('../utils/sections');
// Written copy for the original three sections; sections added in Admin -> Categories use their own name and description
const CATEGORY_TITLES = { women: "Women's clothing", men: "Men's clothing", kids: "Kids' clothing" };
const CATEGORY_BLURBS = {
  women: 'Afghan dresses, Pakistani suits, party and wedding wear, kurtis and dupattas — shipped from Sacramento, California.',
  men: 'Shalwar kameez, perahan tunban, kurtas and waistcoats — ready to wear or made to your measurements.',
  kids: 'Traditional and festive outfits for girls and boys, sized by age, for Eid, Nowruz and family occasions.'
};
const RETURN_DAYS = 30;
const ORIGIN_LABELS = { imported: 'Imported', made_in_usa: 'Made in USA', usa_imported_materials: 'Made in USA of imported fabric' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (p) => (/^https?:\/\//.test(p || '') ? p : `${SITE_URL}${String(p || '/').startsWith('/') ? '' : '/'}${p || ''}`);
const money = (n) => Number(n || 0).toFixed(2);
const productPath = (p) => `/products/${p.slug || p.id}`;
const categoryPath = (c, s) => (s ? `/${c}/${s}` : `/${c}`);
// Active sections from Admin -> Categories, with a title and blurb for each
const activeSections = async () => (await getSections()).filter(x => x.is_active).map(x => ({
  slug: x.slug,
  title: CATEGORY_TITLES[x.slug] || x.name,
  blurb: CATEGORY_BLURBS[x.slug] || x.description || `${x.name} from Kamistor — shipped from Sacramento, California.`
}));
const sectionTitle = (sections, slug) => sections.find(x => x.slug === slug)?.title || CATEGORY_TITLES[slug] || titleCase(slug);
// What a product is, in the words people search (same list as frontend/src/lib/productTitle.js)
const TYPE_LABELS = {
  suits: "Women's Salwar Kameez", 'party-wedding': 'Pakistani Party & Wedding Wear', kurtis: "Women's Kurti",
  dupattas: 'Dupatta', 'shalwar-kameez': "Men's Shalwar Kameez", kurtas: "Men's Kurta", waistcoats: "Men's Waistcoat",
  girls: "Girls' Eid Outfit", boys: "Boys' Kurta & Shalwar Kameez", 'afghan-dresses': 'Afghan Dress', 'perahan-tunban': 'Afghan Perahan Tunban'
};
const typeLabel = (p) => {
  const label = TYPE_LABELS[p?.subcategory];
  if (!label) return '';
  const main = label.toLowerCase().replace(/^(women's|men's|girls'|boys'|pakistani|afghan)\s+/, '').split(/\s+&\s+|\s+/)[0];
  return String(p.name || '').toLowerCase().includes(main.replace(/s$/, '')) ? '' : label;
};
const titleCase = (s) => String(s || '').replace(/(^|[-\s])(\w)/g, (m, a, b) => `${a === '-' ? ' ' : a}${b.toUpperCase()}`);

const loadGuides = () => {
  try {
    return JSON.parse(fs.readFileSync(GUIDES_FILE, 'utf8'));
  } catch {
    return [];
  }
};

const PUBLIC_PRODUCTS = `SELECT p.*, v.store_name AS vendor_name, v.slug AS vendor_slug,
    (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_avg,
    (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_count
  FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
  WHERE COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE)`;

const parseProduct = (p) => ({
  ...p,
  price: Number(p.price) || 0,
  original_price: p.original_price ? Number(p.original_price) : null,
  stock: Number(p.stock) || 0,
  rating_count: Number(p.rating_count) || 0,
  rating_avg: p.rating_avg === null || p.rating_avg === undefined ? null : Number(p.rating_avg),
  images: parseJson(p.images, []),
  sizes: parseJson(p.sizes, []),
  colors: parseJson(p.colors, [])
});

// ---------- Structured data ----------

// Delivery price as the checkout charges it (Admin → Settings), refreshed every few minutes
const PRICING = { freeOver: 150, flat: 10, at: 0 };
async function refreshPricing() {
  if (Date.now() - PRICING.at < 5 * 60 * 1000) return PRICING;
  PRICING.at = Date.now();
  try {
    const [[st]] = await pool.query('SELECT free_shipping_threshold, shipping_cost FROM store_settings LIMIT 1');
    if (st) {
      PRICING.freeOver = Number(st.free_shipping_threshold) || 150;
      PRICING.flat = Number(st.shipping_cost ?? 10);
    }
  } catch { /* keep the last known values */ }
  return PRICING;
}

// Matches the published policy: processed in 1–2 business days, delivered in 10–20 business days
const shippingDetails = (price) => ({
  '@type': 'OfferShippingDetails',
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
  shippingRate: { '@type': 'MonetaryAmount', value: price >= PRICING.freeOver ? '0.00' : money(PRICING.flat), currency: 'USD' },
  deliveryTime: {
    '@type': 'ShippingDeliveryTime',
    handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
    transitTime: { '@type': 'QuantitativeValue', minValue: 9, maxValue: 18, unitCode: 'DAY' }
  }
});

const returnPolicy = {
  '@type': 'MerchantReturnPolicy',
  applicableCountry: 'US',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: RETURN_DAYS,
  returnMethod: 'https://schema.org/ReturnByMail'
};

function productJsonLd(p) {
  const url = abs(productPath(p));
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      description: p.description || undefined,
      image: p.images.length ? p.images.map(abs) : undefined,
      sku: p.id,
      brand: { '@type': 'Brand', name: p.vendor_name || 'Kamistor' },
      category: p.subcategory || p.category,
      color: p.colors.length ? p.colors.map(c => c.name).join(', ') : undefined,
      size: p.sizes.length ? p.sizes.join(', ') : undefined,
      audience: { '@type': 'PeopleAudience', suggestedGender: p.category === 'women' ? 'female' : p.category === 'men' ? 'male' : 'unisex' },
      aggregateRating: p.rating_count > 0
        ? { '@type': 'AggregateRating', ratingValue: p.rating_avg, reviewCount: p.rating_count, bestRating: 5, worstRating: 1 }
        : undefined,
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'USD',
        price: money(p.price),
        itemCondition: 'https://schema.org/NewCondition',
        availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: { '@type': 'Organization', name: p.vendor_name || 'Kamistor' },
        shippingDetails: shippingDetails(p.price),
        hasMerchantReturnPolicy: returnPolicy
      }
    },
    breadcrumbs([['Home', '/'], [CATEGORY_TITLES[p.category] || 'Shop', categoryPath(p.category)], [p.name, productPath(p)]])
  ];
}

const breadcrumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) }))
});

const itemList = (products) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: products.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(productPath(p)), name: p.name }))
});

// ---------- Page content (plain, readable HTML) ----------

const productCards = (products) => `<ul>${products.map(p => `<li><a href="${esc(productPath(p))}">${p.images[0] ? `<img src="${esc(p.images[0])}" alt="${esc(p.name)}" width="240" height="300" loading="lazy">` : ''}<strong>${esc(p.name)}</strong></a> — $${money(p.price)}${p.stock > 0 ? '' : ' (sold out)'}${p.vendor_name ? ` · sold by ${esc(p.vendor_name)}` : ''}</li>`).join('')}</ul>`;

const NAV = `<nav aria-label="Shop"><a href="/">Kamistor</a> · <a href="/women">Women</a> · <a href="/men">Men</a> · <a href="/kids">Kids</a> · <a href="/CustomClothing">Made to measure</a> · <a href="/guides">Guides</a> · <a href="/FAQ">FAQ</a></nav>`;
const FOOTER = `<footer><p>Kamistor — online clothing store in Sacramento, California. Ships from inside the US: no customs or duties. Free US shipping on orders of $150 or more. ${RETURN_DAYS}-day returns on ready-to-wear.</p><p><a href="/Join?type=seller">Sell on Kamistor</a> · <a href="/Join?type=tailor">Become a tailor</a> · <a href="/ContactUs">Contact</a> · <a href="/Returns">Returns</a> · <a href="/SizeGuide">Size guide</a></p></footer>`;
const wrap = (inner) => `<div style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Georgia,serif;color:#2B1420">${NAV}<main>${inner}</main>${FOOTER}</div>`;

const STATIC_PAGES = {
  '/FAQ': ['FAQ — Shipping, Returns, Sizing & Made to Measure | Kamistor Sacramento', 'Answers about Kamistor: shipping times, free shipping over $150, 30-day returns, sizing and custom-made shalwar kameez.', 'Questions, answered'],
  '/SizeGuide': ["Size Guide — Women's, Men's & Kids' Sizes | Kamistor", 'Kamistor size chart for women, men and kids in inches and centimetres, and how to measure yourself at home.', 'Size guide'],
  '/CustomClothing': ['Made-to-Measure Shalwar Kameez & Perahan Tunban | Kamistor Sacramento', 'Order a shalwar kameez or perahan tunban cut to your own measurements. Choose fabric, collar and embroidery, follow every stage, delivered across the US.', 'Made to measure'],
  '/ContactUs': ['Contact Kamistor | Sacramento Clothing Store', 'Questions about an order, sizing or made-to-measure? Contact Kamistor in Sacramento, California.', 'Contact us'],
  '/Returns': ['Returns & Exchanges | Kamistor', `${RETURN_DAYS}-day returns on unworn ready-to-wear items. How to return or exchange a Kamistor order.`, 'Returns'],
  '/TrackOrder': ['Track Your Order | Kamistor', 'Track a Kamistor order or a made-to-measure garment stage by stage.', 'Track your order'],
  '/privacy': ['Privacy Policy | Kamistor', 'What personal information Kamistor collects, why, who it is shared with, and your California privacy rights.', 'Privacy Policy'],
  '/terms': ['Terms of Service | Kamistor', 'The terms for shopping on Kamistor, buying from marketplace sellers and made-to-measure orders.', 'Terms of Service'],
  '/accessibility': ['Accessibility | Kamistor', "Kamistor's commitment to an accessible website and how to get help.", 'Accessibility'],
  '/FitPromise': ['Made-to-Measure Fit Promise | Kamistor', 'If your made-to-measure garment does not match the measurements you gave, Kamistor alters or remakes it free.', 'Our Fit Promise'],
  '/Join': ['Sell on Kamistor or Sew for Kamistor | Partners', 'Sell your clothing on Kamistor or join as a tailor making made-to-measure shalwar kameez. Monthly payouts.', 'Work with Kamistor']
};
const NOINDEX = ['/cart', '/checkout', '/admin', '/adminlogin', '/adminsetup', '/atelier', '/seller', '/accountdashboard', '/wishlist', '/orderconfirmation', '/resetpassword'];

// Made to measure: the garments on offer (live from the database) as a tailoring service
async function madeToMeasure(title, description, h1) {
  const [rows] = await pool.query(
    "SELECT name, description, base_price, production_time_days FROM custom_products WHERE COALESCE(is_active, TRUE) AND COALESCE(approval_status, 'approved') = 'approved' ORDER BY sort_order, base_price"
  ).catch(() => [[]]);
  const garments = rows.filter(g => Number(g.base_price) > 0);
  const url = abs('/CustomClothing');
  const service = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Made-to-measure shalwar kameez and perahan tunban',
    serviceType: 'Made-to-measure tailoring',
    description,
    url,
    provider: { '@type': 'OnlineStore', name: 'Kamistor', url: SITE_URL },
    areaServed: { '@type': 'Country', name: 'United States' },
    ...(garments.length ? {
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Made-to-measure garments',
        itemListElement: garments.slice(0, 30).map(g => ({
          '@type': 'Offer',
          price: money(g.base_price),
          priceCurrency: 'USD',
          itemOffered: { '@type': 'Service', name: g.name, ...(g.description ? { description: String(g.description).slice(0, 300) } : {}) }
        }))
      }
    } : {})
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
    { '@type': 'ListItem', position: 2, name: 'Made to measure', item: url }
  ] };
  const list = garments.length
    ? `<h2>Garments you can order</h2><ul>${garments.slice(0, 30).map(g => `<li>${esc(g.name)} — from $${money(g.base_price)}${g.production_time_days ? `, made in about ${Number(g.production_time_days)} days` : ''}</li>`).join('')}</ul>`
    : '';
  return {
    jsonLd: [service, crumbs],
    body: wrap(`<h1>${esc(h1)}</h1><p>${esc(description)}</p>${list}<p><a href="/FitPromise">Our Fit Promise</a> · <a href="/guides/made-to-measure-shalwar-kameez">How made to measure works</a></p>`)
  };
}

async function renderRoute(urlPath, query) {
  const parts = urlPath.split('/').filter(Boolean);
  const first = (parts[0] || '').toLowerCase();

  if (NOINDEX.includes(`/${first}`) && parts.length === 1) {
    return { title: 'Kamistor', noindex: true };
  }

  const sections = await activeSections();
  if (!first) {
    const [rows] = await pool.query(`${PUBLIC_PRODUCTS} ORDER BY p.featured DESC, p.created_date DESC LIMIT 24`);
    const products = rows.map(parseProduct);
    const guides = loadGuides();
    return {
      jsonLd: [itemList(products)],
      body: wrap(`<h1>Kamistor — Afghan, Pakistani &amp; Indian clothing store in Sacramento, California</h1>
<p>Clothing for women, men and kids: Afghan dresses, Pakistani suits, salwar kameez, kurtis, kurta pajama, shalwar kameez and perahan tunban, festive wear for Eid, Nowruz, Diwali and weddings, and made-to-measure garments cut to your measurements. Ships from inside the US — no customs or duties.</p>
<h2>Shop by category</h2><ul>${sections.map(c => `<li><a href="${categoryPath(c.slug)}">${esc(c.title)}</a> — ${esc(c.blurb)}</li>`).join('')}<li><a href="/CustomClothing">Made-to-measure shalwar kameez</a></li></ul>
<h2>Featured</h2>${productCards(products)}
<h2>Guides</h2><ul>${guides.map(g => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join('')}</ul>`)
    };
  }

  if (first === 'products' && parts[1]) {
    const [rows] = await pool.query(`${PUBLIC_PRODUCTS} AND (p.slug = ? OR p.id = ?)`, [parts[1], parts[1]]);
    if (!rows[0]) return { status: 404, title: 'Product not found | Kamistor', noindex: true, body: wrap('<h1>Product not found</h1><p><a href="/shop">Browse all clothing</a></p>') };
    const p = parseProduct(rows[0]);
    if (parts[1] !== p.slug && p.slug) return { redirect: productPath(p) };
    const [related] = await pool.query(`${PUBLIC_PRODUCTS} AND p.category = ? AND p.id <> ? ORDER BY p.created_date DESC LIMIT 8`, [p.category, p.id]);
    const description = (p.description || `${p.name} from Kamistor, Sacramento.`).slice(0, 155);
    return {
      title: `${p.name}${typeLabel(p) ? ` — ${typeLabel(p)}` : ''} | Kamistor`,
      description,
      image: p.images[0] ? abs(p.images[0]) : undefined,
      type: 'product',
      jsonLd: productJsonLd(p),
      body: wrap(`<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="${categoryPath(p.category)}">${esc(sectionTitle(sections, p.category))}</a>${p.subcategory ? ` / <a href="${categoryPath(p.category, p.subcategory)}">${esc(titleCase(p.subcategory))}</a>` : ''}</nav>
<h1>${esc(p.name)}</h1>
<p><strong>$${money(p.price)}</strong>${p.sale && p.original_price ? ` <s>$${money(p.original_price)}</s>` : ''} · ${p.stock > 0 ? (p.stock <= 5 ? `Only ${p.stock} left` : 'In stock') : 'Sold out'}${p.rating_count ? ` · ${p.rating_avg}/5 from ${p.rating_count} review${p.rating_count === 1 ? '' : 's'}` : ''}</p>
${p.vendor_name ? `<p>Sold and shipped by <a href="/shops/${esc(p.vendor_slug)}">${esc(p.vendor_name)}</a></p>` : '<p>Sold and shipped by Kamistor from Sacramento, California — no customs or duties.</p>'}
${p.description ? `<p>${esc(p.description)}</p>` : ''}
<ul>${p.fiber_content ? `<li>Fabric: ${esc(p.fiber_content)}</li>` : ''}${p.origin ? `<li>${esc(ORIGIN_LABELS[p.origin] || p.origin)}</li>` : ''}${p.care_instructions ? `<li>Care: ${esc(p.care_instructions)}</li>` : ''}${p.sizes.length ? `<li>Sizes: ${p.sizes.map(esc).join(', ')}</li>` : ''}${p.colors.length ? `<li>Colours: ${p.colors.map(c => esc(c.name)).join(', ')}</li>` : ''}${p.fit_type ? `<li>Fit: ${esc(p.fit_type)}</li>` : ''}${p.fit_notes ? `<li>Fit advice: ${esc(p.fit_notes)}</li>` : ''}${p.model_height && p.model_size ? `<li>Model is ${esc(p.model_height)} and wears size ${esc(p.model_size)}</li>` : ''}</ul>
${p.images.map(src => `<img src="${esc(src)}" alt="${esc(p.name)}" width="480" height="600" loading="lazy">`).join('')}
<p>Free US shipping on orders of $150 or more. ${RETURN_DAYS}-day returns. <a href="/SizeGuide">Size guide</a> · <a href="/CustomClothing">Prefer it made to measure?</a></p>
${related.length ? `<h2>You may also like</h2>${productCards(related.map(parseProduct))}` : ''}`)
    };
  }

  const section = sections.find(x => x.slug === first);
  if (first === 'shop' || section) {
    const category = first === 'shop' ? null : first;
    const sub = category ? parts[1] : null;
    let subName = null;
    if (sub) {
      const [cats] = await pool.query("SELECT name FROM categories WHERE slug = ? AND parent_category = ? AND COALESCE(is_active, TRUE)", [sub, category]);
      if (!cats[0]) return { status: 404, title: 'Page not found | Kamistor', noindex: true, body: wrap(`<h1>Page not found</h1><p><a href="${categoryPath(category)}">${esc(section.title)}</a></p>`) };
      subName = cats[0].name;
    }
    const where = [category ? 'p.category = ?' : null, sub ? 'p.subcategory = ?' : null].filter(Boolean);
    const [rows] = await pool.query(`${PUBLIC_PRODUCTS}${where.length ? ` AND ${where.join(' AND ')}` : ''} ORDER BY p.created_date DESC LIMIT 60`, [category, sub].filter(Boolean));
    const products = rows.map(parseProduct);
    const [subs] = category
      ? await pool.query("SELECT name, slug FROM categories WHERE parent_category = ? AND COALESCE(is_active, TRUE) ORDER BY sort_order", [category])
      : [[]];
    const copy = loadCategoryCopy()[category ? (sub ? `${category}/${sub}` : category) : 'all'] || null;
    const faqs = (copy?.faqs || []).map(([question, answer]) => ({ question, answer }));
    const heading = copy?.h1 || (subName ? `${subName} — ${section.title}` : category ? section.title : 'All clothing');
    const intro = copy?.intro || (category ? section.blurb : 'Everything from Kamistor, Sacramento — women, men and kids.');
    const pagePath = category ? categoryPath(category, sub) : '/shop';
    return {
      title: copy?.title || `${heading} | Afghan & Pakistani Clothing | Kamistor`,
      description: copy?.description || (category ? section.blurb : 'Shop all Kamistor clothing for women, men and kids — Afghan and Pakistani wear shipped from Sacramento, California.'),
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'CollectionPage', name: heading, url: abs(pagePath) },
        itemList(products),
        breadcrumbs([['Home', '/'], ...(category ? [[section.title, categoryPath(category)]] : [['Shop', '/shop']]), ...(sub ? [[subName, pagePath]] : [])]),
        ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) }] : [])
      ],
      body: wrap(`<h1>${esc(heading)}</h1><p>${esc(intro)}</p>
${subs.length ? `<ul>${subs.map(s => `<li><a href="${categoryPath(category, s.slug)}">${esc(s.name)}</a></li>`).join('')}</ul>` : ''}
${productCards(products)}
${faqs.length ? `<h2>Good to know</h2>${faqs.map(f => `<h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p>`).join('')}` : ''}`)
    };
  }

  if (first === 'shops' && parts[1]) {
    const [shops] = await pool.query('SELECT * FROM vendors WHERE slug = ? AND is_active = TRUE', [parts[1]]);
    if (!shops[0]) return { status: 404, title: 'Shop not found | Kamistor', noindex: true, body: wrap('<h1>Shop not found</h1>') };
    const s = shops[0];
    const [rows] = await pool.query(`${PUBLIC_PRODUCTS} AND p.vendor_id = ? ORDER BY p.created_date DESC LIMIT 60`, [s.id]);
    return {
      title: `${s.store_name} on Kamistor`,
      description: (s.description || `Shop ${s.store_name} on Kamistor — Afghan and South Asian clothing delivered across the US.`).slice(0, 155),
      jsonLd: [breadcrumbs([['Home', '/'], [s.store_name, `/shops/${s.slug}`]])],
      body: wrap(`<h1>${esc(s.store_name)}</h1>${s.location ? `<p>${esc(s.location)}</p>` : ''}${s.description ? `<p>${esc(s.description)}</p>` : ''}${productCards(rows.map(parseProduct))}`)
    };
  }

  if (first === 'guides') {
    const guides = loadGuides();
    if (!parts[1]) {
      return {
        title: 'Guides — Afghan, Pakistani & Indian Clothing, Weddings, Eid & Sizing | Kamistor',
        description: 'Guides to Afghan, Pakistani and Indian clothing in the USA: salwar kameez vs kurta, wedding guest outfits, Eid and Nowruz, sizing and made to measure.',
        body: wrap(`<h1>Guides to Afghan, Pakistani &amp; Indian clothing</h1><ul>${guides.map(g => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a> — ${esc(g.description)}</li>`).join('')}</ul>`)
      };
    }
    const g = guides.find(x => x.slug === parts[1]);
    if (!g) return { status: 404, title: 'Guide not found | Kamistor', noindex: true, body: wrap('<h1>Guide not found</h1>') };
    const gPath = `/guides/${g.slug}`;
    return {
      title: `${g.title} | Kamistor`,
      description: g.description,
      type: 'article',
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.description, dateModified: g.updated, mainEntityOfPage: abs(gPath), author: { '@type': 'Organization', name: 'Kamistor', url: SITE_URL }, publisher: { '@type': 'Organization', name: 'Kamistor', url: SITE_URL } },
        breadcrumbs([['Home', '/'], ['Guides', '/guides'], [g.title, gPath]]),
        ...(g.faqs?.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [])
      ],
      body: wrap(`<article><h1>${esc(g.title)}</h1><p>${esc(g.intro)}</p>${g.sections.map(s => `<h2>${esc(s.heading)}</h2>${(s.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}${s.list ? `<ul>${s.list.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${s.links ? `<p>${s.links.map(l => `<a href="${esc(l.to)}">${esc(l.label)}</a>`).join(' · ')}</p>` : ''}`).join('')}${g.faqs?.length ? `<h2>Questions</h2>${g.faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}` : ''}</article>`)
    };
  }

  const known = Object.keys(STATIC_PAGES).find(k => k.toLowerCase() === `/${first}`);
  if (known && parts.length === 1) {
    const [title, description, h1] = STATIC_PAGES[known];
    if (known === '/CustomClothing') return { title, description, ...(await madeToMeasure(title, description, h1)) };
    return { title, description, body: wrap(`<h1>${esc(h1)}</h1><p>${esc(description)}</p>`) };
  }
  return { status: 404, title: 'Page not found | Kamistor', noindex: true, body: wrap('<h1>Page not found</h1><p><a href="/shop">Browse all clothing</a></p>') };
}

// Old addresses → clean addresses (one address per page)
async function legacyRedirect(urlPath, query) {
  const page = urlPath.replace(/\/+$/, '').toLowerCase();
  if (page === '/productdetails' && query.id) {
    const [rows] = await pool.query('SELECT slug, id FROM products WHERE id = ? OR slug = ?', [String(query.id), String(query.id)]);
    return rows[0] ? productPath(rows[0]) : null;
  }
  if (page === '/shop' && query.category && !query.search && (await activeSections()).some(x => x.slug === String(query.category))) {
    return categoryPath(String(query.category), query.subcategory ? String(query.subcategory) : null);
  }
  if (page === '/store' && query.shop) return `/shops/${encodeURIComponent(String(query.shop))}`;
  return null;
}

// ---------- HTML template ----------

let template = null;
const loadTemplate = () => {
  if (!template || process.env.NODE_ENV !== 'production') template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  return template;
};

function fillTemplate(page, urlPath) {
  const t = loadTemplate();
  const canonical = abs(page.canonical || urlPath);
  const title = page.title || 'Kamistor | Afghan, Pakistani & Indian Clothing Store in Sacramento';
  const set = (html, re, value) => (re.test(html) ? html.replace(re, value) : html);
  let html = t;
  html = set(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  if (page.description) html = set(html, /<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(page.description)}" />`);
  html = set(html, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${esc(canonical)}" />`);
  html = set(html, /<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(title)}" />`);
  if (page.description) html = set(html, /<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(page.description)}" />`);
  html = set(html, /<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${esc(canonical)}" />`);
  if (page.type) html = set(html, /<meta property="og:type" content="[^"]*"\s*\/?>/, `<meta property="og:type" content="${esc(page.type)}" />`);
  if (page.image) html = set(html, /<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(page.image)}" />`);
  const extraHead = [
    page.noindex ? '<meta name="robots" content="noindex, nofollow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    ...(page.jsonLd || []).map(d => `<script type="application/ld+json" data-ssr="true">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`)
  ].join('\n    ');
  html = html.replace('</head>', `    ${extraHead}\n  </head>`);
  if (page.body) html = html.replace(/<div id="root">[\s\S]*?<\/main>\s*<\/div>/, `<div id="root">${page.body}</div>`);
  return html;
}

// ---------- Sitemap ----------

async function sitemap(req, res) {
  try {
    const [products] = await pool.query(`${PUBLIC_PRODUCTS} ORDER BY p.updated_date DESC`);
    const sections = await activeSections();
    const [allSubs] = await pool.query("SELECT slug, parent_category, updated_date FROM categories WHERE parent_category IS NOT NULL AND COALESCE(is_active, TRUE)");
    const subs = allSubs.filter(x => sections.some(sec => sec.slug === x.parent_category));
    const [shops] = await pool.query('SELECT slug, updated_date FROM vendors WHERE is_active = TRUE');
    const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
    const urls = [
      { loc: '/', priority: '1.0' },
      { loc: '/shop' },
      ...sections.map(c => ({ loc: categoryPath(c.slug), priority: '0.9' })),
      ...subs.map(s => ({ loc: categoryPath(s.parent_category, s.slug), lastmod: day(s.updated_date) })),
      { loc: '/CustomClothing', priority: '0.9' },
      { loc: '/guides' },
      // The store's guide for AI assistants (answer engines read these)
      { loc: '/llms.txt', lastmod: day(new Date()), priority: '0.5' },
      { loc: '/llms-full.txt', lastmod: day(new Date()), priority: '0.5' },
      ...loadGuides().map(g => ({ loc: `/guides/${g.slug}`, lastmod: g.updated, priority: '0.8' })),
      ...['/SizeGuide', '/FitPromise', '/FAQ', '/ContactUs', '/Returns', '/TrackOrder', '/Join', '/privacy', '/terms', '/accessibility'].map(loc => ({ loc })),
      ...shops.map(s => ({ loc: `/shops/${s.slug}`, lastmod: day(s.updated_date) })),
      ...products.map(r => {
        const p = parseProduct(r);
        return { loc: productPath(p), lastmod: day(p.updated_date), images: p.images.slice(0, 5), title: p.name };
      })
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(u => `  <url><loc>${esc(abs(u.loc))}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}${u.priority ? `<priority>${u.priority}</priority>` : ''}${(u.images || []).map(i => `<image:image><image:loc>${esc(abs(i))}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
  } catch (error) {
    res.status(500).type('text/plain').send('Sitemap unavailable');
  }
}

// ---------- Google Merchant Center product feed (one item per size) ----------

const GENDER = { women: 'female', men: 'male', kids: 'unisex' };

async function googleFeed(req, res) {
  try {
    const [rows] = await pool.query(`${PUBLIC_PRODUCTS} ORDER BY p.created_date DESC`);
    const { freeOver, flat } = await refreshPricing();
    const items = [];
    for (const r of rows) {
      const p = parseProduct(r);
      if (!p.images.length || !(p.price > 0)) continue; // Google requires an image and a price
      const sizes = p.sizes.length ? p.sizes : [null];
      const variants = parseJson(r.variants, []).filter(v => v && v.size);
      for (const size of sizes) {
        const onSale = p.sale && p.original_price > p.price;
        // Stock per size when the product tracks it
        const inStock = variants.length && size
          ? variants.some(v => v.size === size && Number(v.stock) > 0)
          : p.stock > 0;
        items.push(`  <item>
    <g:id>${esc(`${p.id.slice(0, 8)}${size ? `-${size}` : ''}`)}</g:id>
    <g:item_group_id>${esc(p.id.slice(0, 8))}</g:item_group_id>
    <title>${esc(`${p.name}${size ? ` - Size ${size}` : ''}`)}</title>
    <description>${esc(p.description || p.name)}</description>
    <link>${esc(abs(productPath(p)))}</link>
    <g:image_link>${esc(abs(p.images[0]))}</g:image_link>
${p.images.slice(1, 10).map(i => `    <g:additional_image_link>${esc(abs(i))}</g:additional_image_link>`).join('\n')}
    <g:availability>${inStock ? 'in_stock' : 'out_of_stock'}</g:availability>
    <g:price>${money(onSale ? p.original_price : p.price)} USD</g:price>
${onSale ? `    <g:sale_price>${money(p.price)} USD</g:sale_price>\n` : ''}    <g:condition>new</g:condition>
    <g:brand>${esc(p.vendor_name || 'Kamistor')}</g:brand>
    <g:identifier_exists>no</g:identifier_exists>
    <g:google_product_category>1604</g:google_product_category>
    <g:product_type>${esc([titleCase(p.category), p.subcategory ? titleCase(p.subcategory) : null].filter(Boolean).join(' > '))}</g:product_type>
    <g:gender>${GENDER[p.category] || 'unisex'}</g:gender>
    <g:age_group>${p.category === 'kids' ? 'kids' : 'adult'}</g:age_group>
${p.fiber_content ? `    <g:material>${esc(p.fiber_content.slice(0, 200))}</g:material>\n` : ''}${p.colors.length ? `    <g:color>${esc(p.colors.map(c => c.name).slice(0, 3).join('/'))}</g:color>\n` : ''}${size ? `    <g:size>${esc(size)}</g:size>\n    <g:size_system>US</g:size_system>\n` : ''}    <g:shipping><g:country>US</g:country><g:service>Standard</g:service><g:price>${p.price >= freeOver ? '0.00' : money(flat)} USD</g:price></g:shipping>
  </item>`);
      }
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>Kamistor</title>
  <link>${esc(SITE_URL)}</link>
  <description>Afghan and Pakistani clothing for women, men and kids from Sacramento, California</description>
${items.join('\n')}
</channel>
</rss>`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
  } catch (error) {
    res.status(500).type('text/plain').send('Feed unavailable');
  }
}

// Feeds work in development too; page rendering needs the built site (frontend/dist)
function mountSeo(app) {
  app.get('/sitemap.xml', sitemap);
  app.get('/feeds/google.xml', googleFeed);

  if (!fs.existsSync(path.join(DIST, 'index.html'))) return false;

  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/|uploads\/).*/, async (req, res) => {
    try {
      await refreshPricing();
      const target = await legacyRedirect(req.path, req.query);
      if (target) return res.redirect(301, target);
      const page = await renderRoute(req.path, req.query);
      if (page.redirect) return res.redirect(301, page.redirect);
      res.status(page.status || 200).set('Cache-Control', 'public, max-age=300').type('html').send(fillTemplate(page, req.path));
    } catch (error) {
      console.error('[seo] render failed', error.message);
      res.type('html').send(loadTemplate());
    }
  });
  return true;
}

module.exports = { mountSeo, renderRoute };
