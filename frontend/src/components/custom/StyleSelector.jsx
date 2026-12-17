import React from "react";
import { Check } from "lucide-react";

// Step 1 of the made-to-measure flow: pick a garment — Kamistor's own or a tailor's approved design.
export default function StyleSelector({ selectedId, onSelect, products, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[0, 1, 2].map(i => (
          <div key={i} className="animate-pulse">
            <div className="aspect-[4/5] bg-cream-deep" />
            <div className="h-4 bg-cream-deep mt-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="border border-ink/10 bg-white px-6 py-12 text-center">
        <p className="font-display text-2xl text-ink">The workroom is fully booked</p>
        <p className="mt-2 text-sm text-ink-muted max-w-md mx-auto">
          We aren't taking new made-to-measure orders online at the moment. Contact us and we'll let you know when places open up.
        </p>
      </div>
    );
  }

  return (
    <fieldset>
      <legend className="sr-only">Choose a garment</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
        {products.map((product) => {
          const isSelected = selectedId === product.id;
          return (
            <button
              key={product.id}
              type="button"
              onClick={() => onSelect(product)}
              aria-pressed={isSelected}
              className="group text-left focus-visible:outline-offset-4"
            >
              <div className={`relative aspect-[4/5] overflow-hidden bg-cream-deep transition-shadow ${isSelected ? 'ring-2 ring-ink ring-offset-4 ring-offset-cream' : ''}`}>
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-display text-3xl text-ink-muted">{product.name}</div>
                )}
                {product.images?.length > 1 && (
                  <span className="absolute bottom-3 left-3 bg-ink/75 px-2 py-0.5 text-[11px] font-semibold text-cream">{product.images.length} photos</span>
                )}
                {isSelected && (
                  <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-baseline justify-between gap-4">
                <h3 className="font-display text-2xl leading-tight text-ink">{product.name}</h3>
                <span className="shrink-0 text-sm text-ink-soft">from ${Number(product.base_price).toFixed(0)}</span>
              </div>
              {product.is_tailor_design && product.maker_name && (
                <p className="mt-1 text-sm font-medium text-rose-700">Designed &amp; made by {product.maker_name}</p>
              )}
              {product.description && (
                <p className="mt-1 text-sm leading-relaxed text-ink-muted line-clamp-2">{product.description}</p>
              )}
              <p className="mt-2 text-xs uppercase tracking-[0.18em] text-ink-muted">
                Ready in about {product.production_time_days || 14} days
              </p>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
