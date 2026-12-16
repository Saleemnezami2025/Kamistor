import React, { createContext, useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Search, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

// Shared phone "app" bits: bag count and search, provided by Layout
export const AppChromeContext = createContext({ cartCount: 0, openSearch: () => {} });
export const useAppChrome = () => useContext(AppChromeContext);

export function useBack(fallback = "/") {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    // Go back inside the site when there is somewhere to go back to; otherwise to the fallback
    if (location.key !== "default" && window.history.length > 1) navigate(-1);
    else navigate(fallback);
  };
}

// Phone top bar for inner pages: back · title · search · bag
export function AppBar({ title, subtitle, fallback = "/", search = true, bag = true }) {
  const back = useBack(fallback);
  const { cartCount, openSearch } = useAppChrome();
  return (
    <header className="sticky top-0 z-40 grid h-14 grid-cols-[88px_1fr_88px] items-center border-b border-rose-100/70 bg-cream/95 px-2 backdrop-blur md:hidden">
      <button type="button" onClick={back} className="grid h-11 w-11 place-items-center text-ink" aria-label="Back">
        <ArrowLeft className="h-[22px] w-[22px]" strokeWidth={1.8} />
      </button>
      <div className="min-w-0 text-center">
        <p className="truncate font-display text-[21px] font-semibold leading-tight text-ink">{title}</p>
        {subtitle && <p className="text-[11px] text-ink-muted">{subtitle}</p>}
      </div>
      <div className="flex justify-end">
        {search && (
          <button type="button" onClick={openSearch} className="grid h-11 w-11 place-items-center text-ink" aria-label="Search">
            <Search className="h-[22px] w-[22px]" strokeWidth={1.7} />
          </button>
        )}
        {bag && (
          <Link to={createPageUrl("Cart")} className="relative grid h-11 w-11 place-items-center text-ink" aria-label={`Bag, ${cartCount} items`}>
            <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={1.7} aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute right-1 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold leading-none text-white" aria-hidden="true">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        )}
      </div>
    </header>
  );
}

// Bottom sheet for filters and sorting on phones
export function BottomSheet({ open, title, onClose, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-ink/45" onClick={onClose} aria-label="Close" />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-3xl bg-cream pb-[env(safe-area-inset-bottom)] shadow-[0_-20px_40px_-20px_rgba(74,13,38,0.5)]">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-rose-200" aria-hidden="true" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="text-sm font-semibold text-rose-600">Done</button>
        </div>
        <div className="overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-rose-100 px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}
