// Old ("was") price and the saving, shown on cards and product pages.
// Only when the old price is really higher than today's price.
export function saleInfo(product) {
  const now = Number(product?.price) || 0;
  const was = Number(product?.original_price) || 0;
  if (!product?.sale || !(was > now) || !(now > 0)) return null;
  return {
    was: was.toFixed(2),
    save: (was - now).toFixed(2),
    percent: Math.round((1 - now / was) * 100),
  };
}
