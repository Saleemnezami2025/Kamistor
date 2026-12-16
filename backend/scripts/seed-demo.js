// Demo data for local testing: 50 products per section (women, men, kids), subcategories,
// made-to-measure garments, and test admin/tailor accounts. Everything is tagged "demo-seed".
//   npm run seed:demo            -> add (re-running replaces the previous demo data)
//   npm run seed:demo -- --remove -> delete all demo data
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const pool = require('../config/db');

const TAG = 'demo-seed';
const PER_SECTION = 50;

const pexels = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;

const IMAGES = {
  women: [20777203, 20690521, 25184994, 28213789, 31874446, 20690508, 22431182, 19956041, 29413562, 20791992].map(pexels),
  men: [...[8596868, 8596886, 14664890, 16777497, 34423748].map(pexels),
    ...['1507679799987-c73779587ccf', '1617137968427-85924c800a22', '1617127365659-c47fa864d8bc'].map(unsplash)],
  // Only photos that suit traditional kids' wear; replace with Kamistor's own product shots
  kids: [pexels(35905389), unsplash('1519238263530-99bdd11df2ea')]
};

const SUBCATEGORIES = {
  women: [['Suits', 'suits'], ['Party & Wedding', 'party-wedding'], ['Kurtis', 'kurtis'], ['Dupattas & Shawls', 'dupattas']],
  men: [['Shalwar Kameez', 'shalwar-kameez'], ['Kurtas', 'kurtas'], ['Waistcoats', 'waistcoats']],
  kids: [['Girls', 'girls'], ['Boys', 'boys']]
};

const GARMENTS = {
  women: [
    ['Embroidered Lawn Suit', 'suits', [45, 85]], ['Printed Lawn 3-Piece', 'suits', [39, 69]],
    ['Chiffon Party Suit', 'party-wedding', [89, 159]], ['Velvet Shawl Suit', 'party-wedding', [110, 180]],
    ['Bridal Gharara Set', 'party-wedding', [150, 260]], ['Afghan Kuchi Dress', 'party-wedding', [95, 175]],
    ['Cotton Kurti', 'kurtis', [25, 45]], ['Farshi Shalwar Set', 'suits', [79, 129]],
    ['Silk Dupatta', 'dupattas', [19, 49]], ['Pashmina-Style Shawl', 'dupattas', [35, 75]]
  ],
  men: [
    ['Classic Shalwar Kameez', 'shalwar-kameez', [45, 79]], ['Wash & Wear Shalwar Kameez', 'shalwar-kameez', [39, 65]],
    ['Perahan Tunban', 'shalwar-kameez', [55, 95]], ['Pathani Suit', 'shalwar-kameez', [55, 89]],
    ['Embroidered Kurta', 'kurtas', [35, 69]], ['Linen Kurta Pajama', 'kurtas', [49, 85]],
    ['Collar Waistcoat', 'waistcoats', [39, 75]], ['Embroidered Eid Waistcoat', 'waistcoats', [55, 99]]
  ],
  kids: [
    ['Girls Embroidered Frock', 'girls', [25, 49]], ['Girls Party Dress', 'girls', [29, 59]],
    ['Girls Shalwar Kameez', 'girls', [24, 45]], ['Boys Kurta Set', 'boys', [22, 42]],
    ['Boys Shalwar Kameez', 'boys', [24, 45]], ['Boys Waistcoat Set', 'boys', [32, 55]],
    ['Kids Eid Outfit', 'girls', [29, 55]], ['Little Perahan Tunban', 'boys', [26, 48]]
  ]
};

const NAMES = ['Gulnar', 'Zarina', 'Noor', 'Pari', 'Mehtab', 'Laila', 'Shirin', 'Herat', 'Kabul', 'Panjshir',
  'Lahore', 'Bamyan', 'Saffron', 'Anar', 'Lapis', 'Sapphire', 'Ruby', 'Ivory', 'Rosewood', 'Jasmine'];

