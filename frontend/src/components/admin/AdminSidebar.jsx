import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
        Package,
        ShoppingCart,
        Users,
        BarChart3,
        Settings,
        LogOut,
        CreditCard,
        Tag,
        Gift,
        TrendingUp,
        MessageSquare,
        Scissors,
        Shirt,
        UserCog,
        Store,
        UserPlus,
        Wallet,
        Activity,
        Inbox,
        MessagesSquare
      } from "lucide-react";
import { adminOverview } from "@/api/apiClient";

export const ADMIN_MENU = [
  { section: "Store" },
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "orders", label: "Orders", icon: ShoppingCart, badge: (a) => a.orders_to_ship },
  { id: "livechat", label: "Live chat", icon: MessagesSquare, badge: (a) => a.chats_waiting },
  { id: "messages", label: "Messages", icon: Inbox, badge: (a) => a.messages_unread },
  { id: "products", label: "Products", icon: Package, badge: (a) => a.products_review },
  { id: "categories", label: "Categories", icon: Tag },
  { id: "reviews", label: "Reviews", icon: MessageSquare, badge: (a) => a.reviews_pending },
  { section: "Made to measure" },
  { id: "custom_orders", label: "Custom Orders", icon: Scissors, badge: (a) => a.custom_orders_action },
  { id: "custom_products", label: "Garments & Fabrics", icon: Shirt, badge: (a) => a.designs_review },
  { section: "Partners" },
  { id: "applications", label: "Applications", icon: UserPlus, badge: (a) => a.applications_waiting + a.documents_pending },
  { id: "staff", label: "Tailors & Staff", icon: UserCog },
  { id: "sellers", label: "Sellers", icon: Store, badge: (a) => a.listing_reports_open },
  { id: "payouts", label: "Payouts", icon: Wallet },
  { section: "Customers" },
  { id: "customers", label: "Customers", icon: Users },
  { id: "referrals", label: "Referrals", icon: Gift },
  { section: "Business" },
  { id: "visitors", label: "Visitors & AI", icon: Activity },
  { id: "analytics", label: "Analytics", icon: TrendingUp },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "settings", label: "Settings", icon: Settings },
];

// Counts of what is waiting, refreshed when the owner moves between sections
export function useAttention(activeTab) {
  const [attention, setAttention] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => adminOverview.attention().then(a => { if (live) setAttention(a); }).catch(() => {});
    load();
    // Keep the red counts fresh while admin is open (e.g. as a phone app), and when it comes back into view
    const timer = setInterval(load, 60000);
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [activeTab]);
  return attention;
}

export default function AdminSidebar({ activeTab, setActiveTab, user, onLogout }) {
  const displayUser = user || {};
  const attention = useAttention(activeTab);

  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-gray-200 bg-white lg:flex">
      <div className="border-b border-gray-200 px-6 py-5">
        <Link to={createPageUrl("Home")} className="block">
          <span className="block font-display text-2xl leading-none text-gray-900">Kamistor</span>
          <span className="text-xs text-gray-500">Admin</span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin sections">
        {ADMIN_MENU.map((item) => item.section ? (
          <p key={item.section} className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-gray-400 first:pt-0">
            {item.section}
          </p>
        ) : (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            aria-current={activeTab === item.id ? 'page' : undefined}
            className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
              activeTab === item.id
                ? "bg-gray-900 font-semibold text-white"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
            {attention && item.badge && item.badge(attention) > 0 && (
              <span className={`ml-auto rounded-full px-2 text-xs font-bold ${activeTab === item.id ? "bg-white text-gray-900" : "bg-pink-600 text-white"}`}>
                {item.badge(attention)}<span className="sr-only"> waiting</span>
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="border-t border-gray-200 p-4">
        <p className="truncate text-sm font-semibold text-gray-900">{displayUser.full_name || 'Admin'}</p>
        <p className="truncate text-xs text-gray-500">{displayUser.email}</p>
        <div className="mt-3 flex gap-2">
          <Link to={createPageUrl("Home")} className="flex flex-1 items-center justify-center gap-2 rounded-md border border-gray-200 px-2 py-2 text-xs text-gray-700 hover:bg-gray-50">
            <Store className="h-3.5 w-3.5" aria-hidden="true" /> Store
          </Link>
          <button type="button" onClick={onLogout} className="flex flex-1 items-center justify-center gap-2 rounded-md border border-gray-200 px-2 py-2 text-xs text-gray-700 hover:border-red-200 hover:text-red-600">
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Log out
          </button>
        </div>
      </div>
    </aside>
  );
}
