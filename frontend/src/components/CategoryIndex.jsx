import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Product } from "@/api/entities";
import { JaliPattern } from "./Ornaments";

// "Shop by category" as a collection index on a dark stage:
// a large serif list (English + Dari, Dari numerals) on the left; pointing at a line opens it
// and a framed photo on the right changes with a curtain-wipe reveal. On phones each line
// carries its own photo.

const DARI_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const dari = (n) => String(n).padStart(2, "0").replace(/\d/g, d => DARI_DIGITS[d]);

function useCounts() {
  const [counts, setCounts] = useState({});
  useEffect(() => {
    let alive = true;
    Product.list().then(list => {
      if (!alive) return;
      const c = {};
      for (const p of list || []) {
        c[p.category] = (c[p.category] || 0) + 1;
        if (p.subcategory) c[`${p.category}/${p.subcategory}`] = (c[`${p.category}/${p.subcategory}`] || 0) + 1;
      }
      setCounts(c);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return counts;
}

export default function CategoryIndex({ items, headingId }) {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState(null);
  const counts = useCounts();
  const timer = useRef(null);

  // a short delay stops the photo flickering when the pointer sweeps across several lines
  const open = (i) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setActive(cur => {
        if (cur !== i) setPrevious(cur);
        return i;
      });
    }, 70);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const current = items[active];

  return (
    <div className="relative isolate overflow-hidden bg-night text-cream">
      <JaliPattern opacity={0.07} />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-1/3 h-[520px] w-[520px] rounded-full bg-rose-700/25 blur-[120px]" />

      <div className="container-x relative py-20 md:py-28">
        {/* heading */}
        <div className="flex flex-col gap-6 border-b border-saffron/25 pb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-saffron">
              <span className="h-px w-10 bg-saffron/70" aria-hidden="true" />
              The collections
              <span lang="fa" dir="rtl" className="font-normal normal-case tracking-normal text-saffron/80">مجموعه‌ها</span>
            </p>
            <h2 id={headingId} className="mt-4 font-display text-5xl leading-[0.95] md:text-7xl">
              Shop by <em className="font-normal italic text-rose-300">category</em>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-cream/70">
            Traditional Afghan and Pakistani wear for women, men and children — ready to wear, or stitched to your measurements in Sacramento.
          </p>
        </div>

        <div className="mt-6 grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* the index */}
          <ol className="lg:col-span-7">
            {items.map((item, i) => {
              const isOpen = i === active;
              const count = counts[item.countKey];
              return (
                <li
                  key={item.name}
                  onMouseEnter={() => open(i)}
                  onFocus={() => open(i)}
                  className="group relative border-b border-cream/10"
                >
                  <Link to={item.to} className="flex items-center gap-4 py-5 outline-none focus-visible:bg-cream/5 md:gap-7 md:py-6">
                    <span aria-hidden="true" lang="fa" className={`w-8 shrink-0 font-display text-lg transition-colors duration-500 md:w-10 md:text-xl ${isOpen ? "text-saffron" : "text-saffron/80 lg:text-cream/35"}`}>
                      {dari(i + 1)}
                    </span>

                    {/* phone: each line carries its own photo */}
                    <img src={item.thumb} alt="" loading="lazy" className="h-20 w-16 shrink-0 rounded-md object-cover lg:hidden" style={{ objectPosition: item.focus || "center 20%" }} />

                    <span className="min-w-0 flex-1">
                      <span className={`block font-display text-[1.75rem] leading-[1.05] transition-all duration-500 ease-out sm:text-4xl xl:text-[3.25rem] ${isOpen ? "text-cream lg:translate-x-3" : "text-cream lg:text-cream/40"}`}>
                        {item.name}
                      </span>
                      <span className={`mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm transition-all duration-500 ${isOpen ? "lg:translate-x-3" : ""}`}>
                        <span lang="fa" dir="rtl" className={isOpen ? "text-saffron" : "text-saffron/90 lg:text-cream/40"}>{item.dari}</span>
                        {count ? <span className="text-xs uppercase tracking-[0.2em] text-cream/45">{count} styles</span> : null}
                      </span>
                    </span>

                    <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-all duration-500 md:h-12 md:w-12 ${isOpen ? "border-cream/30 text-cream lg:-rotate-45 lg:border-rose-600 lg:bg-rose-600 lg:text-white" : "border-cream/30 text-cream lg:border-cream/20 lg:text-cream/50"}`}>
                      <ArrowRight className="h-5 w-5" />
                    </span>
                  </Link>

                  {/* the gold line that draws under the open line */}
                  <span aria-hidden="true" className={`absolute -bottom-px left-0 h-px origin-left bg-gradient-to-r from-saffron via-saffron to-transparent transition-transform duration-700 ease-out ${isOpen ? "scale-x-100" : "scale-x-0"}`} style={{ width: "100%" }} />

                  {/* quick links open under the line (desktop) */}
                  {item.links?.length > 0 && (
                    <div className={`hidden overflow-hidden transition-[max-height,opacity] duration-500 lg:block ${isOpen ? "max-h-24 opacity-100" : "invisible max-h-0 opacity-0"}`}>
                      <div className="flex flex-wrap gap-2 pb-6 pl-[4.25rem] md:pl-[5.25rem]">
                        {item.links.map(l => (
                          <Link key={l.label} to={l.to} className="rounded-full border border-cream/20 px-3.5 py-1.5 text-xs font-medium text-cream/85 transition-colors hover:border-saffron hover:bg-saffron hover:text-night">
                            {l.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {/* the stage (desktop) */}
          <div className="hidden lg:col-span-5 lg:block">
            <div className="sticky top-28">
              <div className="relative">
                {/* offset gold frame behind the photo */}
                <div aria-hidden="true" className="absolute -right-4 -top-4 bottom-4 left-4 rounded-t-[200px] rounded-b-md border border-saffron/50" />
                <div className="relative aspect-[4/5] overflow-hidden rounded-t-[200px] rounded-b-md bg-rose-900">
                  {items.map((item, i) => {
                    const shown = i === active;
                    const under = i === previous;
                    return (
                      <img
                        key={item.name}
                        src={item.image}
                        alt={shown ? item.alt : ""}
                        aria-hidden={!shown}
                        loading={i === 0 ? "eager" : "lazy"}
                        className="absolute inset-0 h-full w-full object-cover transition-[clip-path,transform] duration-[1100ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
                        style={{
                          objectPosition: item.focus || "center 20%",
                          zIndex: shown ? 2 : under ? 1 : 0,
                          clipPath: shown || under ? "inset(0 0 0 0)" : "inset(100% 0 0 0)",
                          transform: shown ? "scale(1)" : "scale(1.12)"
                        }}
                      />
                    );
                  })}
                  <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-10 h-1/3 bg-gradient-to-t from-night/70 to-transparent" />
                  <p className="absolute bottom-5 left-6 right-6 z-10 flex items-end justify-between text-cream">
                    <span className="font-display text-2xl">{current.name}</span>
                    <span lang="fa" className="font-display text-4xl text-saffron/90">{dari(active + 1)}</span>
                  </p>
                </div>
              </div>
              <p className="mt-6 text-sm leading-relaxed text-cream/65">{current.blurb}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