const COLORS = [
  { name: 'Rose Pink', hex: '#E91E63' }, { name: 'Ivory', hex: '#F8F1E4' }, { name: 'Emerald', hex: '#0F6B4F' },
  { name: 'Maroon', hex: '#7A1F2B' }, { name: 'Navy', hex: '#1F2F5C' }, { name: 'Black', hex: '#151515' },
  { name: 'Mustard', hex: '#D4A017' }, { name: 'Sky Blue', hex: '#8EC5E8' }, { name: 'Lilac', hex: '#B9A2D8' },
  { name: 'Olive', hex: '#6B7A2E' }, { name: 'Peach', hex: '#F7B89A' }, { name: 'White', hex: '#FFFFFF' }
];

const SIZES = {
  women: ['XS', 'S', 'M', 'L', 'XL'],
  men: ['S', 'M', 'L', 'XL', 'XXL'],
  kids: ['2-3Y', '4-5Y', '6-7Y', '8-9Y', '10-11Y', '12-13Y']
};

// Demo fit details: [fit_type, model_height, model_size, fit_notes]
const FIT_NOTES = {
  relaxed: () => 'Relaxed through the body — if you are between sizes, take the smaller one.',
  slim: () => 'Slim through the chest — if you are between sizes, take the larger one.',
  women: () => pick(['True to size.', 'True to size. Shalwar has an elastic waist.']),
  men: () => pick(['True to size.', 'True to size. Tunban has a drawstring waist.'])
};
const adultFit = (section, heights, modelSizes) => {
  const fit = pick(['regular', 'regular', 'relaxed', 'slim']);
  return [fit, pick(heights), pick(modelSizes), (FIT_NOTES[fit] || FIT_NOTES[section])()];
};
const FIT = {
  women: () => adultFit('women', ["5'6\" (168 cm)", "5'7\" (170 cm)", "5'8\" (173 cm)"], ['S', 'M']),
  men: () => adultFit('men', ["5'10\" (178 cm)", "5'11\" (180 cm)", "6'0\" (183 cm)"], ['M', 'L']),
  kids: () => ['regular', null, null, pick(['Sized by age, with a little room to grow.', 'Sized by age. Elastic waist on the trousers.'])]
};

const FABRIC_FIBER = {
  'soft lawn': '100% cotton lawn', 'breathable cotton': '100% cotton', 'lightweight chiffon': '100% polyester chiffon',
  'rich velvet': 'Polyester velvet', 'cotton-silk blend': 'Cotton and silk blend', linen: '100% linen',
  'wash-and-wear fabric': 'Polyester and viscose blend', khaddar: '100% cotton khaddar'
};

const FABRIC_NOTES = ['soft lawn', 'breathable cotton', 'lightweight chiffon', 'rich velvet', 'cotton-silk blend', 'linen', 'wash-and-wear fabric', 'khaddar'];

// Small deterministic random so every run produces the same catalogue
let seed = 20261028;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => Math.round((min + rand() * (max - min)) / 5) * 5 - 0.01;

async function removeDemo() {
  await pool.query("DELETE FROM cart_items WHERE product_id IN (SELECT id FROM products WHERE created_by = ?)", [TAG]);
  await pool.query("DELETE FROM wishlist WHERE product_id IN (SELECT id FROM products WHERE created_by = ?)", [TAG]);
  const [p] = await pool.query('DELETE FROM products WHERE created_by = ?', [TAG]);
  const [c] = await pool.query('DELETE FROM categories WHERE created_by = ?', [TAG]);
  const [g] = await pool.query('DELETE FROM custom_products WHERE created_by = ?', [TAG]);
  const [u] = await pool.query("DELETE FROM users WHERE email LIKE '%@demo.kamistor.local'");
  console.log(`Removed demo data: ${p.affectedRows} products, ${c.affectedRows} categories, ${g.affectedRows} garments, ${u.affectedRows} users.`);
}

async function seedCategories() {
  const main = [['Women', 'women', 'Suits, party wear, kurtis and dupattas'], ['Men', 'men', 'Shalwar kameez, kurtas and waistcoats'], ['Kids', 'kids', 'Festive and everyday wear for girls and boys']];
  let order = 0;
  for (const [name, slug, description] of main) {
    await pool.query(
      `INSERT INTO categories (id, name, slug, description, category_type, sort_order, is_active, created_by)
       VALUES (?, ?, ?, ?, 'main', ?, TRUE, ?)`,
      [uuidv4(), name, slug, description, order++, TAG]
    );
    let subOrder = 0;
    for (const [subName, subSlug] of SUBCATEGORIES[slug]) {
      await pool.query(
        `INSERT INTO categories (id, name, slug, category_type, parent_category, sort_order, is_active, created_by)
         VALUES (?, ?, ?, 'subcategory', ?, ?, TRUE, ?)`,
        [uuidv4(), subName, subSlug, slug, subOrder++, TAG]
      );
    }
  }
}

// Demo shoppers "like" products so the like counts can be tested. Real likes are real wishlist saves.
async function seedLikes(productIds) {
  const password = await bcrypt.hash(uuidv4(), 10); // demo shoppers can't sign in
  const shoppers = [];
  for (let i = 1; i <= 60; i++) {
    const email = `shopper${i}@demo.kamistor.local`;
    await pool.query(
      "INSERT INTO users (id, email, password, full_name, role, is_active) VALUES (?, ?, ?, ?, 'user', TRUE)",
      [uuidv4(), email, password, `Demo Shopper ${i}`]
    );
    shoppers.push(email);
  }
  let total = 0;
  for (const productId of productIds) {
    // most products get a handful of likes, a few get a lot
    const count = Math.floor(Math.pow(rand(), 1.8) * shoppers.length);
    const start = Math.floor(rand() * shoppers.length);
    for (let k = 0; k < count; k++) {
      await pool.query('INSERT INTO wishlist (id, user_email, product_id, created_by) VALUES (?, ?, ?, ?)',
        [uuidv4(), shoppers[(start + k) % shoppers.length], productId, TAG]);
    }
    total += count;
  }
  return total;
}

async function seedProducts() {
  const ids = [];
  const sections = ['women', 'men', 'kids'];
  const now = Date.now();
  for (const [sectionIndex, section] of sections.entries()) {
    for (let i = 0; i < PER_SECTION; i++) {
      // Stagger creation times so "newest" and featured lists mix women, men and kids
      const createdDate = new Date(now - (i * sections.length + sectionIndex) * 60000);
      const [garment, subcategory, [min, max]] = GARMENTS[section][i % GARMENTS[section].length];
      const name = `${NAMES[(i * 7 + section.length) % NAMES.length]} ${garment}`;
      const price = between(min, max);
      const onSale = rand() < 0.2;
      const colors = [...new Set([pick(COLORS), pick(COLORS), pick(COLORS)])].slice(0, 1 + Math.floor(rand() * 3));
      const images = [IMAGES[section][i % IMAGES[section].length], IMAGES[section][(i + 3) % IMAGES[section].length]];
      const fabric = pick(FABRIC_NOTES);
      const description = `${garment} in ${fabric}${section === 'kids' ? ', comfortable for long celebrations' : ''}. ` +
        `Finished with careful stitching and ${rand() < 0.5 ? 'hand-finished embroidery' : 'a matching trim'}. ` +
        `Demo product for testing.`;

      const id = uuidv4();
      ids.push(id);
      const stockRoll = rand();
      const stock = stockRoll < 0.08 ? 0 : stockRoll < 0.3 ? 1 + Math.floor(rand() * 5) : 6 + Math.floor(rand() * 40);
      // Stock per size (some sizes may be sold out)
      const variants = SIZES[section].map(size => ({ size, color: '', stock: 0, sku: '' }));
      for (let left = stock; left > 0; left--) variants[Math.floor(Math.pow(rand(), 0.8) * variants.length)].stock++;
      const material = FABRIC_FIBER[fabric] || 'Polyester and cotton blend';
      await pool.query(
        `INSERT INTO products (id, name, description, price, category, subcategory, sizes, colors, variants, images, stock,
           featured, sale, original_price, tax_rate, style_tags, occasion, fit_type, model_height, model_size, fit_notes,
           fiber_content, origin, care_instructions, created_by, created_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 'imported', 'Dry clean recommended. Iron on low heat.', ?, ?)`,
        [
          id, name, description, price, section, subcategory,
          JSON.stringify(SIZES[section]), JSON.stringify(colors), JSON.stringify(variants), JSON.stringify(images),
          stock,
          i < 6, onSale, onSale ? Math.round(price * 1.3) - 0.01 : null,
          JSON.stringify([pick(['traditional', 'elegant', 'modern', 'casual'])]),
          JSON.stringify([pick(['eid', 'wedding', 'everyday', 'party', 'nowruz'])]),
          ...FIT[section](),
          material,
          TAG,
          createdDate
        ]
      );
    }
  }
  return ids;
}

