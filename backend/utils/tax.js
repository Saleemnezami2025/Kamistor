// Sales tax for a delivery address, from the admin-editable tax_rates table.
// City match first, then the whole state; states without a rate are not taxed.
const pool = require('../config/db');

const STATES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT',
  delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL',
  indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT',
  nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA',
  'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
  vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY'
};

const stateCode = (s) => {
  const v = String(s || '').trim();
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase();
  return STATES[v.toLowerCase()] || null;
};

async function taxRateFor(address = {}) {
  // US sales tax only applies to US addresses (a Canadian "ON" or a UK county is not a US state)
  const { countryCode } = require('./shipping');
  if (countryCode(address) !== 'US') return { rate: 0, label: 'No US sales tax' };
  const state = stateCode(address.state);
  if (!state) return { rate: 0, label: 'No sales tax' };
  const city = String(address.city || '').trim();
  const [rows] = await pool.query(
    `SELECT state, city, rate FROM tax_rates WHERE state = ? AND (city IS NULL OR LOWER(city) = LOWER(?))
     ORDER BY city IS NULL LIMIT 1`,
    [state, city]
  );
  if (!rows[0]) return { rate: 0, label: 'No sales tax' };
  const rate = Number(rows[0].rate);
  return { rate, label: `${rows[0].city ? `${rows[0].city}, ` : ''}${state} sales tax ${rate}%` };
}

module.exports = { taxRateFor, stateCode };
