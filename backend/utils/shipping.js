// Shipping cost by destination country and parcel weight.
// Kamistor's own stock ships from the warehouse country in store settings (India by default).
// The admin edits the zones in Admin → Settings → Shipping zones; until then DEFAULT_ZONES are used.
//
// Price = first 0.5 kg + each extra 0.5 kg. Parcel weight = items (product weight, or the default
// clothing weight) + packaging, rounded up to the next 0.5 kg — how couriers bill small parcels.
const pool = require('../config/db');

const DEFAULT_ITEM_KG = 0.6; // a shalwar kameez folded with tissue
const PACKAGING_KG = 0.15;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Starting prices in USD for economy courier (e.g. Shiprocket X, ShipGlobal, Aramex) from India,
// late 2026. They are estimates for the shop owner to replace with the courier's own rate card.
const DEFAULT_ZONES = [
  { id: 'us', name: 'United States', countries: ['US', 'PR', 'GU', 'VI'], first_half_kg: 14, extra_half_kg: 6, free_over: 150, min_days: 8, max_days: 14 },
  { id: 'ca', name: 'Canada', countries: ['CA'], first_half_kg: 15, extra_half_kg: 6, free_over: null, min_days: 8, max_days: 14 },
  { id: 'uk', name: 'United Kingdom & Ireland', countries: ['GB', 'IE'], first_half_kg: 13, extra_half_kg: 5, free_over: null, min_days: 6, max_days: 10 },
  {
    id: 'eu', name: 'Europe',
    countries: ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'NO', 'CH', 'IS'],
    first_half_kg: 15, extra_half_kg: 6, free_over: null, min_days: 7, max_days: 12
  },
  { id: 'gulf', name: 'Gulf (UAE, Saudi Arabia, Qatar…)', countries: ['AE', 'SA', 'QA', 'KW', 'BH', 'OM'], first_half_kg: 9, extra_half_kg: 4, free_over: null, min_days: 4, max_days: 8 },
  { id: 'anz', name: 'Australia & New Zealand', countries: ['AU', 'NZ'], first_half_kg: 14, extra_half_kg: 6, free_over: null, min_days: 7, max_days: 12 },
  { id: 'in', name: 'India', countries: ['IN'], first_half_kg: 2, extra_half_kg: 1, free_over: 50, min_days: 3, max_days: 6 },
  { id: 'world', name: 'Rest of the world', countries: ['*'], first_half_kg: 18, extra_half_kg: 8, free_over: null, min_days: 10, max_days: 20 }
];

// Country names people type or autofill → ISO code. Anything two letters long is taken as a code.
const NAMES = {
  'usa': 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states': 'US', 'united states of america': 'US', 'america': 'US',
  'uk': 'GB', 'u.k.': 'GB', 'united kingdom': 'GB', 'great britain': 'GB', 'britain': 'GB', 'england': 'GB', 'scotland': 'GB', 'wales': 'GB', 'northern ireland': 'GB',
  'uae': 'AE', 'united arab emirates': 'AE', 'canada': 'CA', 'australia': 'AU', 'new zealand': 'NZ', 'india': 'IN',
  'germany': 'DE', 'deutschland': 'DE', 'france': 'FR', 'netherlands': 'NL', 'holland': 'NL', 'italy': 'IT', 'spain': 'ES',
  'sweden': 'SE', 'norway': 'NO', 'denmark': 'DK', 'belgium': 'BE', 'austria': 'AT', 'switzerland': 'CH', 'ireland': 'IE',
  'saudi arabia': 'SA', 'ksa': 'SA', 'qatar': 'QA', 'kuwait': 'KW', 'bahrain': 'BH', 'oman': 'OM',
  'afghanistan': 'AF', 'pakistan': 'PK', 'bangladesh': 'BD', 'turkey': 'TR', 'turkiye': 'TR', 'türkiye': 'TR',
  'puerto rico': 'PR', 'guam': 'GU', 'south africa': 'ZA', 'singapore': 'SG', 'malaysia': 'MY', 'japan': 'JP'
};

