import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CATEGORIES, categoryUrl } from "@/utils/urls";
import { Product } from "@/api/entities";
import { Category } from "@/api/entities";
import ProductCard from "../components/ProductCard";
import Seo from "../components/Seo";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidersHorizontal, ShoppingBag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import OutfitBuilderModal from "@/components/OutfitBuilderModal";
import CATEGORY_PAGES from "@/content/categoryCopy.json";
import { faqJsonLd } from "@/content/faqs";

export default function Shop() {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [subcategory, setSubcategory] = useState(null);
  const [subcategoryName, setSubcategoryName] = useState("");
  const [sort, setSort] = useState("newest");
  const [sizeFilter, setSizeFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [showOutfitBuilder, setShowOutfitBuilder] = useState(false);

  const routeParams = useParams();
  const navigate = useNavigate();
  const unknownPage = routeParams.category && !CATEGORIES.includes(routeParams.category.toLowerCase());

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    // Clean address (/women/suits) first; old ?category= links still work and move to the clean one
    const cat = routeParams.category?.toLowerCase() || params.get("category") || "all";
    const subcat = routeParams.subcategory || params.get("subcategory");
    const search = params.get("search") || "";
    if (!routeParams.category && params.get("category") && !search) {
      navigate(categoryUrl(cat, subcat), { replace: true });
      return;
    }
    setCategory(cat);
    setSubcategory(subcat);
    setSearchTerm(search);
    loadProducts();
    if (subcat) {
      loadSubcategoryName(subcat);
    } else {
      setSubcategoryName("");
    }
  }, [location.search, routeParams.category, routeParams.subcategory]);

  useEffect(() => {
    let result = [...products];

    // Search filter
    if (searchTerm.trim()) {
      result = result.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Category filter
    if (category !== "all") {
      result = result.filter(p => p.category === category);
    }

    // Subcategory filter
    if (subcategory) {
      result = result.filter(p => p.subcategory === subcategory);
    }

    // Size filter: only products that have this size in stock
    if (sizeFilter) {
      result = result.filter(p => {
        if (!(p.sizes || []).includes(sizeFilter) || !(Number(p.stock) > 0)) return false;
        const vs = (p.variants || []).filter(v => v && v.size);
        return !vs.length || vs.some(v => v.size === sizeFilter && Number(v.stock) > 0);
      });
    }

    // Sorting logic
    if (sort === "price-asc") {
      result.sort((a, b) => a.price - b.price);
    } else if (sort === "price-desc") {
      result.sort((a, b) => b.price - a.price);
    } else if (sort === "newest") {
      result.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    }

    setFilteredProducts(result);
  }, [products, category, subcategory, sort, searchTerm, sizeFilter]);

  // Sizes offered in the products currently shown (before the size filter)
  const sizeOptions = [...new Set(products
    .filter(p => (category === "all" || p.category === category) && (!subcategory || p.subcategory === subcategory))
    .flatMap(p => p.sizes || []))];
  const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"];
  sizeOptions.sort((a, b) => (SIZE_ORDER.indexOf(a) + 1 || 99) - (SIZE_ORDER.indexOf(b) + 1 || 99));

  const loadProducts = async () => {
    setLoading(true);
    try {
      const allProducts = await Product.list();
      setProducts(allProducts);
    } catch (error) {
      console.error("Error loading products:", error);
      if (error.message && error.message.includes('must be logged in')) {
        setAuthRequired(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadSubcategoryName = async (slug) => {
    try {
      const cats = await Category.filter({ slug: slug });
      if (cats.length > 0) {
        setSubcategoryName(cats[0].name);
      } else {
        setSubcategoryName("");
      }
    } catch (error) {
      console.error("Error loading subcategory name:", error);
      setSubcategoryName("");
    }
  };

  const CATEGORY_COPY = {
    women: { title: "Women's clothing", blurb: "Dresses, coats, everyday pieces and traditional Afghan and Pakistani occasion wear." },
    men: { title: "Men's clothing", blurb: "Tailoring, shalwar kameez and everyday menswear — or have it made to your measurements." },
    kids: { title: "Kids' clothing", blurb: "Comfortable clothes for school days, Eid and family occasions." },
    all: { title: "All clothing", blurb: "Everything from Kamistor, Sacramento — women, men and kids." }
  };
  const copy = CATEGORY_COPY[category] || CATEGORY_COPY.all;
  // Keyword-researched copy for this collection (title, intro, questions)
  const page = (subcategory && CATEGORY_PAGES[`${category}/${subcategory}`]) || (!subcategory && CATEGORY_PAGES[category]) || null;
  const pageFaqs = (page?.faqs || []).map(([question, answer]) => ({ question, answer }));
  const displayTitle = searchTerm ? `Search: "${searchTerm}"` :
                      page?.h1 ? page.h1 : subcategoryName ? subcategoryName : copy.title;
  const seoPath = categoryUrl(category, subcategory);

  if (unknownPage) {
    return (
      <div className="container-x py-24 text-center">
        <Seo title="Page not found | Kamistor" path={location.pathname} noindex />
        <p className="eyebrow">404</p>
        <h1 className="mt-3 font-display text-5xl">We couldn't find that page</h1>
        <p className="mt-3 text-ink-soft">It may have moved. Try the shop or the search.</p>
        <Link to="/shop" className="btn-ink mt-8 inline-flex">Browse all clothing</Link>
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-pink-100 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl font-bold text-gray-900">Shop</h1>
            <p className="mt-4 text-lg text-gray-600">Login required to view products</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center py-16">
            <div className="bg-white rounded-lg shadow-md p-8 max-w-md mx-auto">
              <ShoppingBag className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Login Required</h3>
              <p className="text-gray-600 mb-6">Please log in to browse our product collection.</p>
              <Button onClick={() => window.location.reload()} className="bg-pink-600 hover:bg-pink-700">
                Login to Shop
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <Seo
        title={!searchTerm && page?.title ? page.title : `${displayTitle} | Kamistor Sacramento`}
        description={!searchTerm && page?.description ? page.description : `Shop ${displayTitle.toLowerCase()} at Kamistor, a Sacramento, California clothing store. ${copy.blurb} Free US shipping over $50.`}
        path={seoPath}
        noindex={Boolean(searchTerm)}
        jsonLd={!searchTerm && pageFaqs.length ? faqJsonLd(pageFaqs) : undefined}
      />
      <header className="container-x border-b border-ink/10 pb-8 pt-12 md:pt-16">
        <p className="eyebrow">Shop</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">{displayTitle}</h1>
        {!searchTerm && <p className="mt-3 max-w-3xl text-ink-soft">{page?.intro || copy.blurb}</p>}
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        {/* Filters and Sorting */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 border-b border-pink-100 pb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-medium text-gray-700">
              <SlidersHorizontal className="w-5 h-5 text-gray-500" />
              <span>Filters</span>
            </div>
            <Button
              onClick={() => setShowOutfitBuilder(true)}
              variant="outline"
              className="border-pink-300 text-pink-600 hover:bg-pink-50"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Build Your Outfit
            </Button>
            {sizeOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Show only my size">
                <span className="ml-1 text-sm text-gray-600">My size:</span>
                {sizeOptions.map(s => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={sizeFilter === s}
                    onClick={() => setSizeFilter(f => (f === s ? "" : s))}
                    className={`min-w-[2.5rem] rounded-full border px-3 py-1 text-sm font-medium transition-colors ${sizeFilter === s ? "border-rose-600 bg-rose-600 text-white" : "border-rose-200 bg-white text-ink hover:border-rose-400"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Sort by:</span>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-[180px] border-pink-200" aria-label="Sort products">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-lg animate-pulse">
                <Skeleton className="aspect-[4/5] w-full rounded-t-lg" />
                <div className="p-4 space-y-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-8">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!loading && filteredProducts.length === 0 && !authRequired && (
          <div className="text-center col-span-full py-16">
            <p className="text-gray-600 text-lg">
              {searchTerm
                ? `No products found matching "${searchTerm}".`
                : "No products found in this category."}
            </p>
          </div>
        )}

        {/* Questions about this collection (also given to Google and AI assistants as FAQ data) */}
        {!searchTerm && pageFaqs.length > 0 && (
          <section aria-labelledby="collection-faq" className="mx-auto mt-20 max-w-3xl">
            <h2 id="collection-faq" className="font-display text-3xl text-ink md:text-4xl">Good to know</h2>
            <div className="mt-6 divide-y divide-rose-200 border-y border-rose-200">
              {pageFaqs.map((f, i) => (
                <details key={f.question} className="group py-5" open={i === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-ink [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-rose-200 text-rose-600 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-ink-soft">{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* Outfit Builder Modal */}
        <OutfitBuilderModal
          isOpen={showOutfitBuilder}
          onClose={() => setShowOutfitBuilder(false)}
          category={category}
        />
      </div>
    </div>
  );
}
