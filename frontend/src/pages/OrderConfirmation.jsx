
import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Order, CartItem } from "@/api/entities";
import { SITE } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"; // Added CardHeader and CardTitle
import { CheckCircle, Package, Download, Eye, Calendar } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

export default function OrderConfirmationPage() {
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOrderFromDb = useCallback(async (id) => {
    try {
      const fetchedOrder = await Order.get(id);
      setOrder(fetchedOrder);
      setError(null); // Clear any previous errors if successful
    } catch (dbError) {
      console.error("DB fallback error:", dbError);
      setError("Could not retrieve order details. Please refresh the page or check your email for the confirmation.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Back from Stripe: empty the bag, and wait briefly for Stripe's webhook to mark the order paid
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("paid") !== "1") return;
    localStorage.removeItem('guestCart');
    if (localStorage.getItem('token')) {
      CartItem.filter({}).then(items => Promise.all(items.map(i => CartItem.delete(i.id)))).catch(() => {});
    }
    window.dispatchEvent(new Event('cart-updated'));
    const orderId = params.get("orderId");
    let tries = 0;
    const timer = setInterval(async () => {
      tries++;
      try {
        const fresh = await Order.get(orderId);
        setOrder(fresh);
        if (fresh.payment_status === 'paid' || tries >= 10) clearInterval(timer);
      } catch (e) {
        if (tries >= 10) clearInterval(timer);
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [location.search]);

  useEffect(() => {
    // **FIX: Multi-layered data fetching strategy for reliability**

    // 1. Primary Method: Check for state passed via React Router's navigate function
    if (location.state && location.state.order) {
        console.log("Method 1: Loaded order from location.state");
        setOrder(location.state.order);
        setLoading(false);
        // Clear session storage backup if it exists, as it's not needed
        sessionStorage.removeItem('lastPlacedOrder');
        return;
    }

    // 2. Secondary Method: Check session storage (backup for direct navigation)
    const storedOrderData = sessionStorage.getItem('lastPlacedOrder');
    if (storedOrderData) {
        try {
            console.log("Method 2: Loaded order from sessionStorage");
            const storedOrder = JSON.parse(storedOrderData);
            setOrder(storedOrder);
            setLoading(false);
            sessionStorage.removeItem('lastPlacedOrder');
            return;
        } catch (e) {
            console.error("Failed to parse order from sessionStorage", e);
            // If parsing fails, fall through to DB fetch
        }
    }

    // 3. Tertiary Method: Fallback to fetching from DB using URL param (for refresh, direct link)
    console.log("Method 3: Falling back to DB fetch via URL parameter");
    const params = new URLSearchParams(location.search);
    const orderId = params.get("orderId");
    
    if (orderId) {
      loadOrderFromDb(orderId);
    } else {
      setError("No order details found. Unable to display confirmation.");
      setLoading(false);
    }
  }, [location, loadOrderFromDb]);

  const printReceipt = () => {
    window.print();
  };

  const downloadReceipt = () => {
    if (!order) return; // Prevent printing if order data is not available
    
    const printWindow = window.open('', '_blank');
    const receiptContent = document.getElementById('receipt-content').innerHTML;
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Order Receipt - ${order?.order_number || order?.id.slice(-8)}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.4; }
            .receipt-container { max-width: 800px; margin: 0 auto; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
            th { background-color: #f8f9fa; font-weight: bold; }
            .header { margin-bottom: 30px; }
            .logo { height: 60px; margin-bottom: 20px; }
            .total-section { margin-top: 20px; text-align: right; font-weight: bold; }
            .status-badge { padding: 6px 12px; border-radius: 6px; font-size: 14px; font-weight: bold; }
            .bg-blue { background-color: #e3f2fd; color: #1565c0; }
            .bg-green { background-color: #e8f5e8; color: #2e7d32; }
            .bg-yellow { background-color: #fff3e0; color: #ef6c00; }
            .company-info { font-size: 14px; color: #666; }
            .invoice-details { text-align: right; }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="receipt-container">
            ${receiptContent}
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "confirmed":
        return "bg-blue-100 text-blue-800";
      case "processing":
        return "bg-yellow-100 text-yellow-800";
      case "shipped":
        return "bg-purple-100 text-purple-800";
      case "delivered":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-600 mx-auto mb-4"></div>
          <p className="text-gray-600 mb-4">Loading your order confirmation...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-4">
            Order Confirmation Issue
          </h2>
          <div className="text-left bg-gray-100 p-4 rounded-lg mb-6 text-sm">
            <p><strong>Error:</strong> {error || "Order not found"}</p>
            <p><strong>Current URL:</strong> {window.location.href}</p>
          </div>
          <div className="space-x-4">
            <Link to={createPageUrl("Home")}>
              <Button className="bg-pink-600 hover:bg-pink-700">
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Print Styles */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          body { background: white !important; }
          .bg-gray-50 { background: white !important; }
        }
        .print-only { display: none; }
      `}</style>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Success Message Card - No Print */}
        <Card className="mb-8 no-print">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-6 h-6 text-green-600" />
              Order Confirmed!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600">
              Thank you for your order! A confirmation email has been sent to {order.customer_email}.
            </p>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="font-semibold text-green-800 mb-2">What happens next?</h3>
              <ul className="text-sm text-green-700 space-y-1">
                <li>• You'll receive an email confirmation shortly</li>
                <li>• We'll process your order within 1-2 business days</li>
                <li>• You'll get tracking information once your order ships</li>
                <li>• Estimated delivery: 10-20 business days</li>
              </ul>
            </div>

            <div className="flex gap-4 pt-4">
              <Link to={createPageUrl(`TrackOrder?tracking=${order.tracking_number || `KAM${order.id.slice(-6).toUpperCase()}`}`)} className="flex-1">
                <Button className="w-full bg-pink-600 hover:bg-pink-700">
                  <Package className="w-4 h-4 mr-2" />
                  Track This Order
                </Button>
              </Link>
              <Link to={createPageUrl("Shop")} className="flex-1">
                <Button variant="outline" className="w-full">
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Receipt/Invoice */}
        <Card className="shadow-xl">
          <CardContent className="p-8" id="receipt-content">
            {/* Header with Logo */}
            <div className="header flex justify-between items-start mb-8">
              <div>
                <img 
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/user_68752bac58cd3e1bc71d25af/c0bdb6256_EleganceinPink_KAMISTORLogo.png"
                  alt="Kamistor"
                  className="logo h-16 w-auto mb-4"
                />
                <div className="company-info text-sm text-gray-600">
                  <p className="font-semibold text-gray-900">{SITE.name}</p>
                  <p>{SITE.address.locality}, California</p>
                  <p>{SITE.email}</p>
                  {SITE.phone && <p>{SITE.phone}</p>}
                </div>
              </div>
              <div className="invoice-details text-right">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">INVOICE</h2>
                <div className="text-sm space-y-1">
                  <p><span className="font-semibold">Order #:</span> {order.order_number || order.id.slice(-8)}</p>
                  <p><span className="font-semibold">Date:</span> {new Date(order.created_date).toLocaleDateString()}</p>
                  <p><span className="font-semibold">Tracking #:</span> {order.tracking_number || `KAM${order.id.slice(-6).toUpperCase()}`}</p>
                </div>
              </div>
            </div>

            {/* Customer & Shipping Info */}
            <div className="grid md:grid-cols-2 gap-8 mb-8">
              <div>
                <h3 className="font-bold text-gray-900 mb-3">Bill To:</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <p className="font-semibold">{order.customer_name}</p>
                  <p>{order.customer_email}</p>
                  {order.customer_phone && <p>{order.customer_phone}</p>}
                </div>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-3">Ship To:</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <p className="font-semibold">{order.customer_name}</p>
                  <p>{order.shipping_address?.street}</p>
                  {order.shipping_address?.apartment && <p>{order.shipping_address.apartment}</p>}
                  <p>{order.shipping_address?.city}, {order.shipping_address?.state} {order.shipping_address?.zip}</p>
                  <p>{order.shipping_address?.country}</p>
                </div>
              </div>
            </div>

            {/* Order Status */}
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Package className="w-5 h-5 text-pink-600" />
                  <span className="font-semibold">Order Status:</span>
                  <Badge className={getStatusColor(order.status)}>
                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                  </Badge>
                </div>
                {order.estimated_delivery && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="w-4 h-4" />
                    <span>Est. Delivery: {new Date(order.estimated_delivery).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Order Items */}
            <div className="mb-8">
              <h3 className="font-bold text-gray-900 mb-4">Order Items:</h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Item</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-900">Qty</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-900">Price</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-900">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {order.items?.map((item, index) => (
                      <tr key={index}>
                        <td className="px-4 py-4">
                          <div>
                            <p className="font-medium text-gray-900">{item.product_name}</p>
                            <p className="text-sm text-gray-500">Size: {item.size} | Color: {item.color}</p>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">{item.quantity}</td>
                        <td className="px-4 py-4 text-right">${item.price?.toFixed(2)}</td>
                        <td className="px-4 py-4 text-right font-semibold">${(item.price * item.quantity).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Order Total */}
            <div className="flex justify-end">
              <div className="w-full max-w-xs space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Subtotal:</span>
                  <span>${order.subtotal?.toFixed(2) || (order.total_amount - (order.shipping_cost || 0) - (order.tax_amount || 0)).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Shipping:</span>
                  <span>${order.shipping_cost?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Tax:</span>
                  <span>${order.tax_amount?.toFixed(2) || '0.00'}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-lg font-bold">
                  <span>Total:</span>
                  <span>${order.total_amount?.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Payment Info */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="flex justify-between text-sm">
                <span>Payment Method:</span>
                <span className="font-semibold">
                  {order.payment_method === 'stripe' ? 'Card (Stripe)' : order.payment_method === 'pay_later' ? 'Pay later' : order.payment_method}
                </span>
              </div>
              <div className="flex justify-between text-sm mt-1">
                <span>Payment Status:</span>
                <Badge className={order.payment_status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                  {order.payment_status === 'paid' ? 'Paid' : order.payment_method === 'stripe' ? 'Confirming payment…' : 'Awaiting payment'}
                </Badge>
              </div>
              {order.payment_status !== 'paid' && order.payment_method === 'pay_later' && (
                <p className="mt-3 rounded-md bg-pink-50 p-3 text-sm text-gray-700">
                  We'll email you at <strong>{order.customer_email}</strong> to arrange payment. Your items are reserved and won't ship until payment is complete.
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="mt-8 pt-6 border-t border-gray-200 text-center text-sm text-gray-600">
              <p className="mb-2">Thank you for shopping with Kamistor!</p>
              <p>For questions about your order, contact us at {SITE.email}{SITE.phone ? ` or ${SITE.phone}` : ''}</p>
              <p className="mt-2">Track your order online at www.kamistor.com/track</p>
            </div>
          </CardContent>
        </Card>

        {/* Additional Action Buttons - No Print */}
        <div className="flex gap-4 justify-center mt-8 no-print">
          <Button onClick={printReceipt} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Print Receipt
          </Button>
          <Button onClick={downloadReceipt} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Save as PDF
          </Button>
        </div>
      </div>
    </div>
  );
}
