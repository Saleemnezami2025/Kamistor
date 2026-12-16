import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { productUrl } from "@/utils/urls";
import { Wishlist } from "@/api/entities";
import { Product } from "@/api/entities";
import { CartItem } from "@/api/entities";
import { User } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, ShoppingCart, Trash2, Star, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export default function WishlistPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState({});
  const [removingItems, setRemovingItems] = useState({});

  useEffect(() => {
    loadWishlist();
  }, []);

  const loadWishlist = async () => {
    setLoading(true);
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      setWishlistItems([]);
      return;
    }
    
    try {
      const currentUser = await User.me();
      setUser(currentUser);

      // Load wishlist items
      const items = await Wishlist.filter({ user_email: currentUser.email });
      setWishlistItems(items);

      // Load product details
      if (items.length > 0) {
        const productIds = items.map(item => item.product_id);
        const productsData = await Promise.all(
          productIds.map(id => Product.get(id).catch(() => null))
        );
        
        const productsMap = {};
        productsData.forEach((product, index) => {
          if (product) {
            productsMap[productIds[index]] = product;
          }
        });
        setProducts(productsMap);
      }
    } catch (error) {
      console.error("Error loading wishlist:", error);
      if (error.message?.includes("must be logged in")) {
        toast.error("Please log in to view your wishlist");
        navigate(createPageUrl("Home"));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveFromWishlist = async (wishlistItemId, productName) => {
    setRemovingItems(prev => ({ ...prev, [wishlistItemId]: true }));
    try {
      await Wishlist.delete(wishlistItemId);
      toast.success(`${productName} removed from wishlist`);
      await loadWishlist();
    } catch (error) {
      console.error("Error removing from wishlist:", error);
      toast.error("Failed to remove item from wishlist");
    } finally {
      setRemovingItems(prev => ({ ...prev, [wishlistItemId]: false }));
    }
  };

  const handleAddToCart = async (product, wishlistItemId) => {
    setAddingToCart(prev => ({ ...prev, [product.id]: true }));
    try {
      // Check if product has variants (sizes/colors)
      if ((product.sizes && product.sizes.length > 0) || (product.colors && product.colors.length > 0)) {
        // Redirect to product details page to select size/color
        toast.info("Please select size and color on the product page");
        navigate(productUrl(product));
        return;
      }

      // Add to cart with default values
      await CartItem.create({
        product_id: product.id,
        quantity: 1,
        size: product.sizes?.[0] || "",
        color: product.colors?.[0]?.name || "",
        user_email: user.email
      });

      toast.success(`${product.name} added to cart!`);
      
      // Optionally remove from wishlist after adding to cart
      if (wishlistItemId) {
        await Wishlist.delete(wishlistItemId);
        await loadWishlist();
      }
    } catch (error) {
      console.error("Error adding to cart:", error);
      toast.error("Failed to add item to cart");
    } finally {
      setAddingToCart(prev => ({ ...prev, [product.id]: false }));
    }
  };

  const handleAddAllToCart = async () => {
    const productsToAdd = wishlistItems
      .map(item => products[item.product_id])
      .filter(product => product && product.stock > 0);

    if (productsToAdd.length === 0) {
      toast.error("No available items to add to cart");
      return;
    }

    toast.info(`Adding ${productsToAdd.length} items to cart...`);
    
    for (const product of productsToAdd) {
      const wishlistItem = wishlistItems.find(item => item.product_id === product.id);
      await handleAddToCart(product, wishlistItem.id);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <Card>
            <CardContent className="text-center py-16">
              <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Login Required</h2>
              <p className="text-gray-600 mb-6">Please log in to view your wishlist</p>
              <Button onClick={() => navigate(createPageUrl("Home"))} className="bg-pink-600 hover:bg-pink-700">
                Go to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Heart className="w-8 h-8 text-pink-600 fill-pink-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">My Wishlist</h1>
              <p className="text-gray-600 mt-1">
                {wishlistItems.length} {wishlistItems.length === 1 ? 'item' : 'items'} saved
              </p>
            </div>
          </div>
          {wishlistItems.length > 0 && (
            <Button 
              onClick={handleAddAllToCart}
              className="bg-pink-600 hover:bg-pink-700"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Add All to Cart
            </Button>
          )}
        </div>

        {/* Wishlist Items */}
        {wishlistItems.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16">
              <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Your Wishlist is Empty</h2>
              <p className="text-gray-600 mb-6">
                Start adding products you love to your wishlist!
              </p>
              <Button onClick={() => navigate(createPageUrl("Shop"))} className="bg-pink-600 hover:bg-pink-700">
                Continue Shopping
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wishlistItems.map((item) => {
              const product = products[item.product_id];
              
              if (!product) {
                return null;
              }

              const isAddingToCart = addingToCart[product.id];
              const isRemoving = removingItems[item.id];

              return (
                <Card key={item.id} className="group overflow-hidden hover:shadow-lg transition-all">
                  <CardContent className="p-0">
                    {/* Product Image */}
                    <div 
                      className="relative aspect-[4/5] overflow-hidden bg-gray-100 cursor-pointer"
                      onClick={() => navigate(productUrl(product))}
                    >
                      <img
                        src={product.images?.[0] || "https://images.unsplash.com/photo-1571945153237-4929e783af4a"}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      
                      {/* Badges */}
                      <div className="absolute top-3 left-3 flex flex-col gap-2">
                        {product.sale && (
                          <Badge className="bg-red-500 text-white border-0">Sale</Badge>
                        )}
                        {product.stock === 0 && (
                          <Badge className="bg-gray-500 text-white border-0">Out of Stock</Badge>
                        )}
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFromWishlist(item.id, product.name);
                        }}
                        disabled={isRemoving}
                        className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center transition-all"
                      >
                        {isRemoving ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Trash2 className="w-5 h-5" />
                        )}
                      </button>
                    </div>

                    {/* Product Info */}
                    <div className="p-4">
                      <h3 
                        className="font-semibold text-gray-900 mb-1 line-clamp-2 cursor-pointer hover:text-pink-600 transition-colors"
                        onClick={() => navigate(productUrl(product))}
                      >
                        {product.name}
                      </h3>
                      
                      <p className="text-sm text-gray-500 mb-2 capitalize">{product.category}</p>
                      
                      {/* Rating — only real, approved reviews */}
                      {product.rating_count > 0 && (
                        <div className="flex items-center gap-1 mb-2">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${
                                i < Math.round(product.rating_avg) ? "text-yellow-400 fill-yellow-400" : "text-gray-300"
                              }`}
                            />
                          ))}
                          <span className="text-sm text-gray-600 ml-1">{product.rating_avg} ({product.rating_count})</span>
                        </div>
                      )}
                      
                      {/* Price */}
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-lg font-bold text-pink-600">
                          ${Number(product.price || 0).toFixed(2)}
                        </span>
                        {product.sale && product.original_price && (
                          <span className="text-sm text-gray-400 line-through">
                            ${Number(product.original_price || 0).toFixed(2)}
                          </span>
                        )}
                      </div>

                      {/* Add to Cart Button */}
                      <Button
                        onClick={() => handleAddToCart(product, item.id)}
                        disabled={isAddingToCart || product.stock === 0}
                        className="w-full bg-pink-600 hover:bg-pink-700"
                        size="sm"
                      >
                        {isAddingToCart ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Adding...
                          </>
                        ) : product.stock === 0 ? (
                          "Out of Stock"
                        ) : (
                          <>
                            <ShoppingCart className="w-4 h-4 mr-2" />
                            Add to Cart
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}