import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { categoryUrl } from "@/utils/urls";
import { POLICIES } from "@/config/site";

export const unsplash = (id, w, h) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}${h ? `&h=${h}` : ''}&q=80`;

// Pexels (free commercial licence). Replace with Kamistor's own photography when available.
export const pexels = (id, w, h) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}${h ? `&h=${h}&fit=crop` : ''}`;

const delay = (s) => ({ animationDelay: `${s}s` });

// Full-bleed hero: Kamistor's own campaign image across the whole width, copy on the soft left side.
export default function HeroSection() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-blush text-ink">
      <div className="relative md:h-[clamp(670px,calc(40vw+150px),890px)]">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/hero-kamistor-mobile.webp" type="image/webp" />
          <source srcSet="/images/hero-kamistor-1200.webp 1200w, /images/hero-kamistor-1860.webp 1860w" sizes="100vw" type="image/webp" />
          <img
            src="/images/hero-kamistor-1860.jpg"
            alt="Woman in a pink embroidered suit and dupatta in a courtyard with lanterns and bougainvillea"
            width="1859"
            height="734"
            fetchpriority="high"
            decoding="async"
            className="block aspect-[720/645] w-full object-cover md:absolute md:inset-0 md:aspect-auto md:h-full md:object-[72%_center]"
          />
        </picture>

        {/* Soft wash so the copy reads over the lanterns and flowers (desktop only) */}
        <div aria-hidden="true" className="absolute inset-0 hidden bg-gradient-to-r from-cream/95 via-cream/70 to-transparent md:block md:w-[68%] lg:w-[58%]" />

        <div className="relative md:absolute md:inset-0">
          <div className="container-x flex h-full items-center py-10 md:py-0">
            <div className="max-w-xl">
              <p className="font-script text-4xl text-rose-600 animate-rise md:text-5xl" style={delay(0.05)}>Eid &amp; Nowruz</p>
              <h1
                id="hero-heading"
                className="mt-2 font-display text-[3rem] font-medium leading-[0.98] tracking-[-0.01em] sm:text-6xl xl:text-[5rem] animate-rise"
                style={delay(0.12)}
              >
                <span className="sr-only">Kamistor — Afghan, Pakistani &amp; Indian clothing store in Sacramento. </span>
                Dressed for every <em className="font-normal text-rose-600">celebration</em>
              </h1>
              <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-ink-soft animate-rise" style={delay(0.2)}>
                Embroidered suits, dupattas and festive wear for women, men and kids — and shalwar kameez
                made to your measurements. From Sacramento to your door.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3 animate-rise" style={delay(0.28)}>
                <Link
                  to={categoryUrl("women")}
                  className="inline-flex items-center justify-center rounded-full bg-rose-600 px-8 py-3.5 text-sm font-semibold tracking-wide text-white shadow-[0_14px_30px_-12px_rgba(194,24,91,0.6)] transition-colors hover:bg-rose-700"
                >
                  Shop the collection
                </Link>
                <Link
                  to={createPageUrl("CustomClothing")}
                  className="inline-flex items-center justify-center rounded-full border border-ink/20 bg-white/70 px-7 py-3.5 text-sm font-semibold tracking-wide backdrop-blur-sm transition-colors hover:border-rose-600 hover:text-rose-600"
                >
                  Made to measure
                </Link>
              </div>
              <p className="mt-6 text-xs font-medium text-ink-muted animate-rise" style={delay(0.36)}>
                Free US delivery over ${POLICIES.freeShippingThreshold} · {POLICIES.returnDays}-day returns
              </p>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
