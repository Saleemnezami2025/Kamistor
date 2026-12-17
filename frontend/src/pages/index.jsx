import { useEffect } from "react";
import { API_URL } from "@/api/apiClient";
import Layout from "./Layout.jsx";

import Home from "./Home";


import Shop from "./Shop";

import ProductDetails from "./ProductDetails";

import Cart from "./Cart";

import Admin from "./Admin";

import Checkout from "./Checkout";

import OrderConfirmation from "./OrderConfirmation";

import TrackOrder from "./TrackOrder";

import Wishlist from "./Wishlist";

import AdminLogin from "./AdminLogin";

import ContactUs from "./ContactUs";

import SizeGuide from "./SizeGuide";

import Returns from "./Returns";

import FAQ from "./FAQ";

import AccountDashboard from "./AccountDashboard";

import CustomClothing from "./CustomClothing";

import Atelier from "./Atelier";
import Seller from "./Seller";
import Join from "./Join";
import Store from "./Store";
import Guides from "./Guides";
import ResetPassword from "./ResetPassword";
import FitPromise from "./FitPromise";
import Legal from "./Legal";

import { BrowserRouter as Router, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';

const PAGES = {
    
    Home: Home,
        Shop: Shop,
    
    ProductDetails: ProductDetails,
    
    Cart: Cart,
    
    Admin: Admin,
    
    Checkout: Checkout,
    
    OrderConfirmation: OrderConfirmation,
    
    TrackOrder: TrackOrder,
    
    Wishlist: Wishlist,
    
    AdminLogin: AdminLogin,
    
    ContactUs: ContactUs,
    
    SizeGuide: SizeGuide,
    
    Returns: Returns,
    
    FAQ: FAQ,
    
    AccountDashboard: AccountDashboard,
    
    CustomClothing: CustomClothing,
    
    Atelier: Atelier,

    Seller: Seller,

    Join: Join,

    Store: Store,

    Guides: Guides,

    ResetPassword: ResetPassword,

    FitPromise: FitPromise,

    Legal: Legal,

}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    // Clean addresses: /products/<slug>, /women, /men/kurtas, /shops/<slug>, /guides/<slug>
    const first = url.split('/')[1]?.toLowerCase();
    if (first === 'products') return 'ProductDetails';
    if (['shop', 'women', 'men', 'kids'].includes(first)) return 'Shop';
    if (first === 'shops') return 'Store';
    if (first === 'guides') return 'Guides';
    if (['privacy', 'terms', 'accessibility'].includes(first)) return 'Legal';

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    if (pageName) return pageName;
    // Not a page: a shop section added in Admin -> Categories (/accessories, /accessories/belts)
    if (first && !Object.keys(PAGES).some(page => page.toLowerCase() === first)) return 'Shop';
    return Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Home />} />
                
                
                <Route path="/Home" element={<Home />} />
                                <Route path="/Shop" element={<Shop />} />
                
                <Route path="/ProductDetails" element={<ProductDetails />} />
                
                <Route path="/Cart" element={<Cart />} />
                
                <Route path="/Admin" element={<Admin />} />
                
                <Route path="/Checkout" element={<Checkout />} />
                
                <Route path="/OrderConfirmation" element={<OrderConfirmation />} />
                
                <Route path="/TrackOrder" element={<TrackOrder />} />
                
                <Route path="/Wishlist" element={<Wishlist />} />
                
                <Route path="/AdminLogin" element={<AdminLogin />} />
                
                <Route path="/ContactUs" element={<ContactUs />} />
                
                <Route path="/SizeGuide" element={<SizeGuide />} />
                
                <Route path="/Returns" element={<Returns />} />
                
                <Route path="/FAQ" element={<FAQ />} />
                
                <Route path="/AccountDashboard" element={<AccountDashboard />} />
                
                <Route path="/CustomClothing" element={<CustomClothing />} />
                
                <Route path="/Atelier" element={<Atelier />} />

                <Route path="/Seller" element={<Seller />} />

                <Route path="/Join" element={<Join />} />

                <Route path="/Store" element={<Store />} />

                <Route path="/ResetPassword" element={<ResetPassword />} />

                <Route path="/FitPromise" element={<FitPromise />} />

                <Route path="/privacy" element={<Legal />} />
                <Route path="/terms" element={<Legal />} />
                <Route path="/accessibility" element={<Legal />} />

                {/* Clean addresses (old ?id= links keep working and forward here) */}
                <Route path="/products/:slug" element={<ProductDetails />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/:category/:subcategory?" element={<Shop />} />
                <Route path="/shops/:slug" element={<Store />} />
                <Route path="/guides" element={<Guides />} />
                <Route path="/guides/:slug" element={<Guides />} />

            </Routes>
        </Layout>
    );
}

// Opening a page from a link starts at the top of that page (like a normal website).
// Back/forward keep the browser's own position; links to #sections still jump to them.
function ScrollToTop() {
    const { pathname, hash } = useLocation();
    const navType = useNavigationType();
    useEffect(() => {
        if (navType === 'POP' || hash) return;
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, [pathname, hash, navType]);
    return null;
}

// Visitors & AI: tell the server which page was opened, and on the first page where the visitor
// came from (e.g. chatgpt.com). Skipped when the browser asks not to be tracked (Global Privacy Control).
let firstPage = true;
function VisitTracker() {
    const { pathname, search } = useLocation();
    useEffect(() => {
        if (navigator.globalPrivacyControl) return;
        const params = new URLSearchParams(search);
        const body = {
            path: pathname,
            referrer: firstPage ? document.referrer : '',
            utm: { source: params.get('utm_source'), medium: params.get('utm_medium'), campaign: params.get('utm_campaign') }
        };
        firstPage = false;
        const token = localStorage.getItem('token');
        fetch(`${API_URL}/visitors/track`, {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify(body)
        }).catch(() => {});
    }, [pathname]);
    return null;
}

export default function Pages() {
    return (
        <Router>
            <ScrollToTop />
            <VisitTracker />
            <PagesContent />
        </Router>
    );
}