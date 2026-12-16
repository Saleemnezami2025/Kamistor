import React, { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { shopUrl } from "@/utils/urls";
import { MapPin, Loader2 } from "lucide-react";
import { vendors } from "@/api/apiClient";
import { Product } from "@/api/entities";
import { createPageUrl } from "@/utils";
import ProductCard from "../components/ProductCard";
import Seo from "../components/Seo";

// A marketplace seller's shop page: /shops/<slug> (old /Store?shop=<slug> still works)
export default function Store() {
  const params = useParams();
  const slug = params.slug || new URLSearchParams(useLocation().search).get("shop") || "";
  const [shop, setShop] = useState(null);
  const [items, setItems] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setShop(null);
    setItems(null);
    setMissing(false);
    vendors.store(slug).then(setShop).catch(() => setMissing(true));
    Product.filter({ vendor_slug: slug }).then(setItems).catch(() => setItems([]));
  }, [slug]);

  if (missing) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="font-display text-4xl">Shop not found</h1>
        <Link to={createPageUrl("Shop")} className="btn-ink mt-6 inline-flex">Browse all clothing</Link>
      </div>
    );
  }
  if (!shop) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;

  return (
    <div className="bg-cream">
      <Seo
        title={`${shop.store_name} on Kamistor`}
        description={shop.description?.slice(0, 155) || `Shop ${shop.store_name} on Kamistor — Afghan and South Asian clothing delivered across the US.`}
        path={shopUrl(shop.slug)}
      />
      <header className="container-x flex flex-col gap-6 border-b border-ink/10 pb-10 pt-14 sm:flex-row sm:items-center md:pt-20">
        {shop.logo ? (
          <img src={shop.logo} alt="" className="h-24 w-24 shrink-0 rounded-full border border-ink/10 object-cover" />
        ) : (
          <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white font-display text-4xl text-rose-700">{shop.store_name.slice(0, 1)}</span>
        )}
        <div>
          <p className="eyebrow">Sold on Kamistor</p>
          <h1 className="mt-2 font-display text-5xl">{shop.store_name}</h1>
          {shop.location && <p className="mt-2 flex items-center gap-1.5 text-ink-soft"><MapPin className="h-4 w-4" aria-hidden="true" /> {shop.location}</p>}
          {shop.description && <p className="mt-3 max-w-2xl text-ink-soft">{shop.description}</p>}
          {shop.seller_disclosure && (
            <p className="mt-3 text-sm text-ink-muted">
              Seller: {[shop.seller_disclosure.owner, shop.seller_disclosure.address, shop.seller_disclosure.phone, shop.seller_disclosure.email].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </header>
      <section className="container-x py-12" aria-label={`Products from ${shop.store_name}`}>
        {!items ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
        ) : items.length === 0 ? (
          <p className="py-16 text-center text-ink-muted">No products yet — check back soon.</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
            {items.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
