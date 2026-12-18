// What a product is, in the words people search, for its page title:
// "Laila Embroidered Lawn Suit — Women's Salwar Kameez | Kamistor".
// The same list is in backend/seo/index.js (the page Google reads first) — keep them in step.
export const TYPE_LABELS = {
  suits: "Women's Salwar Kameez",
  "party-wedding": "Pakistani Party & Wedding Wear",
  kurtis: "Women's Kurti",
  dupattas: "Dupatta",
  "shalwar-kameez": "Men's Shalwar Kameez",
  kurtas: "Men's Kurta",
  waistcoats: "Men's Waistcoat",
  girls: "Girls' Eid Outfit",
  boys: "Boys' Kurta & Shalwar Kameez",
  "afghan-dresses": "Afghan Dress",
  "perahan-tunban": "Afghan Perahan Tunban",
};

// The label, unless the product's name already says it (no "Shalwar Kameez — Men's Shalwar Kameez")
export function productTypeLabel(product) {
  const label = TYPE_LABELS[product?.subcategory];
  if (!label) return "";
  const name = String(product?.name || "").toLowerCase();
  const main = label.toLowerCase().replace(/^(women's|men's|girls'|boys'|pakistani|afghan)\s+/, "").split(/\s+&\s+|\s+/)[0];
  return main && name.includes(main.replace(/s$/, "")) ? "" : label;
}
