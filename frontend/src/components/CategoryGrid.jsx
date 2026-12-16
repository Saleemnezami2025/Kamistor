import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Product } from "@/api/entities";

// "Shop by category": an editorial grid. One large feature tile and four smaller ones,
// natural photos (no tint), a light shade only behind the words, and a real item count.

function useCounts() {
  const [counts, setCounts] = useState({});
  useEffect(() => {
    let alive = true;
    Product.list()
      .then(list => {
        if (!alive) return;
        const c = {};
        for (const p of list || []) {
          c[p.category] = (c[p.category] || 0) + 1;
          if (p.subcategory) c[`${p.category}/${p.subcategory}`] = (c[`${p.category}/${p.subcategory}`] || 0) + 1;
        }
        setCounts(c);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return counts;
}

function Tile({ item, count, feature, className = "" }) {
  return (
    <Link
      to={item.to}
      className={`group relative block overflow-hidden rounded-2xl bg-rose-100 outline-none focus-visible:ring-4 focus-visible:ring-rose-600/40 ${className}`}
    >
      <img
        src={item.image}
        alt={item.alt}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
        style={{ objectPosition: item.focus || "center 18%" }}
      />
      {/* shade only where the words sit */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
      {/* thin frame that appears on hover */}
      <div aria-hidden="true" className="absolute inset-3 rounded-xl border border-white/0 transition-colors duration-500 group-hover:border-white/60" />

      <div className={`absolute inset-x-0 bottom-0 text-white ${feature ? "p-7 md:p-9" : "p-5 md:p-6"}`}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80">
          {item.eyebrow}{count ? ` · ${count} styles` : ""}
        </p>
        <h3 className={`mt-1.5 font-display leading-[1.05] ${feature ? "text-4xl md:text-5xl" : "text-2xl md:text-[1.7rem]"}`}>{item.name}</h3>
        {feature && item.blurb && <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/85">{item.blurb}</p>}
        <span className={`inline-flex items-center gap-2 text-sm font-semibold ${feature ? "mt-5" : "mt-3"}`}>
          <span className="relative">
            Shop now
            <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-white transition-transform duration-500 group-hover:scale-x-100" />
          </span>
          <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default function CategoryGrid({ feature, tiles, links }) {
  const counts = useCounts();
  const countOf = (item) => counts[item.countKey];

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:h-[640px] lg:grid-cols-4 lg:grid-rows-2">
        <Tile item={feature} count={countOf(feature)} feature className="col-span-2 aspect-[4/5] sm:aspect-[16/11] lg:row-span-2 lg:aspect-auto" />
        {tiles.map(t => (
          <Tile key={t.name} item={t} count={countOf(t)} className="aspect-[3/4] lg:aspect-auto" />
        ))}
      </div>

      {/* every sub-category, one click away */}
      <nav aria-label="All categories" className="mt-8 flex flex-wrap items-center justify-center gap-2">
        {links.map(l => (
          <Link
            key={l.label}
            to={l.to}
            className="rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-rose-600 hover:bg-rose-600 hover:text-white"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
