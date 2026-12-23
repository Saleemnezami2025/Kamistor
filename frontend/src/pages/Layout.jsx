import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { categoryUrl } from "@/utils/urls";
import { ShoppingBag, User as UserIcon, Menu, X, Search, Heart, ChevronDown, Truck, Scissors, Moon, ShieldCheck, RotateCcw, Home as HomeIcon, LayoutGrid, MapPin, Mail, Phone, Check, Instagram, Facebook, Youtube, ChevronRight, Clock, MessageCircle, Package, HelpCircle, LogOut } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { CartItem, Wishlist, User, Category, NewsletterSubscription } from "@/api/entities";
import AIHelper from "../components/AIHelper";
import ChatWidget from "../components/ChatWidget";
import LoginModal from "../components/LoginModal";
import { useSections } from "@/lib/sections";
import { validateGuestCart, mergeGuestCartIntoAccount, countItems } from "@/lib/cart";
import EnhancedSearch from "../components/EnhancedSearch";
import { WhatsAppButton } from "../components/Consultation";
import { SITE, POLICIES } from "@/config/site";
import { payments as paymentsApi } from "@/api/apiClient";
import useIsPhone from "@/hooks/useIsPhone";
import { AppChromeContext } from "../components/mobile/AppChrome";

const SOCIAL_ICONS = { instagram: Instagram, facebook: Facebook, youtube: Youtube };

// Pages that render their own full-screen chrome (no storefront header/footer)
const BARE_PAGES = ["Admin", "Atelier", "Seller"];

// Pages that draw their own app-style top bar on phones
const OWN_PHONE_HEADER = ["Shop", "Cart", "ProductDetails"];


