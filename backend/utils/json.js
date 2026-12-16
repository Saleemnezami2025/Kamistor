// mysql2 already returns JSON columns as objects, while older rows may hold JSON strings.
// Accept both so a single bad row can't 500 an entire listing.
const parseJson = (value, defaultValue) => {
  if (value === null || value === undefined || value === '') return defaultValue;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return defaultValue;
  }
};

module.exports = { parseJson };
