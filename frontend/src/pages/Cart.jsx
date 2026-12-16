import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { CartItem } from "@/api/entities";
import { Product } from "@/api/entities";
import { User } from "@/api/entities";
import { StoreSettings } from "@/api/entities";
import { calculateTotals } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import ProductRecommendations from "../components/ProductRecommendations";

export default function CartPage() {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(false);
  const [storeSettings, setStoreSettings] = useState(null);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const settings = await StoreSettings.list();
      if (settings.length > 0) {
        setStoreSettings(settings[0]);
      }

      let currentUser = null;
      const token = localStorage.getItem('token');
      if (token) {
        try {
          currentUser = await User.me();
          setUser(currentUser);
        } catch (error) {
          setIsGuest(true);
        }
      } else {
        setIsGuest(true);
      }

      let items = [];
      
      if (currentUser) {
        items = await CartItem.filter({ user_email: currentUser.email });
      } else {
        const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
        items = guestCart;
      }
      
      setCartItems(items);

      if (items.length > 0) {
        const productIds = [...new Set(items.map(item => item.product_id))];
        const fetchedProducts = await Promise.all(
          productIds.map(id => Product.get(id))
        );
        const productsMap = fetchedProducts.reduce((acc, p) => {
          acc[p.id] = p;
          return acc;
        }, {});
        setProducts(productsMap);
      }
    } catch (error) {
      console.error("Error loading cart:", error);
      setCartItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const updateQuantity = async (item, newQuantity) => {
    try {
      if (newQuantity < 1) {
        await removeItem(item.id || item.product_id);
        return;
      }

      if (user && !isGuest) {
        await CartItem.update(item.id, { quantity: newQuantity });
        window.dispatchEvent(new Event('cart-updated'));
      } else {
        const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
        const itemIndex = guestCart.findIndex(cartItem => 
          cartItem.id === item.id || 
          (cartItem.product_id === item.product_id && cartItem.size === item.size && cartItem.color === item.color)
        );
        
        if (itemIndex >= 0) {
          guestCart[itemIndex].quantity = newQuantity;
          localStorage.setItem('guestCart', JSON.stringify(guestCart));
          window.dispatchEvent(new Event('cart-updated'));
        }
      }
      
      loadCart();
    } catch (error) {
      console.error("Error updating quantity:", error);
    }
  };
  
  const removeItem = async (itemId) => {
    try {
      if (user && !isGuest) {
        await CartItem.delete(itemId);
        window.dispatchEvent(new Event('cart-updated'));
      } else {
        const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
        const updatedCart = guestCart.filter(cartItem => 
          cartItem.id !== itemId && cartItem.product_id !== itemId
        );
        localStorage.setItem('guestCart', JSON.stringify(updatedCart));
        window.dispatchEvent(new Event('cart-updated'));
      }
      
      loadCart();
    } catch (error) {
      console.error("Error removing item:", error);
    }
  };

  const subtotal = cartItems.reduce((sum, item) => {
    const product = products[item.product_id];
    return sum + (product?.price || 0) * item.quantity;
  }, 0);

  // Same rules as checkout and the server; tax is added at checkout
  const totals = calculateTotals(subtotal, storeSettings);
  const freeShippingThreshold = totals.freeShippingThreshold;
  const shipping = totals.shipping;
  const total = totals.subtotal + totals.shipping;

  // Get cart products for recommendations
  const cartProducts = cartItems.map(item => products[item.product_id]).filter(Boolean);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Skeleton className="h-10 w-1/4 mb-8" />
        <div className="grid lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
          <div>
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-3 mb-8">
          <ShoppingBag className="w-8 h-8 text-pink-600" />
          <h1 className="text-3xl font-bold text-gray-900">Your Shopping Cart</h1>
          {isGuest && (
            <span className="text-sm bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Guest Cart</span>
          )}
        </div>
        
        {cartItems.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-lg">
            <h2 className="text-xl font-semibold text-gray-800">Your cart is empty</h2>
            <p className="text-gray-500 mt-2 mb-6">Looks like you haven't added anything to your cart yet.</p>
            <Link to={createPageUrl("Shop")}>
              <Button className="bg-pink-600 hover:bg-pink-700">Start Shopping</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="grid lg:grid-cols-3 gap-12">
              <div className="lg:col-span-2 space-y-4">
                {cartItems.map(item => {
                  const product = products[item.product_id];
                  if (!product) return null;
                  return (
                    <div key={item.id || `${item.product_id}-${item.size}-${item.color}`} className="flex flex-col sm:flex-row items-start sm:items-center bg-white p-4 rounded-lg shadow-sm gap-4">
                      <img src={product.images[0]} alt={product.name} className="w-24 h-24 object-cover rounded-md self-center sm:self-start" />
                      <div className="flex-grow">
                        <h3 className="font-semibold text-gray-800">{product.name}</h3>
                        <p className="text-sm text-gray-500">Color: {item.color}</p>
                        <p className="text-sm text-gray-500">Size: {item.size}</p>
                        <p className="font-bold text-pink-600 mt-1">${Number(product.price || 0).toFixed(2)}</p>
                      </div>
                      <div className="flex items-center gap-4 w-full sm:w-auto justify-between">
                          <div className="flex items-center border border-gray-200 rounded-lg p-1">
                              <Button variant="ghost" size="icon" onClick={() => updateQuantity(item, item.quantity - 1)} className="w-6 h-6">
                                  <Minus className="w-3 h-3" />
                              </Button>
                              <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                              <Button variant="ghost" size="icon" onClick={() => updateQuantity(item, item.quantity + 1)} className="w-6 h-6">
                                  <Plus className="w-3 h-3" />
                              </Button>
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => removeItem(item.id || item.product_id)}>
                              <Trash2 className="w-5 h-5 text-gray-400 hover:text-red-500" />
                          </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm h-fit">
                <h2 className="text-xl font-semibold mb-6 border-b pb-4">Order Summary</h2>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-medium">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className="font-medium">{shipping === 0 ? <span className="text-green-600">Free</span> : `$${shipping.toFixed(2)}`}</span>
                  </div>
                  <div className="border-t my-4"></div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                </div>
                <Link to={createPageUrl("Checkout")} className="w-full">
                  <Button size="lg" className="w-full mt-6 bg-pink-600 hover:bg-pink-700">
                      Proceed to Checkout
                  </Button>
                </Link>
              </div>
            </div>

            {/* AI-Powered Recommendations */}
            {cartProducts.length > 0 && (
              <div className="mt-12">
                <ProductRecommendations 
                  currentProducts={cartProducts}
                  context="cart"
                  title="Complete Your Look"
                  limit={4}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}