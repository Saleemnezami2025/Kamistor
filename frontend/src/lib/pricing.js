// Single source for cart/checkout math. The backend recomputes the same numbers
// when an order is placed (backend/routes/orders.js), so keep the defaults in sync.
export const DEFAULT_PRICING = {
  free_shipping_threshold: 150,
  shipping_cost: 10,
  tax_rate: 8
};

export const REFERRAL_DISCOUNT_PERCENT = 10;

export function getPricingSettings(storeSettings) {
  const s = storeSettings || {};
  const pick = (key) => (s[key] !== null && s[key] !== undefined && s[key] !== '' ? Number(s[key]) : DEFAULT_PRICING[key]);
  return {
    freeShippingThreshold: pick('free_shipping_threshold'),
    shippingCost: pick('shipping_cost'),
    taxRate: pick('tax_rate')
  };
}

const round2 = (n) => Math.round(n * 100) / 100;

// taxRateOverride: the rate for the delivery address (from /orders/tax-rate); tax is 0 until it's known
export function calculateTotals(subtotal, storeSettings, discountPercent = 0, taxRateOverride = 0) {
  const { freeShippingThreshold, shippingCost } = getPricingSettings(storeSettings);
  const taxRate = Number(taxRateOverride) || 0;
  const discount = round2(subtotal * discountPercent / 100);
  const shipping = subtotal > 0 && subtotal >= freeShippingThreshold ? 0 : (subtotal > 0 ? shippingCost : 0);
  const tax = round2((subtotal - discount) * taxRate / 100);
  return {
    subtotal: round2(subtotal),
    discount,
    shipping,
    tax,
    total: round2(subtotal - discount + shipping + tax),
    freeShippingThreshold,
    amountToFreeShipping: Math.max(0, round2(freeShippingThreshold - subtotal))
  };
}
