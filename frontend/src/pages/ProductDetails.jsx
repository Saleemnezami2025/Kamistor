import React, { useState, useEffect } from "react";
import { saleInfo } from "@/lib/salePrice";
import { productTypeLabel } from "@/lib/productTitle";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Product } from "@/api/entities";
import { CartItem } from "@/api/entities";
import { User } from "@/api/entities";
import { Wishlist } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, Plus, Minus, Heart, Shield, Truck, Sparkles, Camera, Ruler } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { createPageUrl } from "@/utils";
import { productUrl, categoryUrl, shopUrl } from "@/utils/urls";
import OutfitBuilderModal from "../components/OutfitBuilderModal";
import TryOnModal from "../components/TryOnModal";
import SizeFinder from "../components/SizeFinder";
import { recommendSize, loadBody } from "@/lib/sizing";
import { SIZE_CHART, FIT_LABELS } from "@/content/sizeChart";
import { deliveryWindow, upcomingSeason, ORIGIN_LABELS } from "@/lib/delivery";
import { vendors } from "@/api/apiClient";
import ReportListing from "../components/ReportListing";
import BackInStock from "../components/BackInStock";
import ProductRecommendations, { addToBrowsingHistory } from "../components/ProductRecommendations";
import ReviewList from "../components/reviews/ReviewList";
import ReviewForm from "../components/reviews/ReviewForm";
import { Order } from "@/api/entities";
import Seo from "../components/Seo";
import { absoluteUrl } from "@/config/site";
import { useBack } from "../components/mobile/AppChrome";
import { ArrowLeft, Share2, Shirt } from "lucide-react";

