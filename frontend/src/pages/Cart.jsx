import React, { useState, useEffect, useCallback } from "react";
import { validateGuestCart, writeGuestCart } from "@/lib/cart";
import { toast } from "sonner";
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
import useIsPhone from "@/hooks/useIsPhone";
import { AppBar } from "../components/mobile/AppChrome";
import { Lock, X } from "lucide-react";

export default function CartPage() {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(false);
  const [storeSettings, setStoreSettings] = useState(null);
  const phone = useIsPhone();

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
      let removed = 0;

      if (currentUser) {
        items = await CartItem.filter({ user_email: currentUser.email });
      } else {
        // The browser bag is checked first: products deleted or hidden since they were added drop out
        ({ items, removed } = await validateGuestCart());
      }

      // One missing product must never empty the whole bag: look each one up separately
      const productIds = [...new Set(items.map(item => item.product_id))];
      const results = await Promise.allSettled(productIds.map(id => Product.get(id)));
      const productsMap = {};
      results.forEach(r => { if (r.status === 'fulfilled' && r.value?.id) productsMap[r.value.id] = r.value; });
      const missing = items.filter(item => !productsMap[item.product_id]);
      if (missing.length) {
        removed += missing.length;
        items = items.filter(item => productsMap[item.product_id]);
        if (currentUser) await Promise.allSettled(missing.map(item => CartItem.delete(item.id)));
        else writeGuestCart(items);
      }
      if (removed > 0) {
        toast.info(`${removed} ${removed === 1 ? 'item was' : 'items were'} removed from your bag because ${removed === 1 ? "it's" : "they're"} no longer available.`);
        window.dispatchEvent(new Event('cart-updated'));
      }

      setProducts(productsMap);
      setCartItems(items);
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
  // Shipping depends on the country (worked out at checkout); US orders over the free amount ship free
  const shipping = totals.shipping === 0 ? 0 : null;
  const total = totals.subtotal;

  // Get cart products for recommendations
  const cartProducts = cartItems.map(item => products[item.product_id]).filter(Boolean);

  if (phone) {
    return (
      <PhoneBag
        loading={loading}
        cartItems={cartItems}
        products={products}
        subtotal={subtotal}
        shipping={shipping}
        total={total}
        freeShippingThreshold={freeShippingThreshold}
        updateQuantity={updateQuantity}
        removeItem={removeItem}
      />
    );
  }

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
                    <span className="font-medium">{shipping === 0 ? <span className="text-green-600">Free in the US</span> : <span className="text-gray-500">At checkout</span>}</span>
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

// Phones: app-style bag with a checkout bar in thumb reach
function PhoneBag({ loading, cartItems, products, subtotal, shipping, total, freeShippingThreshold, updateQuantity, removeItem }) {
  const lines = cartItems.filter(item => products[item.product_id]);
  const count = lines.reduce((n, item) => n + item.quantity, 0);
  const money = (n) => `$${Number(n || 0).toFixed(2)}`;
  const left = Math.max(0, (Number(freeShippingThreshold) || 0) - subtotal);
  const progress = freeShippingThreshold ? Math.min(100, (subtotal / freeShippingThreshold) * 100) : 100;

  return (
    <div className="min-h-screen bg-cream pb-[calc(96px+env(safe-area-inset-bottom))]">
      <AppBar title={`Your bag${loading ? "" : ` (${count})`}`} fallback="/shop" search={false} bag={false} />
      <h1 className="sr-only">Your bag</h1>

      {loading ? (
        <div className="space-y-4 px-4 pt-4">
          {[0, 1].map(i => <div key={i} className="flex animate-pulse gap-3"><div className="h-28 w-[84px] rounded-xl bg-rose-100" /><div className="flex-1 space-y-2 pt-1"><div className="h-4 w-3/4 rounded bg-rose-100" /><div className="h-3 w-1/2 rounded bg-rose-100" /></div></div>)}
        </div>
      ) : lines.length === 0 ? (
        <div className="px-6 pt-16 text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-blush text-rose-600"><ShoppingBag className="h-9 w-9" strokeWidth={1.5} aria-hidden="true" /></span>
          <h2 className="mt-5 font-display text-3xl text-ink">Your bag is empty</h2>
          <p className="mt-2 text-sm text-ink-soft">Find something you love — it will wait for you here.</p>
          <Link to={createPageUrl("Shop")} className="mt-7 inline-flex h-12 items-center rounded-2xl bg-rose-600 px-8 text-sm font-bold text-white">Start shopping</Link>
        </div>
      ) : (
        <>
          {/* Free shipping progress */}
          {freeShippingThreshold > 0 && (
            <div className="mx-4 mt-1 rounded-[14px] bg-blush px-3.5 py-3">
              <p className="text-[13px] font-bold text-rose-700">
                {left > 0 ? <>Add {money(left)} more for free US shipping</> : <>You&apos;ve unlocked free US shipping</>}
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-white"><div className="h-1.5 rounded-full bg-rose-600 transition-all" style={{ width: `${progress}%` }} /></div>
            </div>
          )}

          {/* Items */}
          <ul className="px-4 pt-1.5">
            {lines.map(item => {
              const product = products[item.product_id];
              const options = [item.color, item.size && `Size ${item.size}`].filter(Boolean).join(" · ");
              return (
                <li key={item.id || `${item.product_id}-${item.size}-${item.color}`} className="flex gap-3 border-b border-rose-100 py-3.5">
                  <img src={product.images?.[0]} alt={product.name} className="h-28 w-[84px] shrink-0 rounded-xl object-cover object-top" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-ink">{product.name}</span>
                      <button type="button" onClick={() => removeItem(item.id || item.product_id)} aria-label={`Remove ${product.name}`} className="-mr-2 -mt-1.5 grid h-8 w-8 shrink-0 place-items-center text-ink-muted">
                        <X className="h-[18px] w-[18px]" aria-hidden="true" />
                      </button>
                    </div>
                    {options && <span className="text-xs text-ink-muted">{options}</span>}
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-rose-200 bg-white">
                        <button type="button" onClick={() => updateQuantity(item, item.quantity - 1)} aria-label="Fewer" className="grid h-9 w-9 place-items-center text-ink"><Minus className="h-4 w-4" /></button>
                        <span className="min-w-[22px] text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                        <button type="button" onClick={() => updateQuantity(item, item.quantity + 1)} aria-label="More" className="grid h-9 w-9 place-items-center text-ink"><Plus className="h-4 w-4" /></button>
                      </div>
                      <span className="font-display text-[19px] font-semibold text-rose-600">{money((product.price || 0) * item.quantity)}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Summary */}
          <dl className="mx-4 mt-3.5 space-y-2 rounded-2xl border border-rose-100 bg-white px-4 py-3.5 text-sm">
            <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd className="font-semibold">{money(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">Shipping</dt><dd className={`font-semibold ${shipping === 0 ? "text-emerald-700" : ""}`}>{shipping === 0 ? "Free in the US" : "At checkout"}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">Sales tax</dt><dd className="text-ink-soft">At checkout</dd></div>
            <div className="flex justify-between border-t border-rose-100 pt-2"><dt className="font-bold">Total</dt><dd className="font-display text-[22px] font-semibold">{money(total)}</dd></div>
          </dl>

          {/* Checkout bar */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rose-100 bg-white/95 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur">
            <Link to={createPageUrl("Checkout")} className="flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-rose-600 text-base font-bold text-white active:scale-[0.99]">
              <Lock className="h-[18px] w-[18px]" aria-hidden="true" /> Checkout securely · {money(total)}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