function countryCode(address = {}) {
  const raw = String(address.country_code || address.country || '').trim();
  if (!raw) return 'US'; // older addresses were US-only and left the country empty
  if (/^[a-z]{2}$/i.test(raw)) return raw.toUpperCase();
  return NAMES[raw.toLowerCase()] || raw.toUpperCase();
}

const cleanZone = (z, i) => ({
  id: String(z.id || `zone-${i + 1}`).slice(0, 40),
  name: String(z.name || 'Zone').slice(0, 80),
  countries: [...new Set([].concat(z.countries || []).map(c => String(c).trim().toUpperCase()).filter(c => c === '*' || /^[A-Z]{2}$/.test(c)))],
  first_half_kg: Math.max(0, round2(z.first_half_kg)),
  extra_half_kg: Math.max(0, round2(z.extra_half_kg)),
  free_over: z.free_over === null || z.free_over === '' || z.free_over === undefined ? null : Math.max(0, round2(z.free_over)),
  min_days: Math.max(0, parseInt(z.min_days, 10) || 0),
  max_days: Math.max(0, parseInt(z.max_days, 10) || 0),
  active: z.active !== false
});

// The zones in use: saved by the admin, else the defaults (also if the table doesn't exist yet)
async function loadZones() {
  try {
    const [rows] = await pool.query('SELECT zones FROM shipping_rates ORDER BY updated_date DESC LIMIT 1');
    const saved = rows[0]?.zones;
    const list = typeof saved === 'string' ? JSON.parse(saved) : saved;
    if (Array.isArray(list) && list.length) return { zones: list.map(cleanZone), saved: true };
  } catch { /* fall through to the defaults */ }
  return { zones: DEFAULT_ZONES.map(cleanZone), saved: false };
}

async function saveZones(zones) {
  const list = (Array.isArray(zones) ? zones : []).slice(0, 40).map(cleanZone);
  if (!list.length) throw Object.assign(new Error('Add at least one shipping zone'), { status: 400 });
  await pool.query('DELETE FROM shipping_rates');
  await pool.query('INSERT INTO shipping_rates (id, zones, updated_date) VALUES (?, ?, NOW())', ['current', JSON.stringify(list)]);
  return list;
}

const zoneFor = (zones, code) =>
  zones.find(z => z.active && z.countries.includes(code)) || zones.find(z => z.active && z.countries.includes('*')) || null;

// Parcel weight in kg from [{ weight, quantity }] (weight in kg, empty = default)
function parcelKg(items = []) {
  const kg = items.reduce((sum, i) => sum + (Number(i.weight) > 0 ? Number(i.weight) : DEFAULT_ITEM_KG) * (Number(i.quantity) || 1), 0);
  return Math.ceil((kg + PACKAGING_KG) * 2) / 2;
}

/**
 * quote({ address, items: [{ weight, quantity }], subtotal }, zones?)
 * → { available, country, zone, cost, weight_kg, free_over, min_days, max_days }
 */
async function quote({ address, items = [], subtotal = 0 }, zones) {
  const list = zones || (await loadZones()).zones;
  const country = countryCode(address);
  const zone = zoneFor(list, country);
  if (!zone) return { available: false, country };
  const weight = parcelKg(items);
  const halves = Math.max(1, Math.round(weight * 2));
  const full = round2(zone.first_half_kg + (halves - 1) * zone.extra_half_kg);
  const free = zone.free_over !== null && Number(subtotal) >= zone.free_over;
  return {
    available: true,
    country,
    zone: zone.name,
    zone_id: zone.id,
    cost: free ? 0 : full,
    full_cost: full,
    weight_kg: weight,
    free_over: zone.free_over,
    min_days: zone.min_days,
    max_days: zone.max_days
  };
}

module.exports = { quote, loadZones, saveZones, countryCode, parcelKg, DEFAULT_ZONES, DEFAULT_ITEM_KG };
