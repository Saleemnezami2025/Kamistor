import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { User } from '@/api/entities';
import AdminSidebar, { ADMIN_MENU } from '../components/admin/AdminSidebar';
import AdminStaff from '../components/admin/AdminStaff';
import Seo from '../components/Seo';
import AdminDashboard from '../components/admin/AdminDashboard';
import AdminProducts from '../components/admin/AdminProducts';
import AdminCategories from '../components/admin/AdminCategories';
import AdminOrders from '../components/admin/AdminOrders';
import AdminCustomers from '../components/admin/AdminCustomers';
import AdminAnalytics from '../components/admin/AdminAnalytics';
import AdminPayments from '../components/admin/AdminPayments';
import AdminSettings from '../components/admin/AdminSettings';
import AdminReferrals from '../components/admin/AdminReferrals';
import AdminCustomOrders from '../components/admin/AdminCustomOrders';
import AdminCustomProducts from '../components/admin/AdminCustomProducts';
import AdminReviews from '../components/admin/AdminReviews';
import AdminApplications from '../components/admin/AdminApplications';
import AdminSellers from '../components/admin/AdminSellers';
import AdminPayouts from '../components/admin/AdminPayouts';
import AdminVisitors from '../components/admin/AdminVisitors';
import AdminMessages from '../components/admin/AdminMessages';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Admin() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();
  // Sections open from links too (e.g. a notification to /Admin?tab=applications)
  // The old "Homepage" section is now part of Categories
  const rawTab = new URLSearchParams(location.search).get('tab');
  const tabFromUrl = rawTab === 'homepage' ? 'categories' : rawTab;
  const activeTab = ADMIN_MENU.some(i => i.id === tabFromUrl) ? tabFromUrl : 'dashboard';
  const setActiveTab = (tab) => navigate(tab === 'dashboard' ? '/Admin' : `/Admin?tab=${tab}`);

  useEffect(() => {
    const checkAdminStatus = async () => {
      try {
        const currentUser = await User.me();
        if (currentUser && currentUser.role === 'admin') {
          setUser(currentUser);
        } else {
          setUser(null); // Explicitly set to null if not admin
        }
      } catch (error) {
        // Error fetching user, likely not logged in
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkAdminStatus();
  }, []);

  const handleLogout = async () => {
    try {
      await User.logout();
      navigate(createPageUrl("Home"));
    } catch (error) {
      console.error("Logout failed:", error);
      window.location.href = createPageUrl("Home");
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <AdminDashboard onOpen={setActiveTab} />;
      case 'messages': return <AdminMessages />;
      case 'products': return <AdminProducts />;
      case 'categories': return <AdminCategories />;
      case 'visitors': return <AdminVisitors />;
      case 'orders': return <AdminOrders />;
      case 'custom_orders': return <AdminCustomOrders />;
      case 'custom_products': return <AdminCustomProducts />;
      case 'staff': return <AdminStaff />;
      case 'applications': return <AdminApplications />;
      case 'sellers': return <AdminSellers />;
      case 'payouts': return <AdminPayouts />;
      case 'customers': return <AdminCustomers />;
      case 'analytics': return <AdminAnalytics />;
                  case 'payments': return <AdminPayments />;
                  case 'reviews': return <AdminReviews />;
                  case 'settings': return <AdminSettings />;
      case 'referrals': return <AdminReferrals />;
      default: return <AdminDashboard onOpen={setActiveTab} />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <Loader2 className="w-8 h-8 text-pink-600 animate-spin" />
        <p className="ml-4 text-lg">Verifying administrative access...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 p-4">
        <div className="text-center bg-white p-10 rounded-lg shadow-xl">
          <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h1 className="text-3xl font-bold text-gray-900">Access Denied</h1>
          <p className="text-gray-600 mt-4 mb-8">You do not have permission to view this page. Please log in with an administrator account.</p>
          <div className="space-x-4">
            <Button onClick={() => navigate(createPageUrl('Home'))}>Go to Homepage</Button>
            <Button variant="outline" onClick={() => navigate(createPageUrl('AdminLogin'))}>Try Again</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Seo title="Admin | Kamistor" path="/Admin" noindex />
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
      />
      {/* Small screens: the sidebar is hidden, so sections are picked from a menu */}
      <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 lg:hidden">
        <span className="font-display text-xl">Kamistor</span>
        <label htmlFor="admin-section" className="sr-only">Admin section</label>
        <select
          id="admin-section"
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value)}
          className="ml-auto rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          {ADMIN_MENU.filter(i => !i.section).map(i => <option key={i.id} value={i.id}>{i.label}</option>)}
        </select>
      </div>
      <main className="p-4 sm:p-6 lg:ml-64 lg:p-8">
        {renderContent()}
      </main>
    </div>
  );
}