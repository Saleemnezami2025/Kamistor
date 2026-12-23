import React from "react";
import { saleInfo } from "@/lib/salePrice";
import { Link } from "react-router-dom";
import { productUrl } from "@/utils/urls";

// Light product tile for phone rows: photo, name, price. (No per-tile account calls.)
export default function AppTile({ product }) {
  const price = Number(product.price || 0).toFixed(2);
  const sale = saleInfo(product);
  const was = sale ? sale.was : null;
  const soldOut = Number(product.stock) === 0;
  return (
    <Link to={productUrl(product)} className="flex min-w-0 flex-col gap-1.5 active:scale-[0.98]">
      <span className="relative block aspect-[3/4] overflow-hidden rounded-[14px] bg-blush">
        <img
          src={product.images?.[0] || "https://images.unsplash.com/photo-1571945153237-4929e783af4a?auto=format&fit=crop&q=80&w=400"}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover object-top"
        />
        {(sale || soldOut) && (
          <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${soldOut ? "bg-ink/80 text-white" : "bg-rose-600 text-white"}`}>
            {soldOut ? "Sold out" : `-${sale.percent}%`}
          </span>
        )}
      </span>
      <span className="truncate text-[13px] font-medium leading-tight text-ink">{product.name}</span>
      <span className="flex items-baseline gap-1.5">
        <span className="font-display text-[17px] font-semibold text-rose-600">${price}</span>
        {was && <span className="text-[11px] text-ink-muted line-through">${was}</span>}
      </span>
    </Link>
  );
}
