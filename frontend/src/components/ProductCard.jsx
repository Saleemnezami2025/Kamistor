import React, { useState, useEffect } from "react";
import { saleInfo } from "@/lib/salePrice";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { productUrl } from "@/utils/urls";
import { Wishlist } from "@/api/entities";
import { User } from "@/api/entities";
import { Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ProductCard({ product }) {
  const sale = saleInfo(product);
  const [isInWishlist, setIsInWishlist] = useState(false);
  const [user, setUser] = useState(null);
  const [loadingWishlist, setLoadingWishlist] = useState(false);
  const [likes, setLikes] = useState(Number(product.likes_count) || 0);

  useEffect(() => {
    setLikes(Number(product.likes_count) || 0);
    checkWishlistStatus();
  }, [product.id]);

  const stock = Number(product.stock) || 0;

  const checkWishlistStatus = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setIsInWishlist(false);
      return;
    }
    
    try {
      const currentUser = await User.me();
      setUser(currentUser);
      
      if (currentUser) {
        const wishlistItems = await Wishlist.filter({
          user_email: currentUser.email,
          product_id: product.id
        });
        setIsInWishlist(wishlistItems.length > 0);
      }
    } catch (error) {
      // User not logged in
      setUser(null);
      setIsInWishlist(false);
    }
  };

  const handleWishlistToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast.error("Please log in to add items to your wishlist");
      return;
    }

    setLoadingWishlist(true);
    try {
      if (isInWishlist) {
        // Remove from wishlist
        const wishlistItems = await Wishlist.filter({
          user_email: user.email,
          product_id: product.id
        });
        
        if (wishlistItems.length > 0) {
          await Wishlist.delete(wishlistItems[0].id);
          setIsInWishlist(false);
          setLikes(n => Math.max(0, n - 1));
          toast.success("Removed from wishlist");
        }
      } else {
        // Add to wishlist
        await Wishlist.create({
          user_email: user.email,
          product_id: product.id
        });
        setIsInWishlist(true);
        setLikes(n => n + 1);
        toast.success("Added to wishlist");
      }
    } catch (error) {
      console.error("Wishlist error:", error);
      toast.error("Failed to update wishlist");
    } finally {
      setLoadingWishlist(false);
    }
  };


  return (
    <>
      <Link to={productUrl(product)} className="group block">
        <div className="overflow-hidden rounded-md border border-rose-100 bg-white transition-shadow duration-300 hover:shadow-[0_24px_50px_-28px_rgba(74,13,38,0.45)]">
          {/* Product Image */}
          <div className="relative aspect-[4/5] overflow-hidden bg-rose-50">
            <img
              src={product.images?.[0] || "https://images.unsplash.com/photo-1571945153237-4929e783af4a?auto=format&fit=crop&q=80"}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />

            {/* Badges */}
            <div className="absolute bottom-3 left-3 flex flex-col gap-2">
              {sale && (
                <Badge className="rounded-full border-0 bg-rose-600 text-white hover:bg-rose-600">-{sale.percent}%</Badge>
              )}
              {product.stock === 0 && (
                <Badge variant="secondary" className="rounded-full border-0 bg-ink/80 text-white">
                  Sold out
                </Badge>
              )}
            </div>

            {/* Action Buttons */}
            <div className="absolute right-3 top-3 flex flex-col gap-2">
              {/* Wishlist Button */}
              <button
                type="button"
                onClick={handleWishlistToggle}
                disabled={loadingWishlist}
                aria-label={isInWishlist ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                aria-pressed={isInWishlist}
                className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-all ${
                  isInWishlist
                    ? 'bg-rose-600 text-white'
                    : 'bg-white/90 text-ink hover:bg-rose-600 hover:text-white'
                } ${loadingWishlist ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-white' : ''}`} />
              </button>
            </div>
          </div>

          {/* Product Info */}
          <div className="px-3 pb-3 pt-3.5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{product.category}</p>
            <h3 className="mt-1 line-clamp-1 text-[15px] font-semibold text-ink transition-colors group-hover:text-rose-600">
              {product.name}
            </h3>

            {/* Price */}
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-xl font-semibold text-rose-600">
                ${Number(product.price || 0).toFixed(2)}
              </span>
              {sale && (
                <>
                  <span className="text-sm text-ink-muted line-through" aria-label={`Was $${sale.was}`}>${sale.was}</span>
                  <span className="text-xs font-semibold text-emerald-700">Save ${sale.save}</span>
                </>
              )}
            </div>

            {/* Live social proof: real stock and real wishlist saves */}
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              {stock === 0 ? (
                <span className="font-medium text-ink-muted">Sold out</span>
              ) : stock <= 5 ? (
                <span className="flex items-center gap-1.5 font-semibold text-rose-600">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />
                  Only {stock} left
                </span>
              ) : (
                <span className="text-ink-soft">{stock} in stock</span>
              )}
              {likes > 0 && (
                <span className="flex items-center gap-1 text-ink-soft" title={`${likes} ${likes === 1 ? 'person has' : 'people have'} saved this`}>
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                  <span className="tabular-nums">{likes}</span>
                  <span className="sr-only">likes</span>
                </span>
              )}
            </div>

            <span className={`mt-3 flex h-9 items-center justify-center rounded-sm text-xs font-semibold tracking-wide transition-colors ${stock === 0 ? 'bg-ink/10 text-ink-muted' : 'bg-night text-cream group-hover:bg-rose-600'}`}>
              {stock === 0 ? 'View details' : 'Choose size'}
            </span>
          </div>
        </div>
      </Link>
    </>
  );
}