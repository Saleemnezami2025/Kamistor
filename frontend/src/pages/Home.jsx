import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { categoryUrl } from "@/utils/urls";
import { Product } from "@/api/entities";
import ProductCard from "../components/ProductCard";
import HeroSection, { pexels } from "../components/HeroSection";
import Seo from "../components/Seo";
import { Lantern, JaliPattern } from "../components/Ornaments";
import { SITE } from "@/config/site";
import { homeTiles } from "@/api/apiClient";
import CategoryCircle from "../components/CategoryCircle";
import { ALL_FAQS, faqJsonLd } from "@/content/faqs";
import useIsPhone from "@/hooks/useIsPhone";
import MobileHome from "../components/mobile/MobileHome";

// Category circles. Managed in Admin -> Homepage; these are shown if that list can't be loaded.
const tilePhoto = (id) => pexels(id, 360, 360);
const DEFAULT_TILES = [
  { id: "d1", name: "Women's Suits", link: "/women/suits", image: tilePhoto(20690521), alt: "Woman in a navy printed suit with a dupatta" },
  { id: "d2", name: "Party & Wedding", link: "/women/party-wedding", image: tilePhoto(31874446), alt: "Woman in a red embroidered party suit" },
  { id: "d3", name: "Evening Wear", link: "/women", image: tilePhoto(28213789), alt: "Woman in a black embroidered suit" },
  { id: "d4", name: "Men's Shalwar Kameez", link: "/men/shalwar-kameez", image: tilePhoto(9870336), alt: "Man in a white embroidered kurta" },
  { id: "d5", name: "Kids", link: "/kids", image: tilePhoto(15142195), alt: "Smiling girl in a festive silk outfit" },
  { id: "d6", name: "Made to Measure", link: "/CustomClothing", image: tilePhoto(14664890), alt: "Man in a black kurta with gold embroidery" }
];

const HOME_FAQ_IDS = ["where", "afghan", "custom", "free-shipping", "shipping-time", "returns"];
const HOME_FAQS = HOME_FAQ_IDS.map(id => ALL_FAQS.find(f => f.id === id)).filter(Boolean);

const PROCESS = [
  { title: "Choose", text: "Pick the garment, the fabric and the colour. The price updates as you go." },
  { title: "Measure", text: "Enter your measurements — our guide shows you how to take each one." },
  { title: "Made by hand", text: "A Kamistor tailor cuts and stitches it. You can see each stage as it happens." },
  { title: "Delivered", text: "Checked, pressed and shipped to your door with a tracking number." }
];


function SectionTitle({ script, title, action }) {
  return (
    <div className="relative text-center">
      {script && <p className="font-script text-3xl text-rose-600 md:text-4xl">{script}</p>}
      <div className="mt-1 flex items-center justify-center gap-5">
        <span className="h-px w-12 bg-gradient-to-r from-transparent to-saffron sm:w-24" aria-hidden="true" />
        <h2 className="font-display text-4xl font-medium text-ink md:text-5xl">{title}</h2>
        <span className="h-px w-12 bg-gradient-to-l from-transparent to-saffron sm:w-24" aria-hidden="true" />
      </div>
      {action && <div className="mt-3 sm:absolute sm:bottom-2 sm:right-0 sm:mt-0">{action}</div>}
    </div>
  );
}

export default function Home() {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tiles, setTiles] = useState(DEFAULT_TILES);
  const phone = useIsPhone();

  useEffect(() => {
    homeTiles.list().then(list => { if (Array.isArray(list) && list.length) setTiles(list); }).catch(() => {});
  }, []);

  useEffect(() => {
    Product.filter({ featured: true }, '-created_date', 10)
      .then(setFeaturedProducts)
      .catch(error => console.error('Error loading featured products:', error))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Seo
        title="Kamistor | Clothing Store in Sacramento — Women, Men, Kids & Made to Measure"
        description="Kamistor is a Sacramento, California clothing store for women, men and kids, with traditional Afghan and Pakistani wear and made-to-measure shalwar kameez. Free US shipping over $150."
        path="/"
        jsonLd={faqJsonLd(HOME_FAQS)}
      />

      {phone ? <MobileHome tiles={tiles} featured={featuredProducts} /> : <>
      <HeroSection />

      {/* Category portals */}
      <section aria-labelledby="portals-heading" className="container-x pt-16 md:pt-20">
        <h2 id="portals-heading" className="sr-only">Shop by category</h2>
        <ul className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-4 pt-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0 lg:grid-cols-6">

          {tiles.map((t) => (
            <li key={t.id} className="w-[38%] shrink-0 snap-start sm:w-auto">
              <Link to={t.link} className="group block text-center">
                <CategoryCircle image={t.image} alt={t.alt || t.name} name={t.name} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured products - only shown when there are some */}
      {(loading || featuredProducts.length > 0) && (
        <section aria-label="Featured products" className="container-x pt-20 md:pt-24">
          <SectionTitle
            script="Handpicked"
            title="Featured Products"
            action={<Link to={createPageUrl("Shop")} className="text-sm font-semibold text-ink hover:text-rose-600">View all →</Link>}
          />
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-5">
            {loading
              ? [...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="aspect-[4/5] rounded-md bg-rose-100" />
                    <div className="mt-3 h-4 w-3/4 bg-rose-100" />
                    <div className="mt-2 h-4 w-1/3 bg-rose-100" />
                  </div>
                ))
              : featuredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      )}

      {/* Promo trio */}
      <section aria-label="Collections" className="container-x grid gap-5 pt-20 md:grid-cols-3 md:pt-24">
        {/* Kids */}
        <Link to={categoryUrl("kids")} className="group relative flex min-h-[300px] overflow-hidden rounded-sm bg-night text-cream">
          {/* Kamistor's own photo (frontend/public/images/kids-collection.webp); the stock photo shows until it is added */}
          <img
            src="/images/kids-collection.webp"
            onError={(e) => { const fallback = pexels(35905389, 520, 640); if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback; }}
            alt=""
            loading="lazy"
            className="absolute inset-y-0 left-0 h-full w-1/2 object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-y-0 left-[38%] w-[20%] bg-gradient-to-r from-transparent to-night" aria-hidden="true" />
          <div className="relative ml-auto flex w-1/2 flex-col justify-center p-6">
            <p className="font-script text-3xl text-rose-200">Little ones</p>
            <h3 className="font-display text-3xl leading-tight">Kids Collection</h3>
            <p className="mt-2 text-xs text-cream/70">Comfortable · Colourful · Festive</p>
            <span className="mt-5 inline-flex w-fit rounded-full bg-saffron px-5 py-2 text-xs font-semibold text-night group-hover:bg-gold-light">Shop kids →</span>
          </div>
        </Link>

        {/* Eid */}
        <Link to={categoryUrl("women")} className="group relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-sm bg-gradient-to-b from-rose-100 to-blush px-6 text-center">
          <JaliPattern color="#C2185B" opacity={0.08} />
          <Lantern className="absolute left-6 top-0 h-28 w-12 transition-transform duration-700 group-hover:translate-y-1" />
          <Lantern className="absolute right-8 top-0 h-20 w-9 transition-transform duration-700 group-hover:translate-y-2" />
          <svg aria-hidden="true" className="absolute bottom-6 right-10 h-8 w-8 text-saffron" viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 3a9 9 0 1 0 6.5 15.2A7.5 7.5 0 0 1 14.5 3Z" /></svg>
          <p className="relative font-script text-4xl text-rose-600">Eid Mubarak</p>
          <h3 className="relative mt-1 font-display text-4xl font-medium leading-tight text-night">The Eid Collection</h3>
          <p className="relative mt-2 text-sm text-ink-soft">Embroidered suits, dupattas &amp; festive wear</p>
          <span className="relative mt-5 inline-flex rounded-full bg-rose-600 px-6 py-2.5 text-xs font-semibold text-white group-hover:bg-rose-700">Shop Eid →</span>
        </Link>

        {/* Made to measure */}
        <Link to={createPageUrl("CustomClothing")} className="group relative flex min-h-[300px] overflow-hidden rounded-sm bg-rose-900 text-cream">
          <img src="/images/made-to-measure-photo.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[center_20%] opacity-45 transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-r from-night via-night/80 to-transparent" aria-hidden="true" />
          <div className="relative flex flex-col justify-center p-7">
            <p className="font-script text-3xl text-rose-200">Tailored for you</p>
            <h3 className="font-display text-3xl leading-tight">Made to Measure</h3>
            <p className="mt-2 max-w-[220px] text-xs leading-relaxed text-cream/75">Your measurements, our tailors — follow every stitch online.</p>
            <ol className="mt-4 flex max-w-[220px] items-center gap-1.5" aria-hidden="true">
              {[1, 1, 0.5, 0].map((v, i) => (
                <li key={i} className={`h-1 flex-1 rounded-full ${v === 1 ? 'bg-saffron' : v ? 'bg-saffron/50 animate-pulse' : 'bg-cream/20'}`} />
              ))}
            </ol>
            <span className="mt-5 inline-flex w-fit rounded-full bg-cream px-5 py-2 text-xs font-semibold text-night group-hover:bg-saffron">Design yours →</span>
          </div>
        </Link>
      </section>

      {/* How made to measure works */}
      <section aria-labelledby="mtm-heading" className="container-x grid gap-12 pt-20 md:pt-28 lg:grid-cols-2 lg:gap-16">
        {/* h-fit + self-center: size the frame to the photo, not to the taller text column beside it */}
        <div className="relative mx-auto h-fit w-full max-w-[520px] self-center">
          {/* thin gold frame offset behind the photo */}
          <div aria-hidden="true" className="absolute -bottom-4 -right-4 left-4 top-4 rounded-md border border-saffron/70" />
          <div className="relative aspect-[1147/1371] overflow-hidden rounded-md bg-night shadow-[0_24px_50px_-28px_rgba(74,13,38,0.45)]">
            <img
              src="/images/made-to-measure-tall.webp"
              srcSet="/images/made-to-measure-tall-600.webp 600w, /images/made-to-measure-tall.webp 1147w"
              sizes="(min-width: 1024px) 520px, 100vw"
              alt="Tailor measuring a man in a grey shalwar kameez and embroidered Afghan waistcoat, with three made-to-measure Afghan menswear looks — Kamistor made to measure"
              loading="lazy"
              width="1147"
              height="1371"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <p className="font-script text-4xl text-rose-600">Made to measure</p>
          <h2 id="mtm-heading" className="mt-1 font-display text-5xl font-medium leading-[1.02] text-ink md:text-6xl">
            Your measurements. Our tailors.
          </h2>
          <p className="mt-5 max-w-lg leading-relaxed text-ink-soft">
            Shalwar kameez and traditional menswear, cut to fit you rather than a size chart. Most garments are ready
            in 14–21 days, and you can follow yours through every stage.
          </p>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-sm bg-rose-100 sm:grid-cols-2">
            {PROCESS.map((step, i) => (
              <li key={step.title} className="bg-cream p-5">
                <span className="font-display text-2xl text-[#8A6A2A] tabular-nums">0{i + 1}</span>
                <h3 className="mt-1 font-display text-2xl text-ink">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
          <Link to={createPageUrl("CustomClothing")} className="mt-8 inline-flex w-fit rounded-full bg-rose-600 px-8 py-3.5 text-sm font-semibold text-white shadow-[0_14px_30px_-12px_rgba(194,24,91,0.6)] hover:bg-rose-700">
            Start a made-to-measure order
          </Link>
        </div>
      </section>

      </>}

      {/* Answers - plain, quotable facts for search and AI answer engines */}
      <section aria-labelledby="faq-heading" className="container-x grid gap-14 pt-20 max-md:gap-8 max-md:pt-10 md:pt-28 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <img src="/images/kamistor-mark.png" alt="" className="h-14 w-auto" />
          <p className="mt-4 font-script text-3xl text-rose-600">From Sacramento</p>
          <h2 id="faq-heading" className="font-display text-4xl leading-tight md:text-5xl">Good to know</h2>
          <p className="mt-5 max-w-sm leading-relaxed text-ink-soft">
            Kamistor is based in {SITE.address.locality}, California, and delivers across the greater Sacramento area —
            {' '}{SITE.serviceAreas.slice(1, 8).join(', ')} and beyond — as well as nationwide and worldwide.
          </p>
          <Link to={createPageUrl("FAQ")} className="mt-6 inline-block text-sm font-semibold text-rose-600 hover:text-rose-700">All questions →</Link>
        </div>
        <div className="divide-y divide-rose-100 border-y border-rose-100">
          {HOME_FAQS.map(faq => (
            <details key={faq.id} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6">
                <h3 className="font-display text-2xl leading-snug">{faq.question}</h3>
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rose-200 text-rose-600 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
