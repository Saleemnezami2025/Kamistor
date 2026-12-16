import React from "react";

// One round category photo with the gold ring (home page "Shop by category" + its admin preview)
export default function CategoryCircle({ image, alt = "", name, hint = "Shop now →" }) {
  return (
    <>
      <div className="relative mx-auto aspect-square w-full max-w-[176px]">
        {/* dotted outer ring - turns slowly on hover */}
        <svg aria-hidden="true" className="absolute -inset-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] transition-transform duration-1000 ease-out group-hover:rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="49" fill="none" stroke="#C9A253" strokeWidth="0.6" strokeDasharray="1.2 2.4" strokeLinecap="round" />
        </svg>
        {/* gold ring + photo */}
        <div className="h-full w-full rounded-full bg-gradient-to-br from-gold-light via-saffron to-gold p-[3px] shadow-[0_18px_35px_-20px_rgba(194,24,91,0.55)] transition-transform duration-500 group-hover:-translate-y-1">
          <div className="h-full w-full overflow-hidden rounded-full border-[3px] border-cream bg-rose-100">
            {image && (
              <img
                src={image}
                alt={alt}
                loading="lazy"
                width="360"
                height="360"
                className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.08]"
              />
            )}
          </div>
        </div>
      </div>
      {name && <h3 className="mt-4 text-[15px] font-semibold text-ink">{name}</h3>}
      {hint && <span className="mt-1 inline-block text-sm text-rose-600 transition-transform group-hover:translate-x-1">{hint}</span>}
    </>
  );
}
