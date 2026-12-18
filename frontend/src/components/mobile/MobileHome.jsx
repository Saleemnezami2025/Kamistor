import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Truck, RotateCcw, ShieldCheck, ChevronRight } from "lucide-react";
import { createPageUrl } from "@/utils";
import { categoryUrl } from "@/utils/urls";
import { Product } from "@/api/entities";
import { POLICIES } from "@/config/site";
import { pexels } from "../HeroSection";
import AppTile from "./AppTile";

// Phone-only home screen (the "app" layout). Tablets and computers use the normal home page.

const SLIDES = [
  {
    eyebrow: "EID & NOWRUZ",
    title: "Dressed for every celebration",
    cta: "Shop now",
    to: categoryUrl("women"),
    image: "/images/hero-kamistor-mobile.webp",
    alt: "Woman in a pink embroidered suit and dupatta in a courtyard with lanterns",
    position: "70% center"
  },
  {
    eyebrow: "THE WEDDING EDIT",
    title: "Party & wedding suits",
    cta: "Shop now",
    to: categoryUrl("women", "party-wedding"),
    image: pexels(31874446, 480, 520),
    alt: "Woman in a red embroidered party suit",
    position: "center top"
  },
  {
    eyebrow: "MADE TO MEASURE",
    title: "Your measurements. Our tailors.",
    cta: "Start your order",
    to: createPageUrl("CustomClothing"),
    image: "/images/made-to-measure-photo.webp",
    alt: "Tailor measuring a man in a grey shalwar kameez and embroidered waistcoat",
    position: "center 20%"
  },
  {
    eyebrow: "LITTLE ONES",
    title: "The kids collection",
    cta: "Shop kids",
    to: categoryUrl("kids"),
    image: "/images/kids-collection.webp",
    alt: "Children in festive traditional outfits",
    position: "center"
  }
];

const OCCASIONS = [
  { name: "Wedding & party", to: categoryUrl("women", "party-wedding"), image: pexels(31874446, 360, 420) },
  { name: "Women's suits", to: categoryUrl("women", "suits"), image: pexels(20690521, 360, 420) },
  { name: "Men's shalwar kameez", to: categoryUrl("men", "shalwar-kameez"), image: pexels(9870336, 360, 420) },
  { name: "Kids", to: categoryUrl("kids"), image: pexels(15142195, 360, 420) }
];

