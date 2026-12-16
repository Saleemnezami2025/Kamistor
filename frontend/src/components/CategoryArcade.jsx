import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

// "Shop by category" as a row of arched windows (the mihrab arch from Afghan and Mughal
// architecture). Pointing at an arch opens it wide to show the collection; the others
// narrow and show their names vertically. On phones the arches become a swipeable row.

// Elliptical arch: the curve keeps its proportion whether the panel is narrow or wide
const ARCH = { borderRadius: "50% 50% 18px 18px / 20% 20% 18px 18px" };

export default function CategoryArcade({ items }) {
  const [active, setActive] = useState(0);

  return (
    <ul
      className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:h-[540px] md:snap-none md:overflow-visible md:px-0 lg:gap-4 [&::-webkit-scrollbar]:hidden"
      aria-label="Shop by category"
    >
      {items.map((item, i) => {
        const open = i === active;
        return (
          <li
            key={item.name}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            className={`group relative h-[460px] w-[78%] shrink-0 snap-center overflow-hidden bg-night shadow-[0_30px_60px_-35px_rgba(74,13,38,0.8)] transition-[flex-grow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[46%] md:h-full md:w-auto md:min-w-0 md:shrink ${open ? "md:grow-[5]" : "md:grow"}`}
            style={ARCH}
          >
            {/* photo */}
            <img
              src={item.image}
              alt=""
              loading="lazy"
              width="800"
              height="1100"
              className={`absolute inset-0 h-full w-full object-cover transition-[transform,filter] duration-[900ms] ease-out ${open ? "md:scale-100" : "md:scale-110 md:saturate-[0.65]"}`}
              style={{ objectPosition: item.focus || "center 20%" }}
            />
            {/* shading so text always reads */}
            <div aria-hidden="true" className={`absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent transition-opacity duration-700 ${open ? "opacity-95" : "opacity-95 md:opacity-100"}`} />
            <div aria-hidden="true" className={`absolute inset-0 bg-night/45 transition-opacity duration-700 ${open ? "opacity-0" : "opacity-0 md:opacity-100"}`} />

            {/* inner gold arch */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-2.5 border border-saffron/60 lg:inset-3" style={ARCH} />

            {/* the whole arch links to the collection */}
            <Link to={item.to} className="absolute inset-0 z-10 outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-saffron" style={ARCH} aria-label={`${item.name} — ${item.blurb}`} />

            {/* number at the top of the arch */}
            <span aria-hidden="true" className="absolute left-1/2 top-[11%] -translate-x-1/2 font-display text-lg tracking-[0.2em] text-saffron">
              {String(i + 1).padStart(2, "0")}
            </span>

            {/* closed arch (desktop): name runs up the panel */}
            <span
              aria-hidden="true"
              className={`absolute bottom-10 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-display text-2xl text-cream transition-opacity duration-500 [writing-mode:vertical-rl] md:block lg:text-[1.7rem] ${open ? "opacity-0" : "opacity-100 delay-200"}`}
              style={{ transform: "translateX(-50%) rotate(180deg)" }}
            >
              {item.name}
            </span>

            {/* open arch: the collection */}
            <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 p-6 text-cream transition-all duration-500 md:p-8 ${open ? "translate-y-0 opacity-100 delay-200" : "md:pointer-events-none md:invisible md:translate-y-4 md:opacity-0"}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-saffron">{item.eyebrow}</p>
              <h3 className="mt-2 font-display text-3xl leading-[1.05] lg:text-[2.6rem]">{item.name}</h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-cream/80">{item.blurb}</p>
              {item.links?.length > 0 && (
                <div className="pointer-events-auto relative z-20 mt-4 flex flex-wrap gap-2">
                  {item.links.map(l => (
                    <Link key={l.label} to={l.to} className="rounded-full border border-cream/30 bg-cream/10 px-3 py-1.5 text-xs font-medium text-cream backdrop-blur-sm transition-colors hover:border-saffron hover:bg-saffron hover:text-night">
                      {l.label}
                    </Link>
                  ))}
                </div>
              )}
              <span aria-hidden="true" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cream">
                {item.cta || "Shop the collection"}
                <span className="grid h-8 w-8 place-items-center rounded-full bg-rose-600 transition-transform duration-300 group-hover:translate-x-1">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