async function seedGarments() {
  const fabrics = [
    { fabric: 'Cotton', additional_cost: 0 }, { fabric: 'Wash and Wear', additional_cost: 12 },
    { fabric: 'Linen', additional_cost: 15 }, { fabric: 'Khaddar', additional_cost: 15 },
    { fabric: 'Cotton Silk', additional_cost: 25 }, { fabric: 'Boski', additional_cost: 30 }
  ];
  const garments = [
    ['Classic Shalwar Kameez', 'shalwar_kameez', 85, 8596886, 'Our everyday shalwar kameez, cut to your measurements.'],
    ['Perahan Tunban', 'perahan_tunban', 95, 8596868, 'The traditional Afghan perahan tunban with a relaxed, generous cut.'],
    ['Embroidered Kurta', 'kurta', 75, 14664890, 'A kurta with hand-finished embroidery at the collar and cuffs.']
  ];
  let order = 0;
  for (const [name, style, price, image, description] of garments) {
    await pool.query(
      `INSERT INTO custom_products (id, name, style, description, base_price, image, available_fabrics, available_colors,
         customization_options, production_time_days, is_active, sort_order, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?, 14, TRUE, ?, ?)`,
      [uuidv4(), name, style, description, price, pexels(image), JSON.stringify(fabrics), JSON.stringify({ embroidery_cost: 15 }), order++, TAG]
    );
  }
}

async function seedUsers() {
  const accounts = [
    { email: 'admin@demo.kamistor.local', username: 'demo.admin', password: 'KamistorAdmin1', name: 'Demo Admin', role: 'admin' },
    { email: 'tailor@demo.kamistor.local', username: 'demo.tailor', password: 'KamistorTailor1', name: 'Ahmad (Demo Tailor)', role: 'tailor' }
  ];
  for (const a of accounts) {
    await pool.query(
      `INSERT INTO users (id, email, username, password, full_name, role, is_admin, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [uuidv4(), a.email, a.username, await bcrypt.hash(a.password, 10), a.name, a.role, a.role === 'admin']
    );
  }
  return accounts;
}

(async () => {
  try {
    await removeDemo();
    if (process.argv.includes('--remove')) return;

    await seedCategories();
    const productIds = await seedProducts();
    const count = productIds.length;
    await seedGarments();
    const likes = await seedLikes(productIds);
    const accounts = await seedUsers();

    console.log(`Seeded ${count} demo products (${PER_SECTION} each for women, men, kids), categories, 3 made-to-measure garments and ${likes} demo likes.`);
    console.log('Demo logins (local testing only):');
    accounts.forEach(a => console.log(`  ${a.role.padEnd(6)} ${a.username} / ${a.password}`));
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