export default function MobileHome({ tiles, featured = [] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [newest, setNewest] = useState(null);

  useEffect(() => {
    Product.list()
      .then(list => {
        const rows = (list || [])
          .filter(p => p.is_active !== false)
          .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
          .slice(0, 10);
        setNewest(rows);
      })
      .catch(() => setNewest([]));
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const term = q.trim();
    if (term) navigate(createPageUrl(`Shop?search=${encodeURIComponent(term)}`));
  };

  return (
    <div className="pb-4">
      <h1 className="sr-only">Kamistor — Afghan, Pakistani &amp; Indian clothing store in Sacramento for women, men and kids</h1>

      {/* Search */}
      <form onSubmit={submit} role="search" className="px-4 pb-1 pt-2">
        <label className="flex h-[46px] items-center gap-2.5 rounded-full border border-rose-200 bg-white px-4 focus-within:border-rose-400">
          <Search className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
          <span className="sr-only">Search Kamistor</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search suits, shalwar kameez, Afghan dresses…"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </label>
      </form>

      {/* 1. Slideshow */}
      <Slideshow />

      {/* 2. Categories */}
      <section aria-labelledby="m-cats" className="pt-3">
        <h2 id="m-cats" className="sr-only">Shop by category</h2>
        <ul className="flex gap-3.5 overflow-x-auto px-4 pb-1.5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tiles.map(t => (
            <li key={t.id} className="w-[72px] shrink-0">
              <Link to={t.link} className="flex flex-col items-center gap-1.5 active:scale-95">
                <img
                  src={t.image}
                  alt=""
                  loading="lazy"
                  className="h-16 w-16 rounded-full border-2 border-saffron object-cover object-top p-[2px]"
                />
                <span className="line-clamp-2 text-center text-[12px] font-semibold leading-tight text-ink">{t.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. New arrivals */}
      <ProductRow title="New arrivals" products={newest} to={createPageUrl("Shop")} />

      {/* Featured, when the shop has picked some */}
      {featured.length > 0 && <ProductRow title="Handpicked for you" products={featured} to={createPageUrl("Shop")} />}

      {/* 4. Shop by occasion */}
      <section aria-labelledby="m-occasion" className="px-4 pt-6">
        <p className="font-display text-[17px] italic text-rose-600">Find your moment</p>
        <h2 id="m-occasion" className="mb-3.5 mt-0.5 font-display text-[28px] font-semibold leading-none text-ink">Shop by occasion</h2>
        <ul className="grid grid-cols-2 gap-3">
          {OCCASIONS.map(o => (
            <li key={o.name}>
              <Link to={o.to} className="relative block h-[168px] overflow-hidden rounded-2xl bg-blush active:scale-[0.98]">
                <img src={o.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-night/90" />
                <span className="absolute inset-x-3 bottom-2.5 font-display text-xl font-semibold leading-[1.05] text-cream">{o.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Made to measure */}
      <div className="px-4 pt-4">
        <Link to={createPageUrl("CustomClothing")} className="flex h-[140px] overflow-hidden rounded-[18px] bg-night text-cream active:scale-[0.99]">
          <span className="flex flex-1 flex-col justify-center gap-1.5 py-4 pl-[18px] pr-2">
            <span className="text-[10px] font-bold tracking-[0.24em] text-saffron">MADE TO MEASURE</span>
            <span className="font-display text-[22px] leading-[1.05]">Your measurements. Our tailors.</span>
            <span className="text-xs font-bold text-rose-200">Start your order →</span>
          </span>
          <img
            src="/images/made-to-measure-photo.webp"
            alt="Tailor measuring a man in shalwar kameez and waistcoat"
            loading="lazy"
            className="h-full w-32 object-cover object-[center_20%]"
          />
        </Link>
      </div>

      {/* 6. Promises */}
      <ul className="mx-4 mt-4 grid grid-cols-3 rounded-2xl border border-rose-100 bg-white px-1.5 py-3.5">
        {[
          { icon: Truck, title: "Free shipping", text: `US orders $${POLICIES.freeShippingThreshold}+` },
          { icon: RotateCcw, title: "Easy returns", text: `${POLICIES.returnDays} days` },
          { icon: ShieldCheck, title: "Secure checkout", text: "Encrypted" }
        ].map(({ icon: Icon, title, text }, i) => (
          <li key={title} className={`flex flex-col items-center gap-1 text-center ${i === 1 ? "border-x border-rose-100" : ""}`}>
            <Icon className="h-[22px] w-[22px] text-rose-600" strokeWidth={1.6} aria-hidden="true" />
            <span className="text-[11px] font-bold text-ink">{title}</span>
            <span className="text-[10px] text-ink-muted">{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Slideshow() {
  const ref = useRef(null);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);

  // Advance every 5 seconds, unless the shopper is touching it or prefers less motion
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const id = setInterval(() => {
      const el = ref.current;
      if (!el || paused.current || document.hidden) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % SLIDES.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const go = (i) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <section aria-roledescription="carousel" aria-label="Collections" className="pt-3">
      <div
        ref={ref}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== index) setIndex(i);
        }}
        onTouchStart={() => { paused.current = true; }}
        onTouchEnd={() => { setTimeout(() => { paused.current = false; }, 4000); }}
      >
        {SLIDES.map((s, i) => (
          <div key={s.title} className="w-full shrink-0 snap-center px-4" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`}>
            <Link to={s.to} className="relative block h-[196px] overflow-hidden rounded-[20px] bg-night">
              <img
                src={s.image}
                alt={s.alt}
                loading={i === 0 ? "eager" : "lazy"}
                fetchpriority={i === 0 ? "high" : undefined}
                className="absolute inset-y-0 right-0 h-full w-[58%] object-cover"
                style={{ objectPosition: s.position }}
              />
              <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#4A0D26_42%,rgba(74,13,38,0)_78%)]" />
              <span className="relative flex w-[205px] flex-col gap-2 px-5 py-[22px]">
                <span className="text-[10px] font-bold tracking-[0.24em] text-saffron">{s.eyebrow}</span>
                <span className="font-display text-[27px] leading-[1.05] text-cream">{s.title}</span>
                <span className="mt-1 inline-flex items-center gap-1 self-start rounded-full bg-rose-600 px-4 py-[9px] text-[13px] font-bold text-white">
                  {s.cta} <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </span>
            </Link>
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-1.5 pt-2.5">
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show slide ${i + 1}: ${s.title}`}
            aria-current={i === index ? "true" : undefined}
            className="grid h-6 place-items-center px-0.5"
          >
            <span className={`block h-1.5 rounded-full transition-all ${i === index ? "w-[18px] bg-rose-600" : "w-1.5 bg-rose-200"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

function ProductRow({ title, products, to }) {
  if (Array.isArray(products) && products.length === 0) return null;
  return (
    <section aria-label={title} className="pt-4">
      <div className="flex items-baseline justify-between px-4 pb-2.5">
        <h2 className="font-display text-[26px] font-semibold text-ink">{title}</h2>
        <Link to={to} className="text-[13px] font-bold text-rose-600">See all</Link>
      </div>
      <ul className="flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {products === null
          ? [...Array(4)].map((_, i) => (
              <li key={i} className="w-[148px] shrink-0 animate-pulse">
                <div className="h-[196px] rounded-[14px] bg-rose-100" />
                <div className="mt-2 h-3.5 w-3/4 rounded bg-rose-100" />
                <div className="mt-1.5 h-3.5 w-1/3 rounded bg-rose-100" />
              </li>
            ))
          : products.map(p => (
              <li key={p.id} className="w-[148px] shrink-0">
                <AppTile product={p} />
              </li>
            ))}
      </ul>
    </section>
  );
}