export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Sections (Women, Men, Kids, and any added in Admin -> Categories) and their types
  const { sections, typesOf } = useSections();
  const MAIN_NAV = sections.map(sec => ({ name: sec.name, category: sec.slug }));
  const navCategories = Object.fromEntries(sections.map(sec => [sec.slug, typesOf(sec.slug)]));
  const openSection = location.pathname.split('/')[1]?.toLowerCase() || '';
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [showAIHelper, setShowAIHelper] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const submitSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) navigate(createPageUrl(`Shop?search=${encodeURIComponent(q)}`));
  };

  const bare = BARE_PAGES.includes(currentPageName);
  const phone = useIsPhone();

  const loadCounts = useCallback(async (currentUser) => {
    try {
      if (currentUser) {
        // A bag started before signing in moves into the account (once)
        await mergeGuestCartIntoAccount();
        const [cartItems, wishlistItems] = await Promise.all([
          CartItem.filter({ user_email: currentUser.email }),
          Wishlist.filter({ user_email: currentUser.email })
        ]);
        setCartCount(countItems(cartItems));
        setWishlistCount(wishlistItems.length);
      } else {
        // Count only products that still exist and can be bought
        const { items } = await validateGuestCart();
        setCartCount(countItems(items));
        setWishlistCount(0);
      }
    } catch (error) {
      console.error("Failed to load cart/wishlist counts:", error);
    }
  }, []);

  const initializeAppState = useCallback(async () => {
    let currentUser = null;
    if (localStorage.getItem('token')) {
      try {
        currentUser = await User.me();
      } catch (error) {
        localStorage.removeItem('token');
      }
    }
    setUser(currentUser);
    loadCounts(currentUser);
  }, [loadCounts]);

  useEffect(() => {
    if (bare) return;
    initializeAppState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bare]);

  // Close menus on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
  }, [location.pathname, location.search]);

  // Refresh the bag count when other components change the cart
  useEffect(() => {
    const refresh = () => loadCounts(user);
    window.addEventListener('cart-updated', refresh);
    return () => window.removeEventListener('cart-updated', refresh);
  }, [user, loadCounts]);

  const handleLogout = () => {
    setUser(null);
    setCartCount(0);
    setWishlistCount(0);
    localStorage.removeItem('lastOrderId');
    User.logout();
  };

  const handleLoginModalClose = () => {
    setShowLoginModal(false);
    initializeAppState();
  };

  if (bare) {
    return (
      <>
        <Toaster position="top-center" richColors />
        {children}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <Toaster position="top-center" richColors />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-ink focus:px-4 focus:py-2 focus:text-cream">
        Skip to content
      </a>

      {/* Service bar - facts only */}
      <div className="bg-night text-rose-50 max-md:hidden">
        <ul className="container-x flex h-9 items-center justify-center gap-10 text-[12px] font-medium md:justify-between">
          <li className="flex items-center gap-2"><Truck className="h-3.5 w-3.5 text-saffron" aria-hidden="true" />Free US delivery on orders over ${POLICIES.freeShippingThreshold}</li>
          <li className="hidden items-center gap-2 md:flex"><Scissors className="h-3.5 w-3.5 text-saffron" aria-hidden="true" />Made to measure in Sacramento</li>
          <li className="hidden items-center gap-2 md:flex"><Moon className="h-3.5 w-3.5 text-saffron" aria-hidden="true" />Eid, Nowruz &amp; wedding wear</li>
        </ul>
      </div>

      <header className="sticky top-0 z-40 max-md:hidden border-b border-rose-100 bg-cream/95 backdrop-blur supports-[backdrop-filter]:bg-cream/90">
        {/* Row 1: logo · search · account */}
        <div className="container-x flex h-[72px] items-center gap-4 md:h-[88px] md:gap-8">
          <button type="button" className="-ml-2 p-2 lg:hidden" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu" aria-expanded={mobileMenuOpen}>
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Kamistor home">
            <img src="/images/kamistor-mark.png" alt="" width="148" height="192" className="h-11 w-auto md:h-[58px]" />
            <span className="leading-none">
              <img src="/images/kamistor-wordmark.png" alt="Kamistor" width="699" height="96" className="h-[18px] w-auto md:h-[24px]" />
              <span className="mt-1.5 hidden text-[11px] font-medium tracking-[0.12em] text-rose-600 sm:block">Stylish · Traditional · For You</span>
            </span>
          </Link>

          <form onSubmit={submitSearch} role="search" className="mx-auto hidden w-full max-w-md md:flex">
            <label htmlFor="site-search" className="sr-only">Search Kamistor</label>
            <div className="flex w-full items-center rounded-full border border-rose-200 bg-white pl-5 pr-1 shadow-[0_6px_20px_-14px_rgba(194,24,91,0.5)] focus-within:border-rose-400">
              <input
                id="site-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dresses, suits, kids wear…"
                className="h-11 min-w-0 flex-1 bg-transparent text-sm placeholder:text-ink-muted focus:outline-none"
              />
              <button type="submit" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700" aria-label="Search">
                <Search className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1 sm:gap-3 md:ml-0">
            <button type="button" onClick={() => setShowSearch(true)} className="p-2 hover:text-rose-600 md:hidden" aria-label="Search">
              <Search className="h-5 w-5" />
            </button>
            {user ? (
              <Link to={createPageUrl(user.role === 'admin' ? "Admin" : user.role === 'tailor' ? "Atelier" : "AccountDashboard")} className="hidden flex-col items-center gap-1 px-2 text-[11px] font-medium hover:text-rose-600 sm:flex">
                <UserIcon className="h-5 w-5" aria-hidden="true" />{user.full_name?.split(' ')[0] || 'Account'}
              </Link>
            ) : (
              <button type="button" onClick={() => setShowLoginModal(true)} className="hidden flex-col items-center gap-1 px-2 text-[11px] font-medium hover:text-rose-600 sm:flex">
                <UserIcon className="h-5 w-5" aria-hidden="true" />Account
              </button>
            )}
            <Link to={createPageUrl("Wishlist")} className="relative hidden flex-col items-center gap-1 px-2 text-[11px] font-medium hover:text-rose-600 sm:flex" aria-label={`Wishlist, ${wishlistCount} items`}>
              <Heart className="h-5 w-5" aria-hidden="true" />Wishlist
              {wishlistCount > 0 && <CountDot value={wishlistCount} />}
            </Link>
            <Link to={createPageUrl("Cart")} className="relative flex flex-col items-center gap-1 px-2 text-[11px] font-medium hover:text-rose-600" aria-label={`Cart, ${cartCount} items`}>
              <ShoppingBag className="h-5 w-5" aria-hidden="true" /><span className="hidden sm:block">Cart ({cartCount})</span>
              {cartCount > 0 && <CountDot value={cartCount} />}
            </Link>
          </div>
        </div>

        {/* Row 2: categories */}
        <nav className="hidden border-t border-rose-100 lg:block" aria-label="Main">
          <ul className="container-x flex items-center justify-center gap-10 text-[14px] font-medium">
            <li><NavItem to="/" active={currentPageName === 'Home'}>Home</NavItem></li>
            {MAIN_NAV.map((item) => {
              const hasMenu = navCategories[item.category].length > 0;
              const active = currentPageName === 'Shop' && openSection === item.category;
              return (
                <li
                  key={item.category}
                  className="relative"
                  onMouseEnter={() => setActiveDropdown(item.category)}
                  onMouseLeave={() => setActiveDropdown(null)}
                >
                  <NavItem
                    to={categoryUrl(item.category)}
                    active={active}
                    onFocus={() => setActiveDropdown(item.category)}
                    aria-haspopup={hasMenu ? 'true' : undefined}
                    aria-expanded={hasMenu ? activeDropdown === item.category : undefined}
                  >
                    {item.name}{hasMenu && <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
                  </NavItem>
                  {activeDropdown === item.category && hasMenu && (
                    <div className="absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 border border-rose-100 bg-white py-3 shadow-[0_24px_50px_-24px_rgba(74,13,38,0.35)]">
                      <Link to={categoryUrl(item.category)} className="block px-5 py-2 text-sm font-semibold hover:bg-rose-50 hover:text-rose-600">
                        All {item.name.toLowerCase()}
                      </Link>
                      {navCategories[item.category].map((subCat) => (
                        <Link key={subCat.id} to={categoryUrl(item.category, subCat.slug)} className="block px-5 py-2 text-sm text-ink-soft hover:bg-rose-50 hover:text-rose-600">
                          {subCat.name}
                        </Link>
                      ))}
                      {item.category === 'men' && (
                        <Link to={createPageUrl("CustomClothing")} className="mx-5 mt-2 block border-t border-rose-100 pt-3 text-sm font-semibold text-rose-600 hover:text-rose-700">
                          Made to measure →
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            <li><NavItem to={createPageUrl("CustomClothing")} active={currentPageName === 'CustomClothing'}>Made to Measure</NavItem></li>
            <li><NavItem to={createPageUrl("Shop")} active={currentPageName === 'Shop' && !location.search}>New In</NavItem></li>
            <li><NavItem to={createPageUrl("TrackOrder")} active={currentPageName === 'TrackOrder'}>Track Order</NavItem></li>
            <li><NavItem to={createPageUrl("ContactUs")} active={currentPageName === 'ContactUs'}>Contact</NavItem></li>
          </ul>
        </nav>
      </header>

      {/* Phones: app-style top bar */}
      {phone && !OWN_PHONE_HEADER.includes(currentPageName) && (
        <header className="sticky top-0 z-40 border-b border-rose-100/70 bg-cream/95 backdrop-blur md:hidden">
          <div className="flex h-14 items-center justify-between pl-4 pr-2">
            <Link to="/" className="flex items-center gap-2" aria-label="Kamistor home">
              <img src="/images/kamistor-mark.png" alt="" width="148" height="192" className="h-[34px] w-auto" />
              <img src="/images/kamistor-wordmark.png" alt="Kamistor" width="699" height="96" className="h-[17px] w-auto" />
            </Link>
            <div className="flex items-center">
              {currentPageName !== "Home" && (
                <button type="button" onClick={() => setShowSearch(true)} className="grid h-11 w-11 place-items-center text-ink" aria-label="Search">
                  <Search className="h-[22px] w-[22px]" strokeWidth={1.7} />
                </button>
              )}
              <Link to={createPageUrl("Wishlist")} className="relative grid h-11 w-11 place-items-center text-ink" aria-label={`Wishlist, ${wishlistCount} items`}>
                <Heart className="h-[22px] w-[22px]" strokeWidth={1.7} aria-hidden="true" />
                {wishlistCount > 0 && <AppBadge value={wishlistCount} />}
              </Link>
              <Link to={createPageUrl("Cart")} className="relative grid h-11 w-11 place-items-center text-ink" aria-label={`Bag, ${cartCount} items`}>
                <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={1.7} aria-hidden="true" />
                {cartCount > 0 && <AppBadge value={cartCount} />}
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/40" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-cream">
            <div className="flex h-16 items-center justify-between border-b border-rose-100 px-5">
              <span className="flex items-center gap-2">
                <img src="/images/kamistor-mark.png" alt="" className="h-9 w-auto" />
                <img src="/images/kamistor-wordmark.png" alt="Kamistor" className="h-4 w-auto" />
              </span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="-mr-2 p-2" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-5 py-4" aria-label="Mobile">
              {MAIN_NAV.map(item => (
                <div key={item.category} className="border-b border-ink/10 py-3">
                  <Link to={categoryUrl(item.category)} className="block font-display text-3xl">{item.name}</Link>
                  {navCategories[item.category].length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                      {navCategories[item.category].map(subCat => (
                        <Link key={subCat.id} to={categoryUrl(item.category, subCat.slug)} className="text-sm text-ink-soft">
                          {subCat.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <Link to={createPageUrl("CustomClothing")} className="block border-b border-ink/10 py-3 font-display text-3xl text-rose-600">Made to Measure</Link>
              <div className="mt-6 space-y-3 text-sm">
                {user ? (
                  <>
                    <Link to={createPageUrl(user.role === 'admin' ? "Admin" : user.role === 'tailor' ? "Atelier" : "AccountDashboard")} className="block">
                      {user.role === 'admin' ? 'Admin panel' : user.role === 'tailor' ? 'Atelier' : 'My account'}
                    </Link>
                    <Link to={createPageUrl("Wishlist")} className="block">Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</Link>
                    <button type="button" onClick={handleLogout} className="block text-ink-muted">Sign out</button>
                  </>
                ) : (
                  <button type="button" onClick={() => { setMobileMenuOpen(false); setShowLoginModal(true); }} className="block font-semibold">Sign in or create an account</button>
                )}
                <Link to={createPageUrl("TrackOrder")} className="block">Track an order</Link>
                <button type="button" onClick={() => { setMobileMenuOpen(false); setShowAIHelper(true); }} className="block">Take the style quiz</button>
                <Link to={createPageUrl("ContactUs")} className="block">Contact us</Link>
                <Link to="/Join" className="block">Sign up as a tailor</Link>
              </div>
            </nav>
          </div>
        </div>
      )}

      <main id="main" className="flex-1">
        <AppChromeContext.Provider value={{ cartCount, openSearch: () => setShowSearch(true) }}>
          {children}
        </AppChromeContext.Provider>
      </main>

      <SiteFooter user={user} onLogout={handleLogout} onStyleQuiz={() => setShowAIHelper(true)} />

      {/* App-style tab bar on phones and tablets (product pages show their own buy bar instead) */}
      {currentPageName !== 'ProductDetails' && (
        <>
          <div className={`h-[calc(64px+env(safe-area-inset-bottom))] lg:hidden ${currentPageName === 'Cart' && cartCount > 0 ? 'max-md:hidden' : ''}`} aria-hidden="true" />
          <nav
            aria-label="Quick navigation"
            className={`fixed inset-x-0 bottom-0 z-40 border-t border-rose-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(74,13,38,0.35)] backdrop-blur lg:hidden ${currentPageName === 'Cart' && cartCount > 0 ? 'max-md:hidden' : ''}`}
          >
            <ul className="grid h-16 grid-cols-5">
              {[
                { label: 'Home', to: '/', icon: HomeIcon, active: currentPageName === 'Home' },
                { label: 'Shop', to: createPageUrl('Shop'), icon: LayoutGrid, active: currentPageName === 'Shop' },
                { label: phone ? 'Tailored' : 'Custom', to: createPageUrl('CustomClothing'), icon: Scissors, active: currentPageName === 'CustomClothing' },
                { label: 'Bag', to: createPageUrl('Cart'), icon: ShoppingBag, active: currentPageName === 'Cart' || currentPageName === 'Checkout', count: cartCount },
                user
                  ? { label: user.role === 'admin' ? 'Admin' : 'Account', to: createPageUrl(user.role === 'admin' ? 'Admin' : user.role === 'tailor' ? 'Atelier' : 'AccountDashboard'), icon: UserIcon, active: ['AccountDashboard', 'Wishlist'].includes(currentPageName) }
                  : { label: 'Sign in', onClick: () => setShowLoginModal(true), icon: UserIcon, active: false }
              ].map(tab => {
                const inner = (
                  <>
                    <span className="relative">
                      <tab.icon className="h-[22px] w-[22px]" strokeWidth={tab.active ? 2.2 : 1.7} aria-hidden="true" />
                      {tab.count > 0 && <CountDot value={tab.count} />}
                    </span>
                    <span className={`text-[11px] ${tab.active ? 'font-semibold' : ''}`}>{tab.label}</span>
                  </>
                );
                const cls = `flex h-full w-full flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${tab.active ? 'text-rose-600' : 'text-ink-soft'}`;
                return (
                  <li key={tab.label}>
                    {tab.onClick
                      ? <button type="button" onClick={tab.onClick} className={cls}>{inner}</button>
                      : <Link to={tab.to} className={cls} aria-current={tab.active ? 'page' : undefined}>{inner}</Link>}
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      )}

      {showAIHelper && <AIHelper onClose={() => setShowAIHelper(false)} />}
      {/* Live chat with Hadia (shopping assistant) and the Kamistor team */}
      <ChatWidget user={user} />
      <EnhancedSearch isOpen={showSearch} onClose={() => setShowSearch(false)} />
      <LoginModal isOpen={showLoginModal} onClose={handleLoginModalClose} />
    </div>
  );
}

function NavItem({ to, active, children, ...props }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-1 py-3.5 transition-colors hover:text-rose-600 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:origin-center after:bg-rose-600 after:transition-transform ${active ? 'text-rose-600 after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'}`}
      {...props}
    >
      {children}
    </Link>
  );
}

// Bag / wishlist count on the phone top bar
function AppBadge({ value }) {
  return (
    <span className="absolute right-1 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold leading-none text-white" aria-hidden="true">
      {value > 99 ? '99+' : value}
    </span>
  );
}

function CountDot({ value }) {
  return (
    <span className="absolute right-0 top-0 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white" aria-hidden="true">
      {value > 99 ? '99+' : value}
    </span>
  );
}

function SiteFooter({ user, onLogout, onStyleQuiz }) {
  const { sections } = useSections();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");

  const subscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("sending");
    try {
      await NewsletterSubscription.create(email.trim());
      setStatus("success");
      setEmail("");
    } catch (error) {
      setStatus("error");
    }
  };

  const socials = Object.entries(SITE.social).filter(([, url]) => url);
  const year = new Date().getFullYear();
  const openingHours = (SITE.hours || []).length
    ? SITE.hours.map(h => `${h.days[0].slice(0, 3)}${h.days.length > 1 ? `–${h.days[h.days.length - 1].slice(0, 3)}` : ""}: ${h.opens}–${h.closes}`).join(" · ")
    : "";
  // Card / Apple Pay / Google Pay badges only once real card payments (Stripe) are switched on
  const [cardPayments, setCardPayments] = useState(false);
  useEffect(() => {
    paymentsApi.config().then(c => setCardPayments(Boolean(c?.enabled))).catch(() => {});
  }, []);

  return (
    <footer className="mt-24 text-ink max-md:mt-12">
      <WhatsAppButton />

      {/* Newsletter banner */}
      <section aria-labelledby="newsletter-title" className="container-x">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-rose-100 via-blush to-cream shadow-[0_24px_50px_-30px_rgba(74,13,38,0.45)] ring-1 ring-rose-200/70">
          <div className="grid items-center gap-6 lg:grid-cols-[280px_1fr_minmax(340px,420px)] [&>*]:min-w-0">
            {/* photo */}
            <div className="relative hidden h-full min-h-[220px] lg:block">
              <img src="https://images.pexels.com/photos/31874446/pexels-photo-31874446.jpeg?auto=compress&cs=tinysrgb&w=600&h=520&fit=crop" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-rose-100" />
            </div>
            {/* words */}
            <div className="px-6 pt-8 text-center lg:px-2 lg:py-10">
              <p className="flex items-center justify-center gap-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-rose-600">
                <span className="h-px w-10 bg-rose-300" aria-hidden="true" /> Stay connected <span className="h-px w-10 bg-rose-300" aria-hidden="true" />
              </p>
              <h2 id="newsletter-title" className="mt-3 font-display text-3xl leading-tight text-ink md:text-[2.6rem]">Be the first to see new arrivals</h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
                New collections, Eid and Nowruz edits and notes from our tailors — straight to your inbox, twice a month at most.
              </p>
            </div>
            {/* form */}
            <div className="relative px-6 pb-8 lg:py-10 lg:pl-0 lg:pr-10">
              <svg aria-hidden="true" viewBox="0 0 60 50" className="absolute -top-1 right-6 hidden h-10 w-12 text-rose-400 lg:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M20 40 C8 30 6 16 16 12 C22 10 26 16 26 20 C27 14 33 9 39 12 C48 17 40 32 20 40 Z" />
                <path d="M46 8 L52 3 M49 15 L56 13 M44 2 L45 -3" />
              </svg>
              {status === "success" ? (
                <p className="flex items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold text-rose-700 shadow-sm" role="status">
                  <Check className="h-5 w-5" aria-hidden="true" /> Thank you — you&apos;re on the list.
                </p>
              ) : (
                <form onSubmit={subscribe} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_12px_30px_-18px_rgba(74,13,38,0.5)] ring-1 ring-rose-100 focus-within:ring-rose-400">
                  <Mail className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <label htmlFor="newsletter-email" className="sr-only">Email address</label>
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email address"
                    autoComplete="email"
                    className="min-w-0 flex-1 bg-transparent py-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                  <button type="submit" disabled={status === "sending"} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 sm:gap-1.5 sm:px-6">
                    {status === "sending" ? "Joining…" : "Subscribe"} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              )}
              {status === "error" && <p className="mt-2 text-center text-sm text-rose-700" role="alert">That didn&apos;t work. Please try again.</p>}
            </div>
          </div>
        </div>
      </section>

      {/* Columns */}
      <div className="container-x grid gap-0 py-12 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.35fr_0.95fr_1.3fr_1.05fr_1.25fr] lg:gap-0 lg:py-16 [&>*]:min-w-0">
        {/* brand */}
        <div className="pb-8 sm:col-span-2 lg:col-span-1 lg:border-r lg:border-rose-200 lg:pb-0 lg:pr-6">
          <Link to="/" className="inline-flex flex-col items-start" aria-label="Kamistor home">
            <span className="flex items-center gap-3">
              <img src="/images/kamistor-mark.png" alt="" className="h-12 w-auto" />
              <img src="/images/kamistor-wordmark.png" alt="Kamistor" className="h-6 w-auto" />
            </span>
            <span className="mt-2 text-xs tracking-[0.14em] text-rose-600">Stylish · Traditional · For You</span>
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-ink-soft">
            Traditional Afghan and Pakistani clothing for women, men and kids — ready to wear, or stitched to your measurements in Sacramento.
          </p>
          {socials.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3">
              {socials.map(([name, url]) => {
                const Icon = SOCIAL_ICONS[name];
                return (
                  <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Kamistor on ${name}`} className="grid h-11 w-11 place-items-center rounded-full bg-rose-100 text-rose-700 transition-colors hover:bg-rose-600 hover:text-white">
                    {Icon ? <Icon className="h-5 w-5" aria-hidden="true" /> : <span className="text-xs font-bold uppercase">{name.slice(0, 2)}</span>}
                  </a>
                );
              })}
            </div>
          )}
        </div>

        <FooterColumn title="Shop">
          {sections.map(sec => <FooterLink key={sec.slug} to={categoryUrl(sec.slug)}>{sec.name}</FooterLink>)}
          <FooterLink to={categoryUrl("women", "party-wedding")}>Party &amp; wedding</FooterLink>
          <FooterLink to={createPageUrl("Shop")}>Shop everything</FooterLink>
          <FooterLink to="/guides">Style guides</FooterLink>
        </FooterColumn>

        <FooterColumn title="Customer support">
          {SITE.phone && <FooterInfo icon={Phone} href={`tel:${SITE.phone.replace(/[^+\d]/g, "")}`}>{SITE.phone}</FooterInfo>}
          <FooterInfo icon={Mail} href={`mailto:${SITE.email}`}>{SITE.email}</FooterInfo>
          <FooterInfo icon={MapPin}>
            {SITE.address.streetAddress ? <>{SITE.address.streetAddress}<br /></> : null}
            {SITE.address.locality}, California{SITE.address.postalCode ? ` ${SITE.address.postalCode}` : ""}
          </FooterInfo>
          {openingHours && <FooterInfo icon={Clock}>{openingHours}</FooterInfo>}
          <FooterInfo icon={MessageCircle} to={createPageUrl("ContactUs")}>Send us a message</FooterInfo>
        </FooterColumn>

        <FooterColumn title="My account">
          <FooterInfo icon={UserIcon} to={createPageUrl("AccountDashboard")}>My account</FooterInfo>
          <FooterInfo icon={Package} to={createPageUrl("TrackOrder")}>Track your order</FooterInfo>
          <FooterInfo icon={Heart} to={createPageUrl("Wishlist")}>Wishlist</FooterInfo>
          <FooterInfo icon={RotateCcw} to={createPageUrl("Returns")}>Returns &amp; exchanges</FooterInfo>
          <FooterInfo icon={HelpCircle} to={createPageUrl("FAQ")}>FAQs</FooterInfo>
          {user && <li><button type="button" onClick={onLogout} className="flex items-center gap-3 text-ink-soft transition-colors hover:text-rose-600"><LogOut className="h-[18px] w-[18px] shrink-0 text-rose-600" strokeWidth={1.6} aria-hidden="true" />Sign out</button></li>}
        </FooterColumn>

        <FooterColumn title="Made to measure" last>
          <li className="text-sm leading-relaxed text-ink-soft">Shalwar kameez cut and stitched to your measurements, then delivered across the USA.</li>
          <li aria-hidden="true" className="py-1">
            {/* stitched route: from the Sacramento workroom to your door */}
            <svg viewBox="0 0 240 70" className="h-auto w-full max-w-[260px]">
              <path d="M18 52 C70 8 150 70 222 20" fill="none" stroke="#C9A253" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round" />
              <circle cx="18" cy="52" r="13" fill="#FCE4EC" />
              <g transform="translate(9 43) scale(0.75)" fill="none" stroke="#C2185B" strokeWidth="2" strokeLinecap="round"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></g>
              <circle cx="222" cy="20" r="13" fill="#C2185B" />
              <path d="M215 21 L222 15 L229 21 M217 20 V26 H227 V20" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </li>
          <FooterLink to={createPageUrl("CustomClothing")}>Start your order</FooterLink>
          <FooterLink to={createPageUrl("SizeGuide")}>How to measure</FooterLink>
          <FooterLink to="/FitPromise">Fit Promise</FooterLink>
          <FooterLink to="/Join">Tailors: join Kamistor</FooterLink>
          <li><button type="button" onClick={onStyleQuiz} className="group inline-flex items-center gap-2.5 text-ink-soft transition-colors hover:text-rose-600"><ChevronRight className="h-4 w-4 shrink-0 text-rose-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />Style quiz</button></li>
        </FooterColumn>
      </div>

      {/* Promises + payment methods */}
      <div className="container-x">
        <div className="flex flex-col gap-6 border-t border-rose-200 py-8 xl:flex-row xl:items-center xl:justify-between">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 xl:flex-1">
            {[
              { icon: ShieldCheck, title: "Secure checkout", text: "Encrypted from cart to confirmation" },
              { icon: Truck, title: "Free shipping", text: `On US orders over $${POLICIES.freeShippingThreshold}` },
              { icon: RotateCcw, title: "Easy returns", text: `Within ${POLICIES.returnDays} days on unworn items` },
              { icon: Scissors, title: "Made to measure", text: "Tracked from cutting to your door" }
            ].map(({ icon: Icon, title, text }, i) => (
              <li key={title} className={`flex items-center gap-3 md:px-4 ${i > 0 ? "md:border-l md:border-rose-200" : "md:pl-0"}`}>
                <Icon className="h-8 w-8 shrink-0 text-rose-600" strokeWidth={1.3} aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-ink">{title}</span>
                  <span className="block text-xs text-ink-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          {cardPayments && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Payment methods we accept">
              {["Visa", "Mastercard", "Amex", "Apple Pay", "Google Pay"].map(m => (
                <span key={m} className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold tracking-wide text-ink-soft">{m}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom line */}
      <div className="bg-night text-cream/70">
        <div className="container-x flex flex-col items-center gap-3 py-5 text-xs md:flex-row md:justify-between">
          <p>© {year} {SITE.name} · Sacramento, California</p>
          <p className="flex gap-5">
            <a href="/privacy" className="transition-colors hover:text-cream">Privacy</a>
            <a href="/terms" className="transition-colors hover:text-cream">Terms</a>
            <a href="/accessibility" className="transition-colors hover:text-cream">Accessibility</a>
          </p>
          <p className="flex items-center gap-2">
            <span>Sewn with love</span>
            <span aria-hidden="true" className="text-saffron">·</span>
            <span lang="fa" dir="rtl" className="font-display text-sm text-saffron">با عشق دوخته شده</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children, last = false }) {
  // Phones: a tap-to-open section; tablets and computers: always open
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return (
    <details open={wide || undefined} className={`group/col border-b border-rose-200 sm:border-0 lg:px-6 ${last ? "" : "lg:border-r lg:border-rose-200"}`}>
      <summary
        onClick={(e) => { if (wide) e.preventDefault(); }}
        className="flex cursor-pointer list-none items-center justify-between py-4 sm:cursor-default sm:py-0 [&::-webkit-details-marker]:hidden"
      >
        <span>
          <h2 className="font-display text-[1.45rem] font-semibold leading-none text-ink">{title}</h2>
          <span aria-hidden="true" className="mt-3 hidden h-[2px] w-16 sm:flex"><span className="w-1/2 bg-rose-600" /><span className="w-1/2 bg-saffron/60" /></span>
        </span>
        <ChevronDown className="h-5 w-5 text-ink-muted transition-transform group-open/col:rotate-180 sm:hidden" aria-hidden="true" />
      </summary>
      <ul className="space-y-3.5 pb-5 text-[14.5px] sm:mt-6 sm:pb-0">{children}</ul>
    </details>
  );
}

function FooterLink({ to, children }) {
  return (
    <li>
      <Link to={to} className="group inline-flex items-center gap-2.5 text-ink-soft transition-colors hover:text-rose-600">
        <ChevronRight className="h-4 w-4 shrink-0 text-rose-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        {children}
      </Link>
    </li>
  );
}

// A line with an icon: a link (to / href) or plain text
function FooterInfo({ icon: Icon, to, href, children }) {
  const inner = (
    <>
      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rose-600" strokeWidth={1.6} aria-hidden="true" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </>
  );
  const cls = "flex items-start gap-3 text-ink-soft";
  if (to) return <li><Link to={to} className={`${cls} transition-colors hover:text-rose-600`}>{inner}</Link></li>;
  if (href) return <li><a href={href} className={`${cls} transition-colors hover:text-rose-600`}>{inner}</a></li>;
  return <li className={cls}>{inner}</li>;
}
