// INFORM Consumers Act (federal law for online marketplaces).
// A "high-volume" seller has 200+ sales and $5,000+ revenue in any 12 months: we must hold verified
// bank, tax ID and contact details and have them re-confirmed every year. At $20,000+ a year the
// seller's name and contact details must be shown to buyers.
const { sellerLines } = require('./earnings');

const HIGH_VOLUME_SALES = 200;
const HIGH_VOLUME_REVENUE = 5000;
const DISCLOSURE_REVENUE = 20000;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

async function informStatus(vendor) {
  const since = Date.now() - YEAR_MS;
  const lines = (await sellerLines(vendor.id)).filter(l =>
    !['cancelled', 'awaiting_payment'].includes(l.state) && new Date(l.created_date).getTime() >= since
  );
  const sales = lines.length;
  const revenue = Math.round(lines.reduce((s, l) => s + l.gross, 0) * 100) / 100;
  const highVolume = sales >= HIGH_VOLUME_SALES && revenue >= HIGH_VOLUME_REVENUE;
  const certifiedAt = vendor.info_certified_at ? new Date(vendor.info_certified_at).getTime() : 0;
  return {
    sales_12m: sales,
    revenue_12m: revenue,
    high_volume: highVolume,
    disclosure_required: highVolume && revenue >= DISCLOSURE_REVENUE,
    certification_due: highVolume && Date.now() - certifiedAt > YEAR_MS,
    certified_at: vendor.info_certified_at || null
  };
}

// What buyers see about a high-volume seller (home-based sellers may show city/state instead of a street)
const disclosure = (vendor, user) => ({
  name: vendor.store_name,
  owner: user?.full_name || null,
  address: vendor.business_address || vendor.location || null,
  phone: vendor.contact_phone || null,
  email: vendor.contact_email || null
});

module.exports = { informStatus, disclosure, HIGH_VOLUME_SALES, HIGH_VOLUME_REVENUE, DISCLOSURE_REVENUE };
