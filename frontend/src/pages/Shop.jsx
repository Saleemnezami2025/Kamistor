import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { categoryUrl } from "@/utils/urls";
import { useSections, sectionName } from "@/lib/sections";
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
import useIsPhone from "@/hooks/useIsPhone";
import AppTile from "../components/mobile/AppTile";
import { AppBar, BottomSheet } from "../components/mobile/AppChrome";
import { ChevronDown, Check } from "lucide-react";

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
  const phone = useIsPhone();
  const [sheet, setSheet] = useState(null); // phones: "filter" | "sort"
  const [subcats, setSubcats] = useState([]);

  useEffect(() => {
    Category.list("sort_order").then(list => setSubcats((list || []).filter(c => c.is_active !== false && c.parent_category))).catch(() => {});
  }, []);

  const routeParams = useParams();
  const navigate = useNavigate();
  // Sections come from Admin -> Categories (Women, Men, Kids, and any added later)
  const { sections, loaded: sectionsLoaded } = useSections();
  const unknownPage = Boolean(routeParams.category) && sectionsLoaded && !sections.some(sec => sec.slug === routeParams.category.toLowerCase());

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

  // Category tabs on a section page: All women · Suits · Party & Wedding … (types with products, plus the open one)
  const sectionTabs = category !== "all" && !searchTerm
    ? [
        { key: "", label: `All ${sectionName(sections, category)}`, to: categoryUrl(category), count: products.filter(p => p.category === category).length },
        ...subcats
          .filter(c => c.parent_category === category)
          .map(c => ({ key: c.slug, label: c.name, to: categoryUrl(category, c.slug), count: products.filter(p => p.category === category && p.subcategory === c.slug).length }))
          .filter(t => t.count > 0 || t.key === subcategory)
      ]
    : [];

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
  const openSection = sections.find(sec => sec.slug === category);
  const copy = CATEGORY_COPY[category]
    || (openSection ? { title: openSection.name, blurb: openSection.description || `${openSection.name} from Kamistor, shipped from Sacramento, California.` } : CATEGORY_COPY.all);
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
        description={!searchTerm && page?.description ? page.description : `Shop ${displayTitle.toLowerCase()} at Kamistor, a Sacramento, California clothing store. ${copy.blurb} Free US shipping over $150.`}
        path={seoPath}
        noindex={Boolean(searchTerm)}
        jsonLd={!searchTerm && pageFaqs.length ? faqJsonLd(pageFaqs) : undefined}
      />
      {phone && (
        <PhoneShop
          title={displayTitle}
          intro={!searchTerm ? (page?.intro || copy.blurb) : ""}
          loading={loading}
          products={filteredProducts}
          category={category}
          subcategory={subcategory}
          subcats={subcats}
          sections={sections}
          sectionTabs={sectionTabs}
          sizeOptions={sizeOptions}
          sizeFilter={sizeFilter}
          setSizeFilter={setSizeFilter}
          sort={sort}
          setSort={setSort}
          sheet={sheet}
          setSheet={setSheet}
          onOutfit={() => setShowOutfitBuilder(true)}
          searchTerm={searchTerm}
        />
      )}
      {!phone && <>
      <header className="container-x border-b border-ink/10 pb-8 pt-12 md:pt-16">
        <p className="eyebrow">Shop</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">{displayTitle}</h1>
        {!searchTerm && <p className="mt-3 max-w-3xl text-ink-soft">{page?.intro || copy.blurb}</p>}
        {sectionTabs.length > 1 && (
          <nav aria-label={`${category} categories`} className="mt-8 flex flex-wrap gap-2">
            {sectionTabs.map(t => {
              const on = (subcategory || "") === t.key;
              return (
                <Link
                  key={t.key || "all"}
                  to={t.to}
                  aria-current={on ? "page" : undefined}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium capitalize transition-colors ${on ? "border-rose-600 bg-rose-600 text-white" : "border-rose-200 bg-white text-ink hover:border-rose-400"}`}
                >
                  {t.label}
                  <span className={`text-xs tabular-nums ${on ? "text-white/80" : "text-ink-muted"}`}>{t.count}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      </>}
      <div className={phone ? "px-4" : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12"}>
        {!phone && <>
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

        </>}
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
          <section aria-labelledby="collection-faq" className="mx-auto mt-20 max-w-3xl max-md:mt-12">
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

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" }
];

// Phones: app-style collection screen
function PhoneShop({ title, intro, loading, products, category, subcategory, subcats, sections = [], sectionTabs = [], sizeOptions, sizeFilter, setSizeFilter, sort, setSort, sheet, setSheet, onOutfit, searchTerm }) {
  const activeFilters = (category !== "all" ? 1 : 0) + (subcategory ? 1 : 0) + (sizeFilter ? 1 : 0);
  const sortLabel = SORTS.find(x => x.value === sort)?.label || "Newest";
  const chip = (on) => `h-9 min-w-[48px] shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${on ? "border-rose-600 bg-rose-600 text-white" : "border-rose-200 bg-white text-ink"}`;
  return (
    <>
      <AppBar title={title} subtitle={loading ? "Loading…" : `${products.length} ${products.length === 1 ? "style" : "styles"}`} />
      <h1 className="sr-only">{title}</h1>

      {/* Sticky filter + sort */}
      <div className="sticky top-14 z-30 grid grid-cols-2 border-b border-rose-100 bg-white">
        <button type="button" onClick={() => setSheet("filter")} className="flex h-[46px] items-center justify-center gap-2 border-r border-rose-100 text-sm font-semibold text-ink">
          <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" /> Filter
          {activeFilters > 0 && <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-rose-600 px-1 text-[11px] text-white">{activeFilters}</span>}
        </button>
        <button type="button" onClick={() => setSheet("sort")} className="flex h-[46px] items-center justify-center gap-1.5 text-sm font-semibold text-ink">
          Sort: {sortLabel.replace("Price: ", "")} <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Category tabs: All women · Suits · … */}
      {sectionTabs.length > 1 && (
        <nav aria-label={`${category} categories`} className="flex gap-2 overflow-x-auto border-b border-rose-100 px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sectionTabs.map(t => (
            <Link key={t.key || "all"} to={t.to} aria-current={(subcategory || "") === t.key ? "page" : undefined}
              className={`${chip((subcategory || "") === t.key)} inline-flex items-center gap-1.5 capitalize`}>
              {t.label} <span className="text-[11px] font-medium opacity-70">{t.count}</span>
            </Link>
          ))}
        </nav>
      )}

      {/* Size chips */}
      {sizeOptions.length > 0 && (
        <div role="group" aria-label="Show only my size" className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sizeOptions.map(sz => (
            <button key={sz} type="button" aria-pressed={sizeFilter === sz} onClick={() => setSizeFilter(f => (f === sz ? "" : sz))} className={chip(sizeFilter === sz)}>{sz}</button>
          ))}
        </div>
      )}

      {intro && <div className="px-4 pb-3"><p className="line-clamp-2 text-[13px] leading-relaxed text-ink-soft">{intro}</p></div>}

      {/* Products */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-[18px] px-4 pt-0.5">
        {loading
          ? [...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] rounded-[14px] bg-rose-100" />
                <div className="mt-2 h-3.5 w-3/4 rounded bg-rose-100" />
                <div className="mt-1.5 h-3.5 w-1/3 rounded bg-rose-100" />
              </div>
            ))
          : products.map(p => <AppTile key={p.id} product={p} />)}
      </div>

      {/* Filter sheet */}
      <BottomSheet
        open={sheet === "filter"}
        title="Filter"
        onClose={() => setSheet(null)}
        footer={
          <div className="flex gap-3">
            <Link to={searchTerm ? `/shop?search=${encodeURIComponent(searchTerm)}` : "/shop"} onClick={() => { setSizeFilter(""); setSheet(null); }} className="flex h-12 flex-1 items-center justify-center rounded-2xl border border-rose-200 bg-white text-sm font-semibold text-ink">Clear all</Link>
            <button type="button" onClick={() => setSheet(null)} className="h-12 flex-[2] rounded-2xl bg-rose-600 text-sm font-bold text-white">Show {products.length} {products.length === 1 ? "style" : "styles"}</button>
          </div>
        }
      >
        <p className="mb-2 mt-2 text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Category</p>
        <div className="flex flex-wrap gap-2">
          <Link to="/shop" onClick={() => setSheet(null)} className={`${chip(category === "all")} inline-flex items-center`}>All</Link>
          {sections.map(sec => (
            <Link key={sec.slug} to={categoryUrl(sec.slug)} onClick={() => setSheet(null)} className={`${chip(category === sec.slug && !subcategory)} inline-flex items-center`}>{sec.name}</Link>
          ))}
        </div>
        {category !== "all" && subcats.some(c => c.parent_category === category) && (
          <>
            <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Type</p>
            <div className="flex flex-wrap gap-2">
              {subcats.filter(c => c.parent_category === category).map(c => (
                <Link key={c.id} to={categoryUrl(category, c.slug)} onClick={() => setSheet(null)} className={`${chip(subcategory === c.slug)} inline-flex items-center`}>{c.name}</Link>
              ))}
            </div>
          </>
        )}
        {sizeOptions.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Size in stock</p>
            <div className="flex flex-wrap gap-2">
              {sizeOptions.map(sz => (
                <button key={sz} type="button" aria-pressed={sizeFilter === sz} onClick={() => setSizeFilter(f => (f === sz ? "" : sz))} className={chip(sizeFilter === sz)}>{sz}</button>
              ))}
            </div>
          </>
        )}
        <button type="button" onClick={() => { setSheet(null); onOutfit(); }} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white py-3 text-sm font-semibold text-rose-600">
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Build your outfit
        </button>
      </BottomSheet>

      {/* Sort sheet */}
      <BottomSheet open={sheet === "sort"} title="Sort by" onClose={() => setSheet(null)}>
        <ul className="divide-y divide-rose-100" role="radiogroup" aria-label="Sort products">
          {SORTS.map(o => (
            <li key={o.value}>
              <button type="button" role="radio" aria-checked={sort === o.value} onClick={() => { setSort(o.value); setSheet(null); }} className="flex w-full items-center justify-between py-4 text-left text-[15px] text-ink">
                <span className={sort === o.value ? "font-semibold text-rose-600" : ""}>{o.label}</span>
                {sort === o.value && <Check className="h-5 w-5 text-rose-600" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  );
}
