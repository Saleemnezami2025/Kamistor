import React, { useState, useEffect } from "react";
import { Order } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Search, 
  Eye, 
  Package, 
  Truck, 
  CheckCircle, 
  XCircle, 
  Clock,
  MapPin,
  User,
  Mail,
  Phone,
  Calendar,
  Filter
} from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    filterOrders();
  }, [searchTerm, statusFilter, dateFrom, dateTo, orders]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const allOrders = await Order.list("-created_date");
      setOrders(allOrders);
      setFilteredOrders(allOrders);
    } catch (error) {
      console.error("Error loading orders:", error);
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const filterOrders = () => {
    let filtered = [...orders];

    // Search filter
    if (searchTerm.trim()) {
      filtered = filtered.filter(order =>
        order.order_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.tracking_number?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    // Date range filter
    if (dateFrom) {
      filtered = filtered.filter(order => 
        new Date(order.created_date) >= new Date(dateFrom)
      );
    }
    if (dateTo) {
      filtered = filtered.filter(order => 
        new Date(order.created_date) <= new Date(dateTo + "T23:59:59")
      );
    }

    setFilteredOrders(filtered);
  };

  const handleViewDetails = (order) => {
    setSelectedOrder(order);
    setShowDetailsDialog(true);
  };

  const getStatusConfig = (status) => {
    const configs = {
      pending: { 
        color: "bg-yellow-100 text-yellow-800 border-yellow-200", 
        icon: Clock 
      },
      confirmed: { 
        color: "bg-blue-100 text-blue-800 border-blue-200", 
        icon: CheckCircle 
      },
      processing: { 
        color: "bg-purple-100 text-purple-800 border-purple-200", 
        icon: Package 
      },
      shipped: { 
        color: "bg-indigo-100 text-indigo-800 border-indigo-200", 
        icon: Truck 
      },
      out_for_delivery: { 
        color: "bg-cyan-100 text-cyan-800 border-cyan-200", 
        icon: Truck 
      },
      delivered: { 
        color: "bg-green-100 text-green-800 border-green-200", 
        icon: CheckCircle 
      },
      cancelled: { 
        color: "bg-red-100 text-red-800 border-red-200", 
        icon: XCircle 
      },
    };
    return configs[status] || configs.pending;
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const calculateOrderStats = () => {
    const stats = {
      total: orders.length,
      pending: orders.filter(o => o.status === "pending").length,
      processing: orders.filter(o => o.status === "processing").length,
      shipped: orders.filter(o => o.status === "shipped").length,
      delivered: orders.filter(o => o.status === "delivered").length,
      cancelled: orders.filter(o => o.status === "cancelled").length,
      // Money actually received: paid orders that weren't cancelled
      totalRevenue: orders.filter(o => o.payment_status === "paid" && o.status !== "cancelled").reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0),
      unpaid: orders.filter(o => o.payment_status !== "paid" && o.status !== "cancelled").length,
      toShip: orders.filter(o => o.payment_status === "paid" && ["pending", "confirmed", "processing"].includes(o.status)).length
    };
    return stats;
  };

  const stats = calculateOrderStats();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Orders</h1>
        <p className="text-gray-600 mt-1">Manage and track customer orders</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Orders</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <Package className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Waiting for payment</p>
                <p className="text-2xl font-bold">{stats.unpaid}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Paid — to send</p>
                <p className="text-2xl font-bold">{stats.toShip}</p>
              </div>
              <Truck className="w-8 h-8 text-indigo-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Revenue (paid)</p>
                <p className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filters
            </CardTitle>
            <Button variant="outline" size="sm" onClick={clearFilters}>
              Clear All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Order #, customer..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="shipped">Shipped</SelectItem>
                  <SelectItem value="out_for_delivery">Out for Delivery</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date From */}
            <div className="space-y-2">
              <Label>From Date</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>

            {/* Date To */}
            <div className="space-y-2">
              <Label>To Date</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="text-center py-12">
              <p className="text-gray-500">Loading orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No orders found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-semibold">Order #</th>
                    <th className="text-left p-3 font-semibold">Customer</th>
                    <th className="text-left p-3 font-semibold">Items</th>
                    <th className="text-left p-3 font-semibold">Date</th>
                    <th className="text-left p-3 font-semibold">Total</th>
                    <th className="text-left p-3 font-semibold">Status</th>
                    <th className="text-left p-3 font-semibold">Payment</th>
                    <th className="text-right p-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const statusConfig = getStatusConfig(order.status);
                    const StatusIcon = statusConfig.icon;
                    
                    return (
                      <tr key={order.id} className="border-b hover:bg-gray-50">
                        <td className="p-3">
                          <div>
                            <p className="font-medium text-gray-900">{order.order_number}</p>
                            {order.tracking_number && (
                              <p className="text-xs text-gray-500">Track: {order.tracking_number}</p>
                            )}
                            {order.shipping_address?.pickup && <Badge variant="outline" className="mt-1 text-xs">Pickup</Badge>}
                          </div>
                        </td>
                        <td className="p-3">
                          <div>
                            <p className="font-medium">{order.customer_name}</p>
                            <p className="text-sm text-gray-600">{order.customer_email}</p>
                          </div>
                        </td>
                        <td className="p-3">
                          <OrderItemThumbs items={order.items} />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Calendar className="w-4 h-4" />
                            {formatDate(order.created_date)}
                          </div>
                        </td>
                        <td className="p-3">
                          <p className="font-medium">${Number(order.total_amount || 0).toFixed(2)}</p>
                        </td>
                        <td className="p-3">
                          <Badge className={`${statusConfig.color} border flex items-center gap-1 w-fit`}>
                            <StatusIcon className="w-3 h-3" />
                            {order.status?.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <Badge 
                            variant={order.payment_status === "paid" ? "default" : "secondary"}
                            className={order.payment_status === "paid" ? "bg-green-600" : ""}
                          >
                            {order.payment_status || "pending"}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <div className="flex justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewDetails(order)}
                            >
                              <Eye className="w-4 h-4 mr-2" />
                              View
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Order Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Order Details</DialogTitle>
          </DialogHeader>
          
          {selectedOrder && (
            <div className="space-y-6">
              {/* Order Header */}
              <div className="flex items-center justify-between pb-4 border-b">
                <div>
                  <h3 className="text-xl font-bold">{selectedOrder.order_number}</h3>
                  <p className="text-sm text-gray-600">Placed on {formatDate(selectedOrder.created_date)}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-pink-600">
                    ${Number(selectedOrder.total_amount || 0).toFixed(2)}
                  </p>
                  <Badge className="mt-2">{selectedOrder.payment_status}</Badge>
                </div>
              </div>

              {/* Order Items: what to pack, first */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Package className="w-5 h-5" />
                    Order Items
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {selectedOrder.items && selectedOrder.items.length > 0 ? (
                      selectedOrder.items.map((item, index) => (
                        <div key={index} className="flex justify-between items-start gap-4 pb-4 border-b last:border-0">
                          <ItemPhoto item={item} />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">{item.product_name}</p>
                            {item.vendor_name && (
                              <p className="text-xs text-gray-500">Sold & shipped by {item.vendor_name} · {item.commission_rate}% commission</p>
                            )}
                            <div className="flex gap-4 text-sm text-gray-600 mt-1">
                              {item.size && <span>Size: {item.size}</span>}
                              {item.color && <span>Color: {item.color}</span>}
                              <span>Qty: {item.quantity}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">${(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}</p>
                            <p className="text-sm text-gray-600">${Number(item.price || 0).toFixed(2)} each</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500">No items in this order</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <OrderActions
                order={selectedOrder}
                onDone={async () => {
                  await loadOrders();
                  setSelectedOrder(await Order.get(selectedOrder.id));
                }}
              />

              {/* Customer Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="w-5 h-5" />
                    Customer Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="font-medium">{selectedOrder.customer_name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <span>{selectedOrder.customer_email}</span>
                  </div>
                  {selectedOrder.customer_phone && (
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <span>{selectedOrder.customer_phone}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Shipping Address */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    Shipping Address
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedOrder.shipping_address?.pickup ? (
                    <p className="text-gray-700">Customer picks it up in Sacramento.{selectedOrder.shipping_address.street ? ` Address on file: ${selectedOrder.shipping_address.street}` : ''}</p>
                  ) : selectedOrder.shipping_address ? (
                    <div className="text-gray-700">
                      <p>{selectedOrder.shipping_address.street}</p>
                      {(selectedOrder.shipping_address.apartment || selectedOrder.shipping_address.address2) && <p>{selectedOrder.shipping_address.apartment || selectedOrder.shipping_address.address2}</p>}
                      <p>
                        {selectedOrder.shipping_address.city}, {selectedOrder.shipping_address.state} {selectedOrder.shipping_address.zip}
                      </p>
                      <p>{selectedOrder.shipping_address.country || "USA"}</p>
                    </div>
                  ) : (
                    <p className="text-gray-500">No address provided</p>
                  )}
                </CardContent>
              </Card>

              {/* Order Summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Order Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>${Number(selectedOrder.subtotal || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Shipping:</span>
                      <span>${Number(selectedOrder.shipping_cost || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax:</span>
                      <span>${Number(selectedOrder.tax_amount || 0).toFixed(2)}</span>
                    </div>
                    {selectedOrder.discount_amount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Discount:</span>
                        <span>-${Number(selectedOrder.discount_amount).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-lg border-t pt-2 mt-2">
                      <span>Total:</span>
                      <span>${Number(selectedOrder.total_amount || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const PAYMENT_WAYS = ["Zelle", "Cash", "Card in store", "Bank transfer", "Venmo", "Other"];
const CARRIERS = ["USPS", "UPS", "FedEx", "DHL", "Other"];

// The next steps for one order, in the order the shop works: get paid -> prepare -> send (or hand over) -> delivered
function OrderActions({ order, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [payWay, setPayWay] = useState("Zelle");
  const [carrier, setCarrier] = useState("USPS");
  const [tracking, setTracking] = useState("");
  const [pickupDetails, setPickupDetails] = useState("");

  const paid = order.payment_status === "paid";
  const cancelled = order.status === "cancelled";
  const pickup = Boolean(order.shipping_address?.pickup);
  const readyForPickup = (order.tracking_updates || []).some(u => u.status === "ready_for_pickup");
  const done = order.status === "delivered";

  const run = async (data, message) => {
    setBusy(true);
    setError("");
    try {
      await Order.update(order.id, data);
      toast.success(message);
      setTracking("");
      await onDone();
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't update the order");
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    const reason = window.prompt("Cancel this order? Its items go back into stock. Reason (shown in the order history):", "");
    if (reason === null) return;
    run({ status: "cancelled", reason: reason || "Cancelled by Kamistor" }, "Order cancelled — items are back in stock");
  };

  const step = (n, label, state) => (
    <li className={`flex items-center gap-2 text-sm ${state === "done" ? "text-green-700" : state === "now" ? "font-semibold text-gray-900" : "text-gray-400"}`}>
      <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${state === "done" ? "bg-green-600 text-white" : state === "now" ? "bg-pink-600 text-white" : "bg-gray-200"}`}>{state === "done" ? "✓" : n}</span>
      {label}
    </li>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">What to do next</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {cancelled ? (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">This order was cancelled and its items went back into stock.</p>
        ) : (
          <ol className="grid gap-2 sm:grid-cols-4">
            {step(1, "Paid", paid ? "done" : "now")}
            {step(2, "Preparing", !paid ? "later" : ["processing", "shipped", "out_for_delivery", "delivered"].includes(order.status) || readyForPickup ? "done" : "now")}
            {step(3, pickup ? "Ready for pickup" : "Sent", !paid ? "later" : (pickup ? readyForPickup : ["shipped", "out_for_delivery", "delivered"].includes(order.status)) ? "done" : order.status === "processing" ? "now" : "later")}
            {step(4, pickup ? "Picked up" : "Delivered", done ? "done" : (pickup ? readyForPickup : order.status === "shipped" || order.status === "out_for_delivery") ? "now" : "later")}
          </ol>
        )}

        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        {!cancelled && !paid && (
          <div className="space-y-2 rounded-lg border p-4">
            <p className="font-medium">Payment received outside the website?</p>
            <p className="text-sm text-gray-600">Card payments through the checkout are marked paid automatically. Record it here if the customer paid another way.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={payWay} onValueChange={setPayWay}>
                <SelectTrigger className="w-48" aria-label="How they paid"><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_WAYS.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
              </Select>
              <Button disabled={busy} className="bg-green-600 hover:bg-green-700" onClick={() => run({ payment_status: "paid", payment_note: payWay }, "Marked as paid — the customer gets a confirmation email")}>
                <CheckCircle className="mr-2 h-4 w-4" />Mark as paid
              </Button>
            </div>
          </div>
        )}

        {!cancelled && paid && !done && (
          <div className="space-y-4 rounded-lg border p-4">
            {["pending", "confirmed"].includes(order.status) && !readyForPickup && (
              <Button variant="outline" disabled={busy} onClick={() => run({ status: "processing" }, "Marked as being prepared")}>
                <Package className="mr-2 h-4 w-4" />Start preparing
              </Button>
            )}

            {!pickup && !["shipped", "out_for_delivery"].includes(order.status) && (
              <div className="space-y-2">
                <p className="font-medium">Send it</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={carrier} onValueChange={setCarrier}>
                    <SelectTrigger className="w-32" aria-label="Carrier"><SelectValue /></SelectTrigger>
                    <SelectContent>{CARRIERS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Tracking number" className="w-64" aria-label="Tracking number" />
                  <Button disabled={busy || !tracking.trim()} onClick={() => run({ status: "shipped", carrier, carrier_tracking: tracking.trim() }, "Marked as shipped — the customer gets the tracking number by email")}>
                    <Truck className="mr-2 h-4 w-4" />Mark as shipped
                  </Button>
                </div>
              </div>
            )}

            {pickup && !readyForPickup && (
              <div className="space-y-2">
                <p className="font-medium">Ready for pickup</p>
                <Input value={pickupDetails} onChange={(e) => setPickupDetails(e.target.value)} placeholder="Where and when, e.g. Saturday 10am–2pm at our Sacramento shop" aria-label="Pickup details" />
                <Button disabled={busy || !pickupDetails.trim()} onClick={() => run({ ready_for_pickup: true, pickup_details: pickupDetails.trim() }, "The customer has been told it's ready")}>
                  <MapPin className="mr-2 h-4 w-4" />Tell the customer it's ready
                </Button>
              </div>
            )}

            {(order.status === "shipped" || order.status === "out_for_delivery" || (pickup && readyForPickup)) && (
              <Button disabled={busy} className="bg-green-600 hover:bg-green-700" onClick={() => run({ status: "delivered" }, pickup ? "Marked as picked up" : "Marked as delivered")}>
                <CheckCircle className="mr-2 h-4 w-4" />{pickup ? "Picked up" : "Delivered"}
              </Button>
            )}
          </div>
        )}

        {order.carrier && (
          <p className="text-sm text-gray-700"><Truck className="mr-1 inline h-4 w-4" />{order.carrier} · {order.carrier_tracking}</p>
        )}

        {!cancelled && !done && (
          <button type="button" disabled={busy} onClick={cancel} className="text-sm font-medium text-red-700 underline-offset-4 hover:underline disabled:opacity-50">
            Cancel this order
          </button>
        )}

        {(order.tracking_updates || []).length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium">History</p>
            <ol className="space-y-1.5 border-l-2 border-gray-200 pl-4 text-sm">
              {[...order.tracking_updates].reverse().map((u, i) => (
                <li key={i}>
                  <span className="font-medium capitalize">{String(u.status).replace(/_/g, " ")}</span>
                  {u.message && <span className="text-gray-600"> — {u.message}</span>}
                  <span className="block text-xs text-gray-500">{new Date(u.date).toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// The product's photo for an order line (saved with the order), opening the product page.
function ItemPhoto({ item, size = "h-24 w-20" }) {
  const src = item.product_image || null;
  const target = item.product_slug || item.product_id;
  const box = `${size} shrink-0 overflow-hidden rounded-md border bg-gray-100`;
  const img = src
    ? <img src={src} alt={item.product_name} className="h-full w-full object-cover" loading="lazy" />
    : <span className="grid h-full w-full place-items-center text-[10px] text-gray-400">No photo</span>;
  return target
    ? <a href={`/products/${target}`} target="_blank" rel="noreferrer" className={`${box} hover:ring-2 hover:ring-pink-500`} title="Open the product page">{img}</a>
    : <span className={box}>{img}</span>;
}

// Small photos of what was ordered, for the orders list
function OrderItemThumbs({ items }) {
  const list = Array.isArray(items) ? items : [];
  const count = list.reduce((n, i) => n + (Number(i.quantity) || 1), 0);
  return (
    <div className="flex items-center gap-1.5">
      {list.slice(0, 3).map((item, i) => (
        <span key={i} className="relative" title={`${item.product_name}${item.size ? ` · ${item.size}` : ''}${item.color ? ` · ${item.color}` : ''} × ${item.quantity}`}>
          <ItemPhoto item={item} size="h-12 w-10" />
          {Number(item.quantity) > 1 && <span className="absolute -right-1 -top-1 rounded-full bg-gray-900 px-1 text-[10px] font-bold leading-4 text-white">×{item.quantity}</span>}
        </span>
      ))}
      {list.length > 3 && <span className="text-xs text-gray-500">+{list.length - 3}</span>}
      <span className="ml-1 text-xs text-gray-500">{count} {count === 1 ? 'item' : 'items'}</span>
    </div>
  );
}
