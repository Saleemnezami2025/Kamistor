import React, { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Order, CustomOrder } from "@/api/entities";
import Seo from "../components/Seo";
import { STAGES, stageIndex, stageOf, humanize } from "@/lib/atelier";

// Customer view of a made-to-measure order: every stage, with dates once reached
function CustomOrderProgress({ order }) {
  const current = stageIndex(order.status);
  const reachedAt = {};
  (order.history || []).forEach(h => { reachedAt[h.status] = h.at; });
  // Stages a customer cares about (assigned/confirmed are folded into neighbours)
  const visible = STAGES.filter(s => s.key !== 'confirmed');

  return (
    <section className="mt-8 border border-ink/15 bg-white p-6 md:p-8" aria-labelledby="mtm-progress">
      <p className="text-xs tabular-nums text-ink-muted">{order.order_number}</p>
      <h2 id="mtm-progress" className="mt-1 font-display text-4xl">{order.garment_name}</h2>
      <p className="mt-1 text-ink-soft capitalize">{humanize(order.fabric_type)} · {order.color}</p>

      {order.status === 'cancelled' ? (
        <p className="mt-6 text-rose-600">This order was cancelled. Contact us if you have questions.</p>
      ) : (
        <ol className="mt-8 space-y-0">
          {visible.map((s) => {
            const i = stageIndex(s.key);
            const done = i <= current;
            const isCurrent = s.key === order.status || (order.status === 'confirmed' && s.key === 'pending');
            return (
              <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                <span className={`relative z-10 mt-1 h-3 w-3 shrink-0 rounded-full ${done ? 'bg-ink' : 'border border-ink/30 bg-white'}`} aria-hidden="true" />
                <span className="absolute left-[5px] top-4 h-full w-px bg-ink/15 last:hidden" aria-hidden="true" />
                <div>
                  <p className={`${isCurrent ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-ink-muted'}`}>
                    {s.customer}{isCurrent && <span className="sr-only"> (current stage)</span>}
                  </p>
                  {reachedAt[s.key] && <p className="text-xs text-ink-muted">{new Date(reachedAt[s.key]).toLocaleDateString()}</p>}
                  {s.key === 'shipped' && order.tracking_number && (
                    <p className="text-sm text-ink-soft">{order.carrier} · {order.tracking_number}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {order.due_date && !['shipped', 'delivered', 'cancelled'].includes(order.status) && (
        <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-ink-soft">
          Expected to be ready around {new Date(order.due_date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.
          Current stage: <strong className="text-ink">{stageOf(order.status).customer}</strong>.
        </p>
      )}
    </section>
  );
}
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Package, Truck, CheckCircle, MapPin, Calendar, Clock } from "lucide-react";

export default function TrackOrderPage() {
  const location = useLocation();
  const [trackingNumber, setTrackingNumber] = useState("");
  const [order, setOrder] = useState(null);
  const [customOrder, setCustomOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const trackOrder = useCallback(async (tracking) => {
    setLoading(true);
    setError("");
    setOrder(null);
    setCustomOrder(null);

    // Made-to-measure orders have their own numbers and production stages
    if (/^MTM-/i.test(tracking.trim())) {
      try {
        setCustomOrder(await CustomOrder.track(tracking.trim()));
      } catch (error) {
        setError(error.response?.status === 404
          ? "We couldn't find that made-to-measure order. Check the number in your confirmation (it starts with MTM-)."
          : "Unable to track order. Please try again later.");
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      // Server-side lookup by tracking number or order number; returns no customer contact details
      const foundOrder = await Order.track(tracking.trim());
      setOrder(foundOrder);
    } catch (error) {
      if (error.response?.status === 404) {
        setError("Order not found. Please check your tracking number (it starts with TRK) or order number (KAM-…) and try again.");
      } else {
        console.error("Error tracking order:", error);
        setError("Unable to track order. Please try again later.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tracking = params.get("tracking");
    if (tracking) {
      setTrackingNumber(tracking);
      trackOrder(tracking);
    }
  }, [location.search, trackOrder]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!trackingNumber.trim()) {
      setError("Please enter a tracking number.");
      return;
    }
    trackOrder(trackingNumber);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "confirmed":
        return <CheckCircle className="w-5 h-5 text-blue-500" />;
      case "processing":
        return <Package className="w-5 h-5 text-yellow-500" />;
      case "shipped":
        return <Truck className="w-5 h-5 text-purple-500" />;
      case "out_for_delivery":
        return <MapPin className="w-5 h-5 text-orange-500" />;
      case "delivered":
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "confirmed":
        return "bg-blue-100 text-blue-800";
      case "processing":
        return "bg-yellow-100 text-yellow-800";
      case "shipped":
        return "bg-purple-100 text-purple-800";
      case "out_for_delivery":
        return "bg-orange-100 text-orange-800";
      case "delivered":
        return "bg-green-100 text-green-800";
      case "cancelled":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const orderStatuses = [
    { key: "pending", label: "Order Received", description: "We've received your order" },
    { key: "confirmed", label: "Order Confirmed", description: "Order confirmed and being prepared" },
    { key: "processing", label: "Processing", description: "Your order is being processed" },
    { key: "shipped", label: "Shipped", description: "Your order has been shipped" },
    { key: "out_for_delivery", label: "Out for Delivery", description: "Your order is out for delivery" },
    { key: "delivered", label: "Delivered", description: "Your order has been delivered" }
  ];

  const getCurrentStatusIndex = () => {
    return orderStatuses.findIndex(status => status.key === order?.status);
  };

  return (
    <div className="min-h-screen bg-cream">
      <Seo title="Track Your Order | Kamistor" description="Track a Kamistor order or a made-to-measure garment through every stage." path="/TrackOrder" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Track Your Order</h1>
          <p className="text-gray-600">Enter your tracking number to see your order status</p>
        </div>

        {/* Tracking Form */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="flex gap-4">
              <div className="flex-1">
                <Input
                  type="text"
                  placeholder="TRK…, KAM-… or MTM-…"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="h-12 text-lg"
                />
              </div>
              <Button type="submit" disabled={loading} className="h-12 px-8 bg-pink-600 hover:bg-pink-700">
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                ) : (
                  <>
                    <Search className="w-5 h-5 mr-2" />
                    Track
                  </>
                )}
              </Button>
            </form>
            {error && (
              <div className="text-red-600 mt-3 text-center text-sm whitespace-pre-line">{error}</div>
            )}
          </CardContent>
        </Card>

        {/* Order Details */}
        {customOrder && <CustomOrderProgress order={customOrder} />}

        {order && (
          <div className="space-y-6">
            {/* Order Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Order Details</span>
                  <Badge className={getStatusColor(order.status)}>
                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Order Information</h4>
                    <p className="text-sm text-gray-600">Order #: {order.order_number || String(order.id).slice(-8)}</p>
                    <p className="text-sm text-gray-600">Date: {new Date(order.created_date).toLocaleDateString()}</p>
                    <p className="text-sm text-gray-600">Total: ${order.total_amount?.toFixed(2)}</p>
                    <p className="text-sm text-gray-600">Tracking: {order.tracking_number || `KAM${String(order.id).slice(-6).toUpperCase()}`}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Shipping To</h4>
                    <div className="text-sm text-gray-600">
                      <p>{[order.shipping_address?.city, order.shipping_address?.state, order.shipping_address?.country].filter(Boolean).join(', ')}</p>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Delivery Information</h4>
                    {order.estimated_delivery && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                        <Calendar className="w-4 h-4" />
                        <span>Est. Delivery: {new Date(order.estimated_delivery).toLocaleDateString()}</span>
                      </div>
                    )}
                    {order.shipped_date && (
                      <p className="text-sm text-gray-600">Shipped: {new Date(order.shipped_date).toLocaleDateString()}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Order Progress */}
            <Card>
              <CardHeader>
                <CardTitle>Order Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {orderStatuses.map((status, index) => {
                    const currentIndex = getCurrentStatusIndex();
                    const isCompleted = index <= currentIndex;
                    const isCurrent = index === currentIndex;
                    
                    return (
                      <div key={status.key} className={`flex items-center gap-4 p-4 rounded-lg ${
                        isCurrent ? 'bg-pink-50 border border-pink-200' : 
                        isCompleted ? 'bg-green-50 border border-green-200' : 
                        'bg-gray-50 border border-gray-200'
                      }`}>
                        <div className={`p-2 rounded-full ${
                          isCurrent ? 'bg-pink-500 text-white' :
                          isCompleted ? 'bg-green-500 text-white' :
                          'bg-gray-300 text-gray-600'
                        }`}>
                          {getStatusIcon(status.key)}
                        </div>
                        <div className="flex-1">
                          <h4 className={`font-semibold ${
                            isCurrent ? 'text-pink-900' :
                            isCompleted ? 'text-green-900' :
                            'text-gray-600'
                          }`}>{status.label}</h4>
                          <p className={`text-sm ${
                            isCurrent ? 'text-pink-700' :
                            isCompleted ? 'text-green-700' :
                            'text-gray-500'
                          }`}>{status.description}</p>
                        </div>
                        {isCurrent && (
                          <Badge className="bg-pink-500 text-white">Current</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {(order.carrier_tracking || order.pickup_details) && (
              <Card>
                <CardHeader>
                  <CardTitle>{order.pickup ? 'Pickup' : 'Shipping'}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-gray-700">
                  {order.pickup
                    ? <p className="whitespace-pre-line">{order.pickup_details}</p>
                    : <p>{order.carrier} · tracking number <span className="font-semibold">{order.carrier_tracking}</span></p>}
                </CardContent>
              </Card>
            )}

            {/* Items from marketplace sellers ship separately, each with its own tracking */}
            {order.shipments?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Shipments from sellers</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {order.shipments.map((s, i) => (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <span className="font-medium text-gray-900">{s.seller}</span>
                        <span className="text-sm text-gray-600">
                          {s.status === 'pending' ? 'Being prepared'
                            : s.status === 'cancelled' ? 'Cancelled'
                            : `${s.status === 'delivered' ? 'Delivered' : 'Shipped'} · ${s.carrier} ${s.tracking_number}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Order Items */}
            <Card>
              <CardHeader>
                <CardTitle>Order Items</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {order.items?.map((item, index) => (
                    <div key={index} className="flex items-center gap-4 p-4 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900">{item.product_name}</h4>
                        <p className="text-sm text-gray-600">Size: {item.size} | Color: {item.color}</p>
                        <p className="text-sm text-gray-600">Quantity: {item.quantity}</p>
                        {item.vendor_name && <p className="text-sm text-gray-500">Sold by {item.vendor_name}</p>}
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">${(item.price * item.quantity).toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}