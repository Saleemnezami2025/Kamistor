
import React, { useState, useEffect } from "react";
import { Product } from "@/api/entities";
import { Order } from "@/api/entities";
import { Referral } from '@/api/entities';
import { User } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, ShoppingCart, DollarSign, Users, AlertCircle, TrendingUp } from "lucide-react";
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

export default function AdminDashboard() {
  const [stats, setStats] = useState({ revenue: 0, orders: 0, customers: 0, products: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [topCustomers, setTopCustomers] = useState([]);
  const [topReferrers, setTopReferrers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      // First, verify admin is authenticated
      let currentUser;
      try {
        currentUser = await User.me();
      } catch (authError) {
        throw new Error("Authentication failed. Please log in again.");
      }
      
      if (!currentUser || currentUser.role !== 'admin') {
        throw new Error("Access denied. You must be an admin to view this page.");
      }

      const [ordersResult, referralsResult, productsResult, usersResult] = await Promise.allSettled([
        Order.list('-created_date'),
        Referral.list('-created_date'),
        Product.list(),
        User.list()
      ]);

      let errors = [];
      const ordersData = ordersResult.status === 'fulfilled' ? ordersResult.value : [];
      if (ordersResult.status === 'rejected') errors.push('Failed to load orders.');

      const referralsData = referralsResult.status === 'fulfilled' ? referralsResult.value : [];
      if (referralsResult.status === 'rejected') errors.push('Failed to load referrals.');
      
      const productsData = productsResult.status === 'fulfilled' ? productsResult.value : [];
      if (productsResult.status === 'rejected') errors.push('Failed to load products.');

      const usersData = usersResult.status === 'fulfilled' ? usersResult.value : [];
      if (usersResult.status === 'rejected') errors.push('Failed to load users.');
      
      if (errors.length > 0) {
        setError(errors.join(' '));
      }

      // Calculate Stats
      const totalRevenue = ordersData.reduce((sum, order) => sum + (order.total_amount || 0), 0);
      const regularCustomers = usersData.filter(u => u.role !== 'admin');
      setStats({
        revenue: totalRevenue,
        orders: ordersData.length,
        customers: regularCustomers.length,
        products: productsData.length,
      });

      setRecentOrders(ordersData.slice(0, 5));

      // Process Top Products
      const productSales = ordersData.flatMap(o => o.items || []).reduce((acc, item) => {
        acc[item.product_name] = (acc[item.product_name] || 0) + (item.quantity || 0);
        return acc;
      }, {});
      const sortedProducts = Object.entries(productSales)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([name, sales]) => ({ name, sales }));
      setTopProducts(sortedProducts);
      
      // Process Top Customers
      const customerSpending = ordersData.reduce((acc, order) => {
        if (order.customer_email && order.total_amount) {
           acc[order.customer_email] = (acc[order.customer_email] || 0) + order.total_amount;
        }
        return acc;
      }, {});
      const sortedCustomers = Object.entries(customerSpending)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([email, total]) => ({ email, total }));
      setTopCustomers(sortedCustomers);

      // Process Top Referrers
      const referrerData = referralsData.reduce((acc, ref) => {
        if(ref.referrer_email) {
            if (!acc[ref.referrer_email]) {
                acc[ref.referrer_email] = { count: 0, name: ref.referrer_name || ref.referrer_email };
            }
            acc[ref.referrer_email].count += 1;
        }
        return acc;
      }, {});
      const sortedReferrers = Object.entries(referrerData)
        .sort(([, a], [, b]) => b.count - a.count)
        .slice(0, 10)
        .map(([email, data]) => ({ email, name: data.name, count: data.count }));
      setTopReferrers(sortedReferrers);

    } catch (err) {
      console.error("Error loading dashboard data:", err);
      setError(`Failed to load dashboard data. Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading dashboard...</div>;
  }
  
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
      
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Data Loading Error</AlertTitle>
          <AlertDescription>
            {error} <Button variant="link" className="p-0 h-auto" onClick={loadDashboardData}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.revenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">All time sales</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.orders}</div>
            <p className="text-xs text-muted-foreground">Customer orders</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.customers}</div>
            <p className="text-xs text-muted-foreground">Registered users (non-admin)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.products}</div>
            <p className="text-xs text-muted-foreground">Items in inventory</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrders.length > 0 ? (
              <div className="space-y-4">
                {recentOrders.map((order) => (
                  <div key={order.id} className="flex justify-between items-center text-sm">
                    <div>
                      <p className="font-medium">{order.customer_email}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(order.created_date).toLocaleString()}
                      </p>
                    </div>
                    <p className="font-semibold">${(order.total_amount || 0).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No recent orders to display.</p>
            )}
          </CardContent>
        </Card>

        {/* Top Selling Products */}
        <Card>
          <CardHeader>
            <CardTitle>Top 5 Selling Products</CardTitle>
          </CardHeader>
          <CardContent>
            {topProducts.length > 0 ? (
              <ul className="space-y-3">
                {topProducts.map((product, index) => (
                  <li key={index} className="flex justify-between items-center text-sm">
                    <span className="text-gray-700">{index + 1}. {product.name}</span>
                    <span className="font-semibold text-gray-900">{product.sales} units</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No product sales data to display.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Customers */}
        <Card>
          <CardHeader>
            <CardTitle>Top 10 Customers by Spending</CardTitle>
          </CardHeader>
          <CardContent>
            {topCustomers.length > 0 ? (
              <ul className="space-y-3">
                {topCustomers.map((customer, index) => (
                  <li key={index} className="flex justify-between items-center text-sm">
                    <span className="text-gray-700">{index + 1}. {customer.email}</span>
                    <span className="font-semibold text-gray-900">${customer.total.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No customer data to display.</p>
            )}
          </CardContent>
        </Card>

        {/* Top Referrers */}
        <Card>
          <CardHeader>
            <CardTitle>Top 10 Referrers by Signups</CardTitle>
          </CardHeader>
          <CardContent>
            {topReferrers.length > 0 ? (
              <ul className="space-y-3">
                {topReferrers.map((referrer, index) => (
                  <li key={index} className="flex justify-between items-center text-sm">
                    <div>
                      <p className="font-medium text-gray-800">{index + 1}. {referrer.name}</p>
                      <p className="text-xs text-gray-500">{referrer.email}</p>
                    </div>
                    <Badge variant="secondary">{referrer.count} referrals</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No referral data to display.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