export default function ProductDetails() {
  const location = useLocation();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [addingToCart, setAddingToCart] = useState(false);
  const [error, setError] = useState("");
  const [showOutfitBuilder, setShowOutfitBuilder] = useState(false);
  const [showFittingRoom, setShowFittingRoom] = useState(false);
  const [showSizeFinder, setShowSizeFinder] = useState(false);
  const [fitSize, setFitSize] = useState(null); // size suggested from measurements saved on this device
  const [user, setUser] = useState(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [userOrder, setUserOrder] = useState(null);
  const [canReview, setCanReview] = useState(false);
  const [wishlistItemId, setWishlistItemId] = useState(null);
  const [likesDelta, setLikesDelta] = useState(0);
  const goBack = useBack("/shop");
  const likes = Math.max(0, (Number(product?.likes_count) || 0) + likesDelta);
  // Stock per size/colour when the product tracks it, otherwise the product total
  const variants = Array.isArray(product?.variants) ? product.variants.filter(v => v && (v.size || v.color)) : [];
  const variantStock = (size, color) => variants
    .filter(v => (!size || !v.size || v.size === size) && (!color || !v.color || v.color === color))
    .reduce((n, v) => n + (Number(v.stock) || 0), 0);
  const stockLeft = variants.length && (selectedSize || selectedColor)
    ? variantStock(selectedSize, selectedColor)
    : Number(product?.stock) || 0;

  const hasSizes = Array.isArray(product?.sizes) && product.sizes.length > 0;
  const hasColors = Array.isArray(product?.colors) && product.colors.length > 0;
  const selectionComplete = (!hasSizes || selectedSize) && (!hasColors || selectedColor);

  // /products/<slug> (clean address) or the old /ProductDetails?id=<id>
  const { slug } = useParams();
  const legacyId = new URLSearchParams(location.search).get("id");
  const productKey = slug || legacyId;

  useEffect(() => {
    if (productKey) loadProduct(productKey);
  }, [productKey]);

  // Old links move to the clean address, so there is only one address per product
  useEffect(() => {
    if (product && legacyId && !slug && product.slug) navigate(productUrl(product), { replace: true });
  }, [product, legacyId, slug]);

  useEffect(() => {
    if (product?.id) loadUser(product.id);
  }, [product?.id]);

  const [sellerInfo, setSellerInfo] = useState(null);
  useEffect(() => {
    setSellerInfo(null);
    if (product?.vendor_slug) vendors.store(product.vendor_slug).then(s => setSellerInfo(s.seller_disclosure)).catch(() => {});
  }, [product?.vendor_slug]);

  const loadUser = async (productId) => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      return;
    }

    try {
      const currentUser = await User.me();
      setUser(currentUser);

      // Check if user has purchased this product
      if (productId && currentUser) {
        const saved = await Wishlist.filter({ product_id: productId }).catch(() => []);
        setWishlistItemId(saved[0]?.id || null);

        const orders = await Order.filter({ 
          customer_email: currentUser.email,
          status: "delivered"
        });
        const orderWithProduct = orders.find(o => 
          o.items?.some(item => item.product_id === productId)
        );
        if (orderWithProduct) {
          setUserOrder(orderWithProduct);
          setCanReview(true);
        }
      }
    } catch (error) {
      setUser(null);
    }
  };

  const loadProduct = async (id) => {
    setLoading(true);
    try {
      const fetchedProduct = await Product.get(id);
      setProduct(fetchedProduct);

      // Track this product view for recommendations
      addToBrowsingHistory(fetchedProduct.id);
      
      // Set default selections (reset first so choices don't leak from the previously viewed product)
      setSelectedSize("");
      setSelectedColor("");
      setSelectedImage(0);
      setQuantity(1);
      const suggested = recommendSize(fetchedProduct.category, loadBody(fetchedProduct.category), fetchedProduct.sizes, fetchedProduct.fit_type);
      setFitSize(suggested?.size || null);
      if (fetchedProduct.sizes && Array.isArray(fetchedProduct.sizes) && fetchedProduct.sizes.length > 0) {
        // Default to the suggested size, or the first size that is still in stock
        const vs = (fetchedProduct.variants || []).filter(v => v && v.size);
        const inStock = (size) => !vs.length || vs.some(v => v.size === size && Number(v.stock) > 0);
        setSelectedSize([suggested?.size, ...fetchedProduct.sizes].find(s => s && inStock(s)) || fetchedProduct.sizes[0]);
      }
      if (fetchedProduct.colors && Array.isArray(fetchedProduct.colors) && fetchedProduct.colors.length > 0) {
        const firstColor = fetchedProduct.colors[0];
        if (firstColor && firstColor.name) {
          setSelectedColor(firstColor.name);
        }
      }
    } catch (error) {
      console.error("Error loading product:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleWishlistToggle = async () => {
    if (!user) {
      toast.info("Log in to save items to your wishlist.");
      return;
    }
    try {
      if (wishlistItemId) {
        await Wishlist.delete(wishlistItemId);
        setWishlistItemId(null);
        setLikesDelta(d => d - 1);
        toast.success("Removed from your wishlist");
      } else {
        const created = await Wishlist.create({ product_id: product.id });
        setWishlistItemId(created.id);
        setLikesDelta(d => d + 1);
        toast.success("Saved to your wishlist");
      }
    } catch (error) {
      console.error("Wishlist update failed:", error);
      toast.error("Couldn't update your wishlist. Please try again.");
    }
  };

  const handleAddToCart = async () => {
    setError("");
    
    if (!selectionComplete) {
      setError(hasSizes && hasColors ? "Please select both size and color." : `Please select a ${hasSizes ? 'size' : 'color'}.`);
      return;
    }
    
    setAddingToCart(true);
    try {
      let userEmail = null;
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const currentUser = await User.me();
          userEmail = currentUser.email;
        } catch (error) {
          userEmail = null;
        }
      }

      if (userEmail) {
        await CartItem.create({
          product_id: product.id,
          quantity,
          size: selectedSize,
          color: selectedColor,
          user_email: userEmail,
        });
      } else {
        const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
        const existingItemIndex = guestCart.findIndex(item => 
          item.product_id === product.id && 
          item.size === selectedSize && 
          item.color === selectedColor
        );
        
        if (existingItemIndex >= 0) {
          guestCart[existingItemIndex].quantity += quantity;
        } else {
          guestCart.push({
            id: `guest_${Date.now()}`,
            product_id: product.id,
            quantity,
            size: selectedSize,
            color: selectedColor,
            user_email: 'guest',
            created_date: new Date().toISOString()
          });
        }
        
        localStorage.setItem('guestCart', JSON.stringify(guestCart));
      }
      
      toast.success(`${product.name} has been added to your bag`);
      window.dispatchEvent(new Event('cart-updated'));
      setTimeout(() => {
        window.location.reload(); 
      }, 1000);

    } catch (error) {
      console.error("Error adding to cart:", error);
      setError("There was an error adding the item to your cart. Please try again.");
    } finally {
      setAddingToCart(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-2 gap-12">
          <div>
            <Skeleton className="w-full aspect-square rounded-lg" />
            <div className="grid grid-cols-4 gap-4 mt-4">
              <Skeleton className="w-full aspect-square rounded" />
              <Skeleton className="w-full aspect-square rounded" />
              <Skeleton className="w-full aspect-square rounded" />
              <Skeleton className="w-full aspect-square rounded" />
            </div>
          </div>
          <div className="space-y-6">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return <div className="text-center py-20">Product not found.</div>;
  }

  const productPath = productUrl(product);
  const productImages = (product.images || []).filter(Boolean);
  const productJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description || undefined,
      image: productImages.length ? productImages : undefined,
      sku: product.id,
      brand: { "@type": "Brand", name: product.vendor_name || "Kamistor" },
      category: product.subcategory || product.category,
      color: hasColors ? product.colors.map(c => c.name).join(', ') : undefined,
      // Only real, approved customer reviews — never shown when there are none
      aggregateRating: product.rating_count > 0
        ? { "@type": "AggregateRating", ratingValue: product.rating_avg, reviewCount: product.rating_count, bestRating: 5, worstRating: 1 }
        : undefined,
      offers: {
        "@type": "Offer",
        url: absoluteUrl(productPath),
        priceCurrency: "USD",
        price: Number(product.price).toFixed(2),
        itemCondition: "https://schema.org/NewCondition",
        availability: stockLeft > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        seller: { "@type": "Organization", name: product.vendor_name || "Kamistor" },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
          shippingRate: { "@type": "MonetaryAmount", value: Number(product.price) >= 50 ? "0.00" : "10.00", currency: "USD" }
        },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "US",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 30,
          returnMethod: "https://schema.org/ReturnByMail"
        }
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: product.category ? `${product.category[0].toUpperCase()}${product.category.slice(1)}` : "Shop", item: absoluteUrl(categoryUrl(product.category)) },
        { "@type": "ListItem", position: 3, name: product.name, item: absoluteUrl(productPath) }
      ]
    }
  ];

  return (
    <div className="min-h-screen">
      <Seo
        title={`${product.name}${productTypeLabel(product) ? ` — ${productTypeLabel(product)}` : ''} | Kamistor`}
        description={(product.description || `${product.name} from Kamistor, Sacramento.`).slice(0, 155)}
        path={productPath}
        image={productImages[0]}
        type="product"
        jsonLd={productJsonLd}
      />
      {/* Phones: app-style buy bar that stays in thumb reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rose-100 bg-white/95 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-16px_rgba(74,13,38,0.35)] backdrop-blur md:hidden">
        {(stockLeft === 0 || stockLeft <= 5 || selectedSize || selectedColor) && (
          <p className="mb-2 truncate text-center text-[11px] text-ink-muted">
            {stockLeft === 0 ? 'Sold out' : stockLeft <= 5 ? `Only ${stockLeft} left` : [selectedColor, selectedSize && `Size ${selectedSize}`].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleWishlistToggle}
            aria-label={wishlistItemId ? "Remove from wishlist" : "Save to wishlist"}
            aria-pressed={Boolean(wishlistItemId)}
            className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-2xl border-[1.5px] border-rose-200 bg-white text-rose-600 active:scale-95"
          >
            <Heart className={`h-[22px] w-[22px] ${wishlistItemId ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={addingToCart || stockLeft === 0}
            className="h-[54px] flex-1 rounded-2xl bg-rose-600 px-4 text-base font-bold text-white shadow-[0_10px_24px_-12px_rgba(194,24,91,0.7)] active:scale-[0.98] disabled:opacity-50"
          >
            {stockLeft === 0 ? 'Sold out' : addingToCart ? 'Adding…' : `Add to bag · $${Number(product.price || 0).toFixed(2)}`}
          </button>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-28 md:py-12">
        <div className="grid md:grid-cols-2 gap-6 md:gap-12">
          {/* Image gallery */}
          <div>
            {/* Phones: swipeable, edge-to-edge photos with dots */}
            <div className="relative -mx-4 md:hidden">
              <div className="absolute inset-x-3 top-3 z-10 flex justify-between">
                <button type="button" onClick={goBack} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-ink shadow-sm backdrop-blur active:scale-95">
                  <ArrowLeft className="h-5 w-5" strokeWidth={1.8} />
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Share"
                    onClick={async () => {
                      const url = absoluteUrl(productUrl(product));
                      try {
                        if (navigator.share) await navigator.share({ title: product.name, url });
                        else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
                      } catch (e) { /* share sheet closed */ }
                    }}
                    className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-ink shadow-sm backdrop-blur active:scale-95"
                  >
                    <Share2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </button>
                  {['women', 'men'].includes(product.category) && (
                    <button type="button" onClick={() => setShowFittingRoom(true)} className="flex h-11 items-center gap-1.5 rounded-full bg-white/90 px-3.5 text-xs font-bold text-ink shadow-sm backdrop-blur active:scale-95">
                      <Shirt className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" /> Try on
                    </button>
                  )}
                </div>
              </div>
              <div
                className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                tabIndex={0}
                role="region"
                aria-label="Product photos — swipe to see more"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  const i = Math.round(el.scrollLeft / el.clientWidth);
                  if (i !== selectedImage) setSelectedImage(i);
                }}
              >
                {(productImages.length ? productImages : [null]).map((img, index) => (
                  <img
                    key={index}
                    src={img || "https://images.unsplash.com/photo-1571945153237-4929e783af4a?auto=format&fit=crop&q=80&w=500&h=600"}
                    alt={index === 0 ? product.name : `${product.name}, photo ${index + 1}`}
                    loading={index === 0 ? "eager" : "lazy"}
                    className="aspect-[4/5] w-full shrink-0 snap-center object-cover bg-rose-50"
                  />
                ))}
              </div>
              {productImages.length > 1 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-9 flex justify-center gap-1.5" aria-hidden="true">
                  {productImages.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full shadow-sm transition-all ${i === selectedImage ? 'w-[18px] bg-white' : 'w-1.5 bg-white/60'}`} />
                  ))}
                </div>
              )}
            </div>

            {/* Tablets and desktop: large photo with thumbnails */}
            <div className="hidden md:block aspect-[4/5] rounded-2xl overflow-hidden bg-gray-100 shadow-lg">
              <img
                src={product.images?.[selectedImage] || "https://images.unsplash.com/photo-1571945153237-4929e783af4a?auto=format&fit=crop&q=80&w=500&h=600"}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {product.images && product.images.length > 1 && (
              <div className="hidden md:grid grid-cols-4 gap-4 mt-4">
                {product.images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 ${
                      selectedImage === index ? "border-pink-500" : "border-transparent"
                    }`}
                  >
                    <img src={img} alt={`${product.name} thumbnail ${index + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6 max-md:relative max-md:z-10 max-md:-mx-4 max-md:-mt-12 max-md:space-y-5 max-md:rounded-t-3xl max-md:bg-cream max-md:px-5 max-md:pt-5">
            <Badge variant="outline" className="text-pink-600 border-pink-200 max-md:border-0 max-md:p-0 max-md:text-[10px] max-md:font-bold max-md:uppercase max-md:tracking-[0.22em] max-md:text-ink-muted">{product.category}</Badge>
            <h1 className="text-2xl md:text-4xl font-bold text-gray-900 max-md:!mt-1 max-md:font-display max-md:text-[26px] max-md:font-semibold max-md:leading-tight max-md:text-ink">{product.name}</h1>
            {product.vendor_name && (
              <p className="-mt-3 text-sm text-ink-soft">
                Sold and shipped by{' '}
                <Link to={shopUrl(product.vendor_slug)} className="font-semibold text-rose-700 underline-offset-4 hover:underline">
                  {product.vendor_name}
                </Link>
              </p>
            )}
            
            <div className="flex items-center gap-4">
              <span className="text-3xl font-bold text-pink-600 max-md:font-display max-md:text-[28px] max-md:font-semibold">${Number(product.price || 0).toFixed(2)}</span>
              {saleInfo(product) && (
                <>
                  <span className="text-xl text-ink-muted line-through max-md:text-sm" aria-label={`Was $${saleInfo(product).was}`}>${saleInfo(product).was}</span>
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-sm font-bold text-white max-md:text-xs">-{saleInfo(product).percent}%</span>
                  <span className="text-sm font-semibold text-emerald-700 max-md:text-xs">Save ${saleInfo(product).save}</span>
                </>
              )}
              {product.rating_count > 0 && (
                <a href="#reviews" className="flex items-center gap-1">
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                  <span className="font-medium text-gray-700">{product.rating_avg}</span>
                  <span className="text-sm text-gray-500">({product.rating_count} {product.rating_count === 1 ? 'review' : 'reviews'})</span>
                </a>
              )}
            </div>

            <p className="text-gray-600 leading-relaxed">{product.description}</p>
            
            {/* Color Selector */}
            {product.colors && product.colors.length > 0 && (
              <div>
                <label className="font-medium text-gray-900 mb-2 block">
                  Color: <span className="font-bold text-pink-600">{selectedColor || 'Select a color'}</span>
                </label>
                <div className="flex gap-3">
                  {product.colors.map(color => (
                    <button
                      key={color.name}
                      onClick={() => setSelectedColor(color.name)}
                      style={{ backgroundColor: color.hex }}
                      className={`w-10 h-10 rounded-full border-2 transition-all ${
                        selectedColor === color.name 
                          ? 'ring-2 ring-offset-2 ring-pink-500 border-white scale-110' 
                          : 'border-gray-200 hover:scale-105'
                      }`}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {product.sizes && product.sizes.length > 0 && (
              <div>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span id="size-label" className="font-medium text-gray-900">
                    Size: <span className="font-bold text-pink-600">{selectedSize || 'Select a size'}</span>
                  </span>
                  <span className="flex items-center gap-4 text-sm">
                    {SIZE_CHART[product.category] && (
                      <button
                        type="button"
                        onClick={() => setShowSizeFinder(true)}
                        className="inline-flex items-center gap-1.5 font-semibold text-rose-700 underline-offset-4 hover:underline"
                      >
                        <Ruler className="h-4 w-4" aria-hidden="true" /> Find my size
                      </button>
                    )}
                    <Link to={createPageUrl("SizeGuide")} className="text-ink-muted underline-offset-4 hover:underline">Size chart</Link>
                  </span>
                </div>
                <div role="radiogroup" aria-labelledby="size-label" className="flex flex-wrap gap-2">
                  {product.sizes.map(size => {
                    const soldOut = variants.length > 0 && variantStock(size, selectedColor) === 0;
                    return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={selectedSize === size}
                      aria-label={soldOut ? `${size}, sold out` : undefined}
                      onClick={() => setSelectedSize(size)}
                      className={`relative min-w-[3.25rem] rounded-md border px-3 py-2.5 text-sm font-semibold transition-colors ${
                        soldOut
                          ? (selectedSize === size ? 'border-dashed border-rose-400 bg-rose-50 text-ink-muted line-through' : 'border-dashed border-ink/20 bg-white text-ink-muted line-through')
                          : selectedSize === size
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-rose-200 bg-white text-ink hover:border-rose-400'
                      }`}
                    >
                      {size}
                      {fitSize === size && (
                        <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-saffron px-1.5 text-[10px] font-bold leading-4 text-night">
                          Your fit
                        </span>
                      )}
                    </button>
                    );
                  })}
                </div>
                {fitSize && (
                  <p className="mt-2 text-sm text-ink-soft">
                    Based on your saved measurements, <strong className="text-ink">{fitSize}</strong> should fit you.
                  </p>
                )}
              </div>
            )}

            {/* Fit details */}
            {(product.fit_type || product.model_height || product.fit_notes || product.fiber_content || product.origin) && (
              <dl className="grid gap-x-6 gap-y-1.5 rounded-md border border-rose-100 px-4 py-3 text-sm sm:grid-cols-[auto_1fr]">
                {product.fiber_content && (
                  <>
                    <dt className="text-ink-muted">Fabric</dt>
                    <dd className="text-ink">{product.fiber_content}</dd>
                  </>
                )}
                {product.origin && (
                  <>
                    <dt className="text-ink-muted">Made</dt>
                    <dd className="text-ink">{ORIGIN_LABELS[product.origin] || product.origin}</dd>
                  </>
                )}
                {product.care_instructions && (
                  <>
                    <dt className="text-ink-muted">Care</dt>
                    <dd className="text-ink">{product.care_instructions}</dd>
                  </>
                )}
                {product.fit_type && (
                  <>
                    <dt className="text-ink-muted">Fit</dt>
                    <dd className="font-medium text-ink">{FIT_LABELS[product.fit_type] || product.fit_type}</dd>
                  </>
                )}
                {product.model_height && product.model_size && (
                  <>
                    <dt className="text-ink-muted">Model</dt>
                    <dd className="text-ink">{product.model_height}, wearing size {product.model_size}</dd>
                  </>
                )}
                {product.fit_notes && (
                  <>
                    <dt className="text-ink-muted">Fit advice</dt>
                    <dd className="text-ink">{product.fit_notes}</dd>
                  </>
                )}
              </dl>
            )}

            {/* High-volume marketplace sellers' details are shown to buyers (INFORM Act) */}
            {sellerInfo && (
              <div className="rounded-md border border-ink/10 px-4 py-3 text-sm">
                <p className="font-semibold text-ink">Seller information</p>
                <p className="text-ink-soft">{[sellerInfo.name, sellerInfo.owner].filter(Boolean).join(' · ')}</p>
                {sellerInfo.address && <p className="text-ink-soft">{sellerInfo.address}</p>}
                <p className="text-ink-soft">{[sellerInfo.phone, sellerInfo.email].filter(Boolean).join(' · ')}</p>
              </div>
            )}

            {/* Delivery promise: ships inside the US, estimated arrival, Eid order-by date */}
            {stockLeft > 0 && (() => {
              const window = deliveryWindow(product.vendor_name ? 1 : 0);
              const season = upcomingSeason();
              return (
                <div className="space-y-1.5 rounded-md border border-rose-100 px-4 py-3 text-sm">
                  <p className="flex items-start gap-2 text-ink">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                    <span>Arrives <strong>{window.label}</strong> in the US</span>
                  </p>
                  <p className="pl-6 text-ink-soft">
                    {product.vendor_name
                      ? `Ships from ${product.vendor_location || 'the seller'} inside the US — no customs or import duties.`
                      : 'Ships worldwide from our workshop in India. Shipping is worked out at checkout for your country; import duties, if any, are paid on delivery.'}
                  </p>
                  {season && (
                    <p className="pl-6 font-semibold text-rose-700">Order by {season.byLabel} for {season.name}.</p>
                  )}
                </div>
              );
            })()}

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            )}

            {stockLeft === 0 && (
              <BackInStock key={`${product.id}-${selectedSize}`} productId={product.id} size={variants.length ? selectedSize : ""} defaultEmail={user?.email || ""} />
            )}

            {/* Live stock and likes */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border border-rose-100 bg-rose-50/60 px-4 py-3 text-sm">
              {stockLeft === 0 ? (
                <span className="font-semibold text-ink-muted">Sold out — save it to your wishlist and check back soon</span>
              ) : stockLeft <= 5 ? (
                <span className="flex items-center gap-2 font-semibold text-rose-600">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />
                  Only {stockLeft} left — order soon
                </span>
              ) : (
                <span className="flex items-center gap-2 text-ink-soft">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  In stock · {stockLeft} available
                </span>
              )}
              {likes > 0 && (
                <span className="flex items-center gap-1.5 text-ink-soft">
                  <Heart className="h-4 w-4 fill-rose-500 text-rose-500" aria-hidden="true" />
                  <strong className="tabular-nums text-ink">{likes}</strong> {likes === 1 ? 'person has' : 'people have'} saved this
                </span>
              )}
            </div>

            {/* Quantity and Add to Cart */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex items-center border border-gray-200 rounded-lg p-2">
                <Button variant="ghost" size="icon" onClick={() => setQuantity(q => Math.max(1, q - 1))} className="w-8 h-8" aria-label="Decrease quantity">
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="w-12 text-center font-bold">{quantity}</span>
                <Button variant="ghost" size="icon" onClick={() => setQuantity(q => (stockLeft > 0 ? Math.min(stockLeft, q + 1) : q + 1))} className="w-8 h-8" aria-label="Increase quantity">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <Button
                size="lg"
                onClick={handleAddToCart}
                disabled={addingToCart || !selectionComplete || stockLeft === 0}
                className="flex-1 bg-pink-600 hover:bg-pink-700 disabled:opacity-50"
              >
                {stockLeft === 0 ? "Sold out" : addingToCart ? "Adding..." : "Add to Cart"}
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={handleWishlistToggle}
                aria-label={wishlistItemId ? "Remove from wishlist" : "Save to wishlist"}
                aria-pressed={Boolean(wishlistItemId)}
                className="border-pink-200 text-pink-600 hover:bg-pink-50"
              >
                <Heart className={`w-5 h-5 ${wishlistItemId ? 'fill-current' : ''}`} />
              </Button>
            </div>

            {/* AI try-on: upload a photo and see yourself wearing this (not offered for kids' items) */}
            {['women', 'men'].includes(product.category) && (
              <button
                type="button"
                onClick={() => setShowFittingRoom(true)}
                className="flex w-full items-center gap-4 rounded-xl border-2 border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4 text-left transition-colors hover:border-rose-400"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-gray-900">See it on you</span>
                  <span className="block text-sm text-gray-600">Virtual fitting room — upload your photo and see this on you. Free and private.</span>
                </span>
              </button>
            )}

            {/* Build Outfit Button */}
            <div className="border-t border-pink-100 pt-6">
              <Button
                onClick={() => setShowOutfitBuilder(true)}
                variant="outline"
                className="w-full border-pink-300 text-pink-600 hover:bg-pink-50"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                Build Complete Outfit with This Item
              </Button>
            </div>

            <ReportListing productId={product.id} />
            
            <div className="space-y-4">
                <div className="flex items-center gap-3 text-sm text-gray-600">
                    <Truck className="w-5 h-5 text-pink-500" />
                    <span>Free shipping on orders over $150 • Delivery in 10-20 business days</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-600">
                    <Shield className="w-5 h-5 text-pink-500" />
                    <span>Secure payments and easy returns</span>
                </div>
            </div>
          </div>
        </div>

        {/* Outfit Builder Modal */}
        <OutfitBuilderModal
          isOpen={showOutfitBuilder}
          onClose={() => setShowOutfitBuilder(false)}
          category={product?.category}
        />
        
        {/* AI virtual fitting room */}
        {showFittingRoom && (
          <TryOnModal
            product={product}
            onClose={() => setShowFittingRoom(false)}
            imageIndex={selectedImage}
            onAddToBag={stockLeft > 0 ? handleAddToCart : null}
          />
        )}

        {showSizeFinder && (
          <SizeFinder
            open
            onOpenChange={setShowSizeFinder}
            product={product}
            onChoose={(size) => { setSelectedSize(size); setFitSize(size); }}
          />
        )}
      </div>
      
      {/* Reviews Section */}
      {product && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-8">Customer Reviews</h2>
          
          {showReviewForm && user ? (
            <div className="mb-8">
              <ReviewForm
                product={product}
                order={userOrder}
                user={user}
                onSuccess={() => {
                  setShowReviewForm(false);
                  window.location.reload();
                }}
                onCancel={() => setShowReviewForm(false)}
              />
            </div>
          ) : null}

          <div id="reviews" className="scroll-mt-40" />
          <ReviewList
            productId={product.id}
            onWriteReview={canReview ? () => setShowReviewForm(true) : null}
          />
        </div>
      )}

      {/* AI-Powered Recommendations */}
      {product && (
        <ProductRecommendations 
          currentProducts={[product]}
          context="product_detail"
          title="You Might Also Like"
          limit={6}
        />
      )}
    </div>
  );
}