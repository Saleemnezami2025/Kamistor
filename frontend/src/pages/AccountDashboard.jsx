
import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { User } from "@/api/entities";
import { Order } from "@/api/entities";
import { Referral } from "@/api/entities";
import { ReferralCode } from "@/api/entities";
import { Wishlist } from "@/api/entities";
import { CustomOrder } from "@/api/entities";
import { stageOf, stageIndex, STAGES } from "@/lib/atelier";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  User as UserIcon,
  Package,
  Heart,
  Gift,
  Copy,
  Check,
  ShoppingBag,
  DollarSign,
  Users,
  Mail,
  Calendar
} from "lucide-react";
import { toast } from "sonner";

export default function AccountDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [referralCode, setReferralCode] = useState("");
  const [referrals, setReferrals] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customOrders, setCustomOrders] = useState([]);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [emailPreferences, setEmailPreferences] = useState({
    abandoned_cart: true,
    post_purchase: true,
    birthday: true,
    new_arrivals: true,
    promotions: true
  });
  const [birthday, setBirthday] = useState("");

  const loadUserData = useCallback(async () => {
    setLoading(true);
    // Signed-out visitors get the page's own "please log in" screen, not an error
    if (!localStorage.getItem('token')) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const currentUser = await User.me();
      setUser(currentUser);

      // Load email preferences
      if (currentUser.email_preferences) {
        setEmailPreferences(currentUser.email_preferences);
      }

      // Load birthday
      if (currentUser.birthday) {
        setBirthday(currentUser.birthday.split('T')[0]); // Ensure YYYY-MM-DD format for input type="date"
      }

      // Referral code (created on first visit). A problem here shouldn't hide the rest of the account.
      try {
        const existingCodes = await ReferralCode.filter({ user_email: currentUser.email });
        if (existingCodes.length > 0) {
          setReferralCode(existingCodes[0].code);
        } else {
          // The server generates a unique code (and returns the existing one if there is one)
          const created = await ReferralCode.create({ user_full_name: currentUser.full_name });
          setReferralCode(created.code);
        }
        setReferrals(await Referral.filter({ referrer_email: currentUser.email }));
      } catch (referralError) {
        console.warn("Referral data unavailable:", referralError);
      }

      // Made-to-measure orders and their current stage
      setCustomOrders(await CustomOrder.myOrders().catch(() => []));

      // Load orders
      const userOrders = await Order.filter({ customer_email: currentUser.email }, '-created_date', 10);
      setOrders(userOrders);

      // Load wishlist count
      const wishlist = await Wishlist.filter({ user_email: currentUser.email });
      setWishlistCount(wishlist.length);

    } catch (error) {
      if (error.message === 'must be logged in' || error.response?.status === 401) {
        // Expired session: show the sign-in prompt
        localStorage.removeItem('token');
        setUser(null);
      } else {
        console.error("Error loading user data:", error);
        toast.error("Some account details couldn't be loaded. Please refresh.");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const handleCopyReferralCode = () => {
    if (referralCode) {
      navigator.clipboard.writeText(referralCode);
      setCopied(true);
      toast.success("Referral code copied to clipboard!");
      setTimeout(() => setCopied(false), 2000); // Reset copied state after 2 seconds
    } else {
      toast.error("Referral code not available.");
    }
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "confirmed":
        return "bg-blue-100 text-blue-800";
      case "shipped":
        return "bg-purple-100 text-purple-800";
      case "delivered":
        return "bg-green-100 text-green-800";
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "cancelled":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const handleEmailPreferenceChange = async (key, value) => {
    const newPreferences = { ...emailPreferences, [key]: value };
    setEmailPreferences(newPreferences);

    try {
      await User.updateMe({ email_preferences: newPreferences });
      toast.success("Email preferences updated");
    } catch (error) {
      console.error("Error updating preferences:", error);
      toast.error("Failed to update preferences");
    }
  };

  const handleBirthdayUpdate = async () => {
    if (!birthday) {
      toast.error("Please enter your birthday");
      return;
    }

    try {
      await User.updateMe({ birthday });
      toast.success("Birthday updated! You'll receive special offers on your birthday 🎉");
    } catch (error) {
      console.error("Error updating birthday:", error);
      toast.error("Failed to update birthday");
    }
  };

  // Calculate stats
  const totalOrders = orders.length;
  const totalSpent = orders.reduce((sum, order) => sum + (order.total_amount || 0), 0);
  const totalCreditsEarned = referrals.reduce((sum, ref) => sum + (ref.credits_earned || 0), 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-12 w-64 mb-8" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-[300px]" />
              <Skeleton className="h-[400px]" />
            </div>
            <div className="space-y-6">
              <Skeleton className="h-[300px]" />
              <Skeleton className="h-[250px]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md w-full">
          <CardContent className="text-center py-12">
            <UserIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Login Required</h2>
            <p className="text-gray-600 mb-6">Please log in to view your account dashboard</p>
            <Button onClick={() => navigate(createPageUrl("Home"))} className="bg-pink-600 hover:bg-pink-700">
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">My Account</h1>
          <p className="text-gray-600 mt-2">Welcome back, {user.full_name}!</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900">{totalOrders}</p>
                </div>
                <div className="w-12 h-12 bg-pink-100 rounded-full flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6 text-pink-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Spent</p>
                  <p className="text-2xl font-bold text-gray-900">${totalSpent.toFixed(2)}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Wishlist Items</p>
                  <p className="text-2xl font-bold text-gray-900">{wishlistCount}</p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <Heart className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Store Credit</p>
                  <p className="text-2xl font-bold text-gray-900">${totalCreditsEarned.toFixed(2)}</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                  <Gift className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Made-to-measure orders with their live stage */}
            {customOrders.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="w-5 h-5" />
                    Made-to-Measure Orders
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {customOrders.map(o => {
                    const current = stageIndex(o.status);
                    return (
                      <Link key={o.id} to={createPageUrl(`TrackOrder?tracking=${o.order_number}`)} className="block rounded-lg border border-pink-100 p-4 hover:border-pink-300">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-semibold text-gray-900">{o.garment_name}</p>
                          <span className="text-xs text-gray-500">{o.order_number}</span>
                        </div>
                        <p className="mt-1 text-sm text-pink-700">{stageOf(o.status).customer}</p>
                        {o.status !== 'cancelled' && (
                          <div className="mt-3 flex gap-1" aria-hidden="true">
                            {STAGES.filter(s => s.key !== 'confirmed').map(s => (
                              <span key={s.key} className={`h-1.5 flex-1 rounded-full ${stageIndex(s.key) <= current ? 'bg-pink-600' : 'bg-pink-100'}`} />
                            ))}
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Recent Orders */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Recent Orders
                </CardTitle>
              </CardHeader>
              <CardContent>
                {orders.length > 0 ? (
                  <div className="space-y-4">
                    {orders.slice(0, 5).map((order) => (
                      <div key={order.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">Order #{order.order_number || order.id.slice(-8)}</p>
                          <p className="text-sm text-gray-600">
                            {new Date(order.created_date).toLocaleDateString()} • {order.items?.length || 0} items
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">${order.total_amount?.toFixed(2)}</p>
                            <Badge className={`${getStatusBadgeColor(order.status)} mt-1`}>
                              {order.status}
                            </Badge>
                          </div>
                          <Link to={createPageUrl(`OrderConfirmation?orderId=${order.id}`)}>
                            <Button variant="outline" size="sm">View</Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600 text-center py-8">No orders yet</p>
                )}
              </CardContent>
            </Card>

            {/* Email Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5" />
                  Email Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="abandoned-cart">Abandoned Cart Reminders</Label>
                    <p className="text-sm text-gray-600">Get notified when you leave items in your cart</p>
                  </div>
                  <Switch
                    id="abandoned-cart"
                    checked={emailPreferences.abandoned_cart}
                    onCheckedChange={(checked) => handleEmailPreferenceChange('abandoned_cart', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="post-purchase">Post-Purchase Tips</Label>
                    <p className="text-sm text-gray-600">Styling tips and care instructions after purchase</p>
                  </div>
                  <Switch
                    id="post-purchase"
                    checked={emailPreferences.post_purchase}
                    onCheckedChange={(checked) => handleEmailPreferenceChange('post_purchase', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="birthday-switch">Birthday Offers</Label>
                    <p className="text-sm text-gray-600">Special discounts on your birthday</p>
                  </div>
                  <Switch
                    id="birthday-switch"
                    checked={emailPreferences.birthday}
                    onCheckedChange={(checked) => handleEmailPreferenceChange('birthday', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="new-arrivals">New Arrivals</Label>
                    <p className="text-sm text-gray-600">Personalized recommendations for new products</p>
                  </div>
                  <Switch
                    id="new-arrivals"
                    checked={emailPreferences.new_arrivals}
                    onCheckedChange={(checked) => handleEmailPreferenceChange('new_arrivals', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="promotions">Promotions & Sales</Label>
                    <p className="text-sm text-gray-600">Exclusive deals and promotions</p>
                  </div>
                  <Switch
                    id="promotions"
                    checked={emailPreferences.promotions}
                    onCheckedChange={(checked) => handleEmailPreferenceChange('promotions', checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Profile Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserIcon className="w-5 h-5" />
                  Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" value={user.full_name || ''} disabled className="bg-gray-50" />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" value={user.email || ''} disabled className="bg-gray-50" />
                </div>
                <div>
                  <Label htmlFor="birthday-input" className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Birthday (for special offers)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="birthday-input"
                      type="date"
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      placeholder="YYYY-MM-DD"
                    />
                    <Button onClick={handleBirthdayUpdate} size="sm">
                      Save
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Referral Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gift className="w-5 h-5" />
                  Referral Program
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600">
                  Share your code and earn $10 credit for each friend who makes a purchase!
                </p>
                
                <div className="bg-pink-50 border border-pink-200 rounded-lg p-4">
                  <p className="text-xs text-gray-600 mb-2">Your Referral Code</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-white px-3 py-2 rounded border border-pink-300 font-mono text-lg font-bold text-pink-600">
                      {referralCode || 'Generating...'}
                    </code>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={handleCopyReferralCode}
                      className="border-pink-300 hover:bg-pink-100"
                      disabled={!referralCode}
                    >
                      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-gray-900">{referrals.length}</p>
                    <p className="text-xs text-gray-600">Referrals</p>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-green-600">${totalCreditsEarned.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Earned</p>
                  </div>
                </div>

                {referrals.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-900">Recent Referrals</p>
                    {referrals.slice(0, 3).map((ref, idx) => (
                      <div key={idx} className="text-xs bg-gray-50 p-2 rounded">
                        <p className="font-medium">{ref.buyer_email}</p>
                        <p className="text-gray-600">Earned: ${ref.credits_earned?.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
