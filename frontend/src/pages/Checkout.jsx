
import React, { useState, useEffect, useCallback } from 'react';
import AddressFields, { EMPTY_ADDRESS, normalizeAddress, addressComplete } from "@/components/AddressFields";
import { validateGuestCart } from "@/lib/cart";
import { useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { User } from '@/api/entities';
import { CartItem } from '@/api/entities';
import { Product } from '@/api/entities';
import { Order } from '@/api/entities';
import { ReferralCode } from '@/api/entities';
import { StoreSettings } from '@/api/entities';
import { auth, payments, orders, shipping } from '@/api/apiClient';
import { countryName } from '@/lib/countries';
import { calculateTotals, REFERRAL_DISCOUNT_PERCENT } from '@/lib/pricing';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Lock, ArrowLeft, Tag, CreditCard, User as UserIcon, ShoppingBag, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);

  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [storeSettings, setStoreSettings] = useState(null);

  // Customer Information
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    email: '',
    phone: ''
  });

  // Address Information
  const [shippingAddress, setShippingAddress] = useState({ ...EMPTY_ADDRESS });
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState({
    street: '', city: '', state: '', zip: '', country: 'USA'
  });

  // Referral Code
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [discountInfo, setDiscountInfo] = useState(null);
  const [referralError, setReferralError] = useState('');

  // Guest account creation option
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');

  const loadCheckoutData = useCallback(async () => {
    try {
      StoreSettings.list()
        .then(list => setStoreSettings(list[0] || null))
        .catch(() => setStoreSettings(null));

      // Try to get current user
      let currentUser = null;
      const token = localStorage.getItem('token');
      if (token) {
        try {
          currentUser = await User.me();
          setUser(currentUser);
          setIsGuest(false);
        
        // Load user's cart items
        const items = await CartItem.filter({ user_email: currentUser.email });
        setCartItems(items);
        
        // Pre-fill customer info from user account
        setCustomerInfo({
          name: currentUser.full_name || '',
          email: currentUser.email || '',
          phone: currentUser.phone || ''
        });

        // Pre-fill address if available
        if (currentUser.shipping_addresses && currentUser.shipping_addresses.length > 0) {
          const defaultAddress = currentUser.shipping_addresses.find(a => a.is_default) || currentUser.shipping_addresses[0];
          setShippingAddress(normalizeAddress(defaultAddress));
        }
        } catch (authError) {
          // Expired/invalid token - proceed as guest with the browser cart
          setUser(null);
          setIsGuest(true);
          setCartItems((await validateGuestCart()).items);
        }
      } else {
        // No token - proceed as guest
        setUser(null);
        setIsGuest(true);
        
        // Guest bag from this browser, checked so unavailable products don't reach checkout
        setCartItems((await validateGuestCart()).items);
      }

    } catch (err) {
      console.error("Failed to load checkout data", err);
      setError("Failed to load checkout data. Please try again.");
    } finally {
      setInitialLoading(false);
    }
  }, []);

  // Check if cart is empty and redirect
  useEffect(() => {
    if (!initialLoading && cartItems.length === 0) {
      toast.error("Your cart is empty!");
      navigate(createPageUrl("Shop"));
    }
  }, [cartItems.length, initialLoading, navigate]);

  // Load products when cart items change
  useEffect(() => {
    const loadProducts = async () => {
      if (cartItems.length > 0) {
        try {
          const productIds = cartItems.map(item => item.product_id);
          const fetchedProducts = await Product.list();
          const filteredProducts = fetchedProducts.filter(p => productIds.includes(p.id));
          setProducts(filteredProducts);
        } catch (error) {
          console.error("Error loading products:", error);
        }
      }
    };
    
    if (cartItems.length > 0) {
      loadProducts();
    }
  }, [cartItems]);

  // Initial data load
  useEffect(() => {
    loadCheckoutData();
    payments.config().then(c => setPaymentsEnabled(Boolean(c.enabled))).catch(() => setPaymentsEnabled(false));
  }, [loadCheckoutData]);

  // Shopper came back from Stripe without paying: release the reserved stock, keep the cart
  useEffect(() => {
    const cancelledId = new URLSearchParams(location.search).get('cancelled');
    if (!cancelledId) return;
    payments.cancel(cancelledId).catch(() => {});
    toast.info("Payment cancelled — your bag is still here whenever you're ready.");
    navigate(createPageUrl('Checkout'), { replace: true });
  }, [location.search, navigate]);

  const subtotal = cartItems.reduce((sum, item) => {
    const product = products.find(p => p.id === item.product_id);
    return sum + (product?.price || 0) * item.quantity;
  }, 0);

  // Sales tax depends on the delivery address (same lookup the server uses when the order is placed)
  const [tax, setTax] = useState({ rate: 0, label: '' });
  const [delivery, setDelivery] = useState('ship'); // 'ship' | 'pickup'
  useEffect(() => {
    if (delivery !== 'pickup' && !shippingAddress.state?.trim()) {
      setTax({ rate: 0, label: '' });
      return;
    }
    const timer = setTimeout(() => {
      const place = delivery === 'pickup' ? { state: 'CA', city: 'Sacramento', country_code: 'US' } : normalizeAddress(shippingAddress);
      orders.taxRate(place.state, place.city, place.country_code).then(setTax).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [shippingAddress.state, shippingAddress.city, shippingAddress.country_code, shippingAddress.country, delivery]);

  // Shipping by destination country and parcel weight — the same quote the server charges
  const shipCountry = normalizeAddress(shippingAddress).country_code;
  const cartKey = cartItems.map(i => `${i.product_id}x${i.quantity}`).join(',');
  const [shipQuote, setShipQuote] = useState(null);
  useEffect(() => {
    if (!cartItems.length) return;
    let cancelled = false;
    setShipQuote(q => (q && q.country === shipCountry ? q : null));
    shipping.quote({ address: { country_code: shipCountry }, items: cartItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })), subtotal })
      .then(q => { if (!cancelled) setShipQuote(q); })
      .catch(() => { if (!cancelled) setShipQuote({ country: shipCountry, failed: true }); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipCountry, cartKey, subtotal]);

  const totals = calculateTotals(subtotal, storeSettings, discountInfo ? discountInfo.discount_percent : 0, tax.rate);
  const discountAmount = totals.discount;
  // Local pickup in Sacramento is free (only for Kamistor's own items — sellers ship theirs)
  const pickupAllowed = cartItems.length > 0 && cartItems.every(item => !products.find(p => p.id === item.product_id)?.vendor_id);
  const isPickupNow = delivery === 'pickup' && pickupAllowed;
  const quoteReady = isPickupNow || Boolean(shipQuote && shipQuote.available && !shipQuote.failed);
  const shippingCost = isPickupNow ? 0 : (quoteReady ? shipQuote.cost : 0);
  const shipDays = shipQuote?.available && shipQuote.max_days ? `${shipQuote.min_days}–${shipQuote.max_days} business days` : '';
  const taxAmount = totals.tax;
  const totalAmount = Math.round((totals.total - totals.shipping + shippingCost) * 100) / 100;

  const handleApplyReferralCode = async () => {
    setReferralError('');
    if (!referralCodeInput.trim()) {
      setReferralError("Please enter a referral code.");
      return;
    }

    try {
      const referralCodes = await ReferralCode.filter({ code: referralCodeInput.trim() });
      
      if (referralCodes.length === 0) {
        setReferralError("Invalid referral code.");
        toast.error("Invalid referral code.");
        return;
      }
      
      const refCode = referralCodes[0];

      const buyerEmail = (customerInfo.email || user?.email || '').trim().toLowerCase();
      if (buyerEmail && refCode.user_email?.toLowerCase() === buyerEmail) {
        setReferralError("You can't use your own referral code.");
        return;
      }

      setDiscountInfo({
        code: refCode.code,
        discount_percent: REFERRAL_DISCOUNT_PERCENT,
        referrer_name: refCode.user_full_name,
      });
      toast.success(`${REFERRAL_DISCOUNT_PERCENT}% discount applied from ${refCode.user_full_name}!`);

    } catch (e) {
      // The validate endpoint answers 400 for unknown codes
      if (e.response?.status === 400) {
        setReferralError("Invalid referral code.");
        return;
      }
      console.error("Referral validation error:", e);
      setReferralError("Error validating referral code.");
      toast.error("Error validating referral code.");
    }
  };

  const handlePlaceOrder = async () => {
    setLoading(true);
    setError('');

    // Validation
    if (!customerInfo.name.trim() || !customerInfo.email.trim()) {
      setError("Please fill in your name and email.");
      setLoading(false);
      return;
    }

    const isPickup = delivery === 'pickup' && pickupAllowed;
    const addr = normalizeAddress(shippingAddress);
    const usAddress = addr.country_code === 'US';
    if (!isPickup && !addressComplete(addr)) {
      setError(usAddress ? 'Please fill in your street, city, state and ZIP code.' : 'Please fill in your street, city and postal code.');
      setLoading(false);
      return;
    }

    try {
      // Generate order number
      const orderNumber = `KAM-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      
      // Prepare order items
      const orderItems = cartItems.map(item => {
        const product = products.find(p => p.id === item.product_id);
        return {
          product_id: item.product_id,
          product_name: product?.name || 'Unknown Product',
          quantity: item.quantity,
          price: product?.price || 0,
          size: item.size || '',
          color: item.color || ''
        };
      });

      // Create order
      const orderData = {
        order_number: orderNumber,
        customer_name: customerInfo.name,
        customer_email: customerInfo.email,
        customer_phone: customerInfo.phone,
        shipping_address: shippingAddress,
        delivery_method: isPickup ? 'pickup' : 'ship',
        billing_address: billingSameAsShipping ? shippingAddress : billingAddress,
        total_amount: totalAmount,
        subtotal: subtotal,
        shipping_cost: shippingCost,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        referral_code_used: discountInfo?.code || null,
        status: 'pending',
        payment_method: paymentsEnabled ? 'stripe' : 'pay_later',
        items: orderItems
      };

      const newOrder = await Order.create(orderData);

      // Handle referral credit if applicable
      if (discountInfo) {
        try {
          const referralCodes = await ReferralCode.filter({ code: discountInfo.code });
          if (referralCodes.length > 0) {
            const refCode = referralCodes[0];
            // Add referral record and update referrer's store credit
            // This would normally be handled by the payment function
            console.log("Referral code applied:", discountInfo.code);
          }
        } catch (refError) {
          console.error("Error processing referral:", refError);
        }
      }

      // Create account if requested by guest
      if (isGuest && createAccount && accountPassword.trim()) {
        try {
          await auth.register({
            email: customerInfo.email.trim(),
            password: accountPassword,
            full_name: customerInfo.name.trim()
          });
          toast.success("Your account has been created.");
        } catch (accountError) {
          // Don't fail the order if account creation fails (e.g. the email already has an account)
          console.error("Error creating account:", accountError);
          toast.error(accountError.response?.data?.error || "We couldn't create your account, but your order was placed.");
        }
      }

      // Online payment: go to Stripe. The cart is kept until payment succeeds (cleared on the confirmation page).
      if (paymentsEnabled) {
        const { url } = await payments.checkout(newOrder.id);
        window.location.href = url;
        return;
      }

      // Clear cart
      if (user) {
        // Clear database cart
        const userCartItems = await CartItem.filter({ user_email: user.email });
        await Promise.all(userCartItems.map(item => CartItem.delete(item.id)));
      } else {
        // Clear localStorage cart
        localStorage.removeItem('guestCart');
      }

      toast.success("Order placed successfully!");
      // **IMPROVED:** Pass order data via state to avoid race conditions on confirmation page
      navigate(createPageUrl(`OrderConfirmation?orderId=${newOrder.id}`), { state: { order: newOrder } });
      // Backup to session storage in case of refresh
      sessionStorage.setItem('lastPlacedOrder', JSON.stringify(newOrder));

    } catch (err) {
      console.error("Order creation error:", err);
      setError(err.response?.data?.error || "Failed to place order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Show loading if we're still determining user status
  if (initialLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-2 mb-8">
          <button onClick={() => navigate(createPageUrl("Cart"))} className="flex items-center text-gray-600 hover:text-pink-600">
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Cart
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Customer Information & Shipping */}
          <div className="lg:col-span-2 space-y-8">
            {/* Customer Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserIcon className="w-5 h-5" />
                  {isGuest ? 'Your Information' : 'Customer Information'}
                </CardTitle>
                {isGuest && (
                  <p className="text-sm text-gray-600">
                    Checking out as guest. 
                    <button 
                      onClick={() => navigate(createPageUrl("Home"))} 
                      className="text-pink-600 hover:underline ml-1"
                    >
                      Already have an account? Sign in
                    </button>
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name *</Label>
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      value={customerInfo.name}
                      onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                      placeholder="John Doe"
                      disabled={!isGuest && user} // Disable if logged in user
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address *</Label>
                    <Input
                      id="email"
                      name="email"
                      autoComplete="email"
                      type="email"
                      value={customerInfo.email}
                      onChange={(e) => setCustomerInfo({...customerInfo, email: e.target.value})}
                      placeholder="john@example.com"
                      disabled={!isGuest && user} // Disable if logged in user
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    value={customerInfo.phone}
                    onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                {/* Guest Account Creation Option */}
                {isGuest && (
                  <div className="border-t pt-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="create-account" 
                        checked={createAccount}
                        onCheckedChange={setCreateAccount}
                      />
                      <Label htmlFor="create-account" className="text-sm">
                        Create an account to track your order and earn referral credits
                      </Label>
                    </div>
                    {createAccount && (
                      <div className="mt-3 space-y-2">
                        <Label htmlFor="password">Choose a Password</Label>
                        <Input
                          id="password"
                          type="password"
                          value={accountPassword}
                          onChange={(e) => setAccountPassword(e.target.value)}
                          placeholder="Enter password for your new account"
                        />
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Delivery or free local pickup */}
            {pickupAllowed && (
              <Card>
                <CardHeader>
                  <CardTitle>Delivery</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Delivery method">
                  {[
                    ['ship', 'Ship to me', shipQuote?.available ? `${shipQuote.cost === 0 ? 'Free shipping' : `$${shipQuote.cost.toFixed(2)}`} to ${countryName(shipCountry)}${shipDays ? ` · ${shipDays}` : ''}` : 'Shipping worked out from your country'],
                    ['pickup', 'Pick up in Sacramento', "Free. We'll message you when it's ready, with the pickup place and time."]
                  ].map(([key, label, hint]) => (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={delivery === key}
                      onClick={() => setDelivery(key)}
                      className={`rounded-lg border-2 p-4 text-left transition-colors ${delivery === key ? 'border-pink-600 bg-pink-50' : 'border-gray-200 hover:border-pink-300'}`}
                    >
                      <span className="block font-semibold text-gray-900">{label}</span>
                      <span className="mt-1 block text-sm text-gray-600">{hint}</span>
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Shipping Address */}
            {!(delivery === 'pickup' && pickupAllowed) && (
            <Card>
              <CardHeader>
                <CardTitle>Shipping Address</CardTitle>
              </CardHeader>
              <CardContent>
                <AddressFields value={shippingAddress} onChange={setShippingAddress} idPrefix="ship" />
              </CardContent>
            </Card>
            )}

            {/* Payment */}
            <PaymentNotice enabled={paymentsEnabled} />
          </div>

          {/* Right Column - Order Summary */}
          <div className="space-y-6">
            {/* Order Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5" />
                  Order Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cartItems.map(item => {
                  const product = products.find(p => p.id === item.product_id);
                  return (
                    <div key={`${item.product_id}-${item.size}-${item.color}`} className="flex justify-between">
                      <div>
                        <p className="font-medium">{product?.name || 'Loading...'}</p>
                        <p className="text-sm text-gray-500">
                          Qty: {item.quantity}
                          {item.size && ` • Size: ${item.size}`}
                          {item.color && ` • Color: ${item.color}`}
                        </p>
                      </div>
                      <p className="font-medium">${((product?.price || 0) * item.quantity).toFixed(2)}</p>
                    </div>
                  );
                })}
                
                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  {discountInfo && (
                    <div className="flex justify-between text-green-600">
                      <span>Discount ({discountInfo.discount_percent}%):</span>
                      <span>-${discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>
                      Shipping:
                      {!isPickupNow && (
                        <span className="block text-xs text-gray-500">
                          {shipQuote?.available
                            ? `To ${countryName(shipCountry)}${shipDays ? ` · ${shipDays}` : ''}${shipQuote.cost > 0 && shipQuote.free_over ? ` · free over $${Number(shipQuote.free_over).toFixed(0)}` : ''}`
                            : shipQuote?.failed ? "Couldn't work out shipping — try again" : shipQuote ? `We don't ship to ${countryName(shipCountry)} yet` : 'Working it out…'}
                        </span>
                      )}
                    </span>
                    <span>{isPickupNow ? 'Free' : !quoteReady ? '—' : shippingCost === 0 ? 'Free' : `$${shippingCost.toFixed(2)}`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      Tax:
                      <span className="block text-xs text-gray-500">{tax.label || (shipCountry !== 'US' ? 'No US sales tax' : 'Enter your state to calculate')}</span>
                    </span>
                    <span>${taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg border-t pt-2">
                    <span>Total:</span>
                    <span>${totalAmount.toFixed(2)}</span>
                  </div>
                  {!isPickupNow && shipQuote?.available && (
                    <p className="text-xs text-gray-500">
                      Ships from our workshop in India. Import duties or taxes charged by your country, if any, are paid to the courier on delivery.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Referral Code */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Tag className="w-5 h-5" />
                  Referral Code
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {discountInfo ? (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-green-800 font-medium">✅ Code Applied: {discountInfo.code}</p>
                    <p className="text-green-600 text-sm">10% discount from {discountInfo.referrer_name}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Input
                      value={referralCodeInput}
                      onChange={(e) => setReferralCodeInput(e.target.value)}
                      placeholder="Enter referral code"
                    />
                    <Button onClick={handleApplyReferralCode} variant="outline" className="w-full">
                      Apply Code
                    </Button>
                    {referralError && (
                      <p className="text-sm text-red-600">{referralError}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Place Order Button */}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button 
              onClick={handlePlaceOrder} 
              disabled={loading || !quoteReady} 
              className="w-full bg-pink-600 hover:bg-pink-700 h-12 text-lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 mr-2" />
                  {paymentsEnabled ? 'Continue to secure payment' : 'Place order — pay later'} · ${totalAmount.toFixed(2)}
                </>
              )}
            </Button>

            <p className="text-xs text-gray-500 text-center">
              By placing your order, you agree to our Terms of Service and Privacy Policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PaymentNotice({ enabled }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          Payment
        </CardTitle>
      </CardHeader>
      <CardContent>
        {enabled ? (
          <div className="flex gap-3 text-sm text-gray-700">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-hidden="true" />
            <p>
              You'll pay on Stripe's secure checkout page — card, Apple Pay or Google Pay.
              Your card details go straight to Stripe and are never stored by Kamistor.
            </p>
          </div>
        ) : (
          <p className="text-sm text-gray-700">
            Online payment isn't switched on yet. Place your order and we'll email you to arrange payment
            before anything ships. Your items are reserved for you.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
