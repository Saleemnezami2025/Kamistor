// Clean, readable addresses for search engines and people:
//   /products/laila-embroidered-lawn-suit   /women   /women/suits   /shops/laila-boutique   /guides/eid-outfits
export const CATEGORIES = ["women", "men", "kids"];

export const productUrl = (product) => `/products/${product?.slug || product?.id || ""}`;

export const categoryUrl = (category, subcategory) => {
  if (!category || category === "all") return "/shop";
  return subcategory ? `/${category}/${subcategory}` : `/${category}`;
};

export const shopUrl = (slug) => `/shops/${slug}`;

export const guideUrl = (slug) => (slug ? `/guides/${slug}` : "/guides");
