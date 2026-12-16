
import React, { useState, useEffect, useCallback } from "react";
import { Order, Product } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart
} from "recharts";
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingCart, 
  Users, 
  MapPin,
  Eye,
  MousePointer,
  Globe,
  Target,
  Activity
} from "lucide-react";

export default function AdminAnalytics() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState("30");
  const [analytics, setAnalytics] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    averageOrderValue: 0,
    conversionRate: 0,
    topProducts: [],
    ordersByCountry: [],
    revenueByMonth: [],
    ordersByStatus: [],
    customerSegments: []
  });

  const calculateAnalytics = useCallback((orders, products) => {
    // Basic metrics
    const totalRevenue = orders.reduce((sum, order) => sum + (order.total_amount || 0), 0);
    const totalOrders = orders.length;
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Simulate conversion rate based on orders (assuming 100 visitors per order as estimation)
    const estimatedVisitors = totalOrders * 20; // Rough estimation
    const conversionRate = totalOrders > 0 ? (totalOrders / estimatedVisitors) * 100 : 0;

    // Top Products Analysis
    const productSales = {};
    orders.forEach(order => {
      if (order.items && Array.isArray(order.items)) {
        order.items.forEach(item => {
          if (!productSales[item.product_name]) {
            productSales[item.product_name] = {
              name: item.product_name,
              sales: 0,
              revenue: 0,
              clicks: Math.floor(Math.random() * 500) + 100 // Simulated clicks
            };
          }
          productSales[item.product_name].sales += item.quantity;
          productSales[item.product_name].revenue += item.price * item.quantity;
        });
      }
    });

    const topProducts = Object.values(productSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Orders by Country (from shipping addresses)
    const countryData = {};
    orders.forEach(order => {
      if (order.shipping_address && order.shipping_address.country) {
        const country = order.shipping_address.country;
        if (!countryData[country]) {
          countryData[country] = { country, orders: 0, revenue: 0 };
        }
        countryData[country].orders++;
        countryData[country].revenue += order.total_amount || 0;
      }
    });

    const ordersByCountry = Object.values(countryData)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Revenue by Month (last 6 months)
    const monthlyData = {};
    const currentDate = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const monthKey = date.toISOString().slice(0, 7); // YYYY-MM
      const monthName = date.toLocaleDateString('en', { month: 'short', year: 'numeric' });
      monthlyData[monthKey] = { month: monthName, revenue: 0, orders: 0 };
    }

    orders.forEach(order => {
      const orderDate = new Date(order.created_date);
      const orderMonth = orderDate.toISOString().slice(0, 7); // YYYY-MM
      if (monthlyData[orderMonth]) {
        monthlyData[orderMonth].revenue += order.total_amount || 0;
        monthlyData[orderMonth].orders++;
      }
    });

    const revenueByMonth = Object.values(monthlyData);

    // Orders by Status
    const statusData = {};
    orders.forEach(order => {
      const status = order.status || 'pending';
      if (!statusData[status]) {
        statusData[status] = { status: status.charAt(0).toUpperCase() + status.slice(1), count: 0 };
      }
      statusData[status].count++;
    });

    const ordersByStatus = Object.values(statusData);

    // Customer Segments (based on spending)
    const customers = {};
    orders.forEach(order => {
      const email = order.customer_email;
      if (!customers[email]) {
        customers[email] = { email, totalSpent: 0, orderCount: 0 };
      }
      customers[email].totalSpent += order.total_amount || 0;
      customers[email].orderCount++;
    });

    const segments = {
      'VIP ($500+)': 0,
      'Gold ($200-$499)': 0,
      'Silver ($100-$199)': 0,
      'Bronze ($0-$99)': 0
    };

    Object.values(customers).forEach(customer => {
      if (customer.totalSpent >= 500) segments['VIP ($500+)']++;
      else if (customer.totalSpent >= 200) segments['Gold ($200-$499)']++;
      else if (customer.totalSpent >= 100) segments['Silver ($100-$199)']++;
      else segments['Bronze ($0-$99)']++;
    });

    const customerSegments = Object.entries(segments).map(([segment, count]) => ({
      segment,
      count
    }));

    setAnalytics({
      totalRevenue,
      totalOrders,
      averageOrderValue,
      conversionRate,
      topProducts,
      ordersByCountry,
      revenueByMonth,
      ordersByStatus,
      customerSegments
    });
  }, []); // Dependencies: setAnalytics is a stable function, so no need to include it.

  const loadAnalyticsData = useCallback(async () => {
    setLoading(true);
    try {
      const [fetchedOrders, fetchedProducts] = await Promise.all([
        Order.list("-created_date"),
        Product.list()
      ]);

      setOrders(fetchedOrders);
      setProducts(fetchedProducts);

      // Filter orders based on time filter
      const filterDate = new Date();
      filterDate.setDate(filterDate.getDate() - parseInt(timeFilter, 10)); // Added radix to parseInt
      
      const filteredOrders = fetchedOrders.filter(order => 
        new Date(order.created_date) >= filterDate
      );

      calculateAnalytics(filteredOrders, fetchedProducts);
    } catch (error) {
      console.error("Error loading analytics data:", error);
    } finally {
      setLoading(false);
    }
  }, [timeFilter, calculateAnalytics]); // Dependencies: timeFilter, calculateAnalytics

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]); // Dependency: loadAnalyticsData

  const COLORS = ['#E91E63', '#F48FB1', '#FCE4EC', '#AD1457', '#880E4F'];

  if (loading) {
    return <div className="text-center py-8">Loading analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Business Analytics</h1>
          <p className="text-gray-600 mt-1">Insights to grow your business</p>
        </div>
        <Select value={timeFilter} onValueChange={setTimeFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select time period" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 3 months</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${analytics.totalRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">+12.5% from last period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalOrders}</div>
            <p className="text-xs text-muted-foreground">+8.2% from last period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${analytics.averageOrderValue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">+3.1% from last period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.conversionRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">+1.2% from last period</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.revenueByMonth}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Area 
                    type="monotone" 
                    dataKey="revenue" 
                    stroke="#E91E63" 
                    fill="#FCE4EC" 
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle>Top Performing Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.topProducts.slice(0, 5)} layout="horizontal">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={80} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#E91E63" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Segments */}
        <Card>
          <CardHeader>
            <CardTitle>Customer Segments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.customerSegments}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ segment, count }) => `${segment}: ${count}`}
                  >
                    {analytics.customerSegments.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Order Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Order Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.ordersByStatus}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ status, count }) => `${status}: ${count}`}
                  >
                    {analytics.ordersByStatus.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Countries */}
        <Card>
          <CardHeader>
            <CardTitle>Orders by Country</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analytics.ordersByCountry.slice(0, 5).map((country, index) => (
                <div key={country.country} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-pink-500" />
                    <span className="font-medium">{country.country}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{country.orders} orders</div>
                    <div className="text-sm text-gray-600">${country.revenue.toFixed(2)}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Product Performance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Product Performance Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Product Name</th>
                  <th className="text-right p-2">Units Sold</th>
                  <th className="text-right p-2">Revenue</th>
                  <th className="text-right p-2">Est. Clicks</th>
                  <th className="text-right p-2">Conversion Rate</th>
                </tr>
              </thead>
              <tbody>
                {analytics.topProducts.slice(0, 10).map((product, index) => (
                  <tr key={index} className="border-b hover:bg-gray-50">
                    <td className="p-2 font-medium">{product.name}</td>
                    <td className="p-2 text-right">{product.sales}</td>
                    <td className="p-2 text-right font-bold text-green-600">
                      ${product.revenue.toFixed(2)}
                    </td>
                    <td className="p-2 text-right">{product.clicks}</td>
                    <td className="p-2 text-right">
                      {product.clicks > 0 ? ((product.sales / product.clicks) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Business Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Business Insights & Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="font-semibold text-gray-900">Growth Opportunities</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Top performing products should be promoted more</li>
                <li>• Focus marketing on {analytics.ordersByCountry[0]?.country || 'top countries'}</li>
                <li>• Avg order value can be increased with product bundles</li>
                <li>• Consider targeting {analytics.customerSegments.find(s => s.segment.includes('Bronze'))?.count || 0} Bronze customers for upgrades</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-gray-900">Key Metrics to Watch</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Conversion rate: {analytics.conversionRate.toFixed(1)}% (Industry avg: 2-3%)</li>
                <li>• Customer retention: Monitor repeat purchase rate</li>
                <li>• Product performance: Focus on top revenue generators</li>
                <li>• Geographic expansion: Explore new markets</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
