import React, { useId } from "react";

// Kamistor's visual signatures: an Afghan cross-stitch border, a tailor's measuring tape,
// and a pointed-arch (mihrab) frame. Purely decorative - hidden from assistive tech.

const POMEGRANATE = "#C2185B";
const LAPIS = "#8E6A2C";
const SAFFRON = "#C9A253";

// Jali: the pierced geometric screen of Mughal and Afghan architecture, as a faint lattice
export function JaliPattern({ className = "", color = SAFFRON, opacity = 0.18 }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={`jali-${id}`} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={color} strokeWidth="1" opacity={opacity}>
            <path d="M28 0 L56 28 L28 56 L0 28 Z" />
            <path d="M28 10 L46 28 L28 46 L10 28 Z" />
            <circle cx="28" cy="28" r="5" />
            <path d="M0 0 L10 10 M56 0 L46 10 M0 56 L10 46 M56 56 L46 46" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#jali-${id})`} />
    </svg>
  );
}

// Kamistor mark: a pomegranate bud on a stem with two leaves, in gold line
export function BrandMark({ className = "h-9 w-9" }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
      <path d="M20 37 V22" stroke={SAFFRON} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 30 C14 30 10 26 9 21 C14 21 18 24 20 30 Z" fill={SAFFRON} opacity="0.85" />
      <path d="M20 27 C26 27 30 23 31 18 C26 18 22 21 20 27 Z" fill={SAFFRON} opacity="0.65" />
      <path d="M20 22 C15.5 22 13 18.5 13 15 C13 11 16 8.5 20 8.5 C24 8.5 27 11 27 15 C27 18.5 24.5 22 20 22 Z" stroke={SAFFRON} strokeWidth="1.6" />
      <path d="M17.5 8.8 L18.5 5.5 L20 7.5 L21.5 5.5 L22.5 8.8" stroke={SAFFRON} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

// Hanging Eid lantern (fanous) in gold line
export function Lantern({ className = "h-24 w-10" }) {
  return (
    <svg className={className} viewBox="0 0 40 96" fill="none" stroke={SAFFRON} strokeWidth="1.3" aria-hidden="true" focusable="false">
      <path d="M20 0 V18" />
      <path d="M14 18 H26 L28 24 H12 Z" />
      <path d="M12 24 C8 34 8 56 12 64 H28 C32 56 32 34 28 24" />
      <path d="M20 24 V64 M14 30 C11 40 11 52 14 60 M26 30 C29 40 29 52 26 60" opacity="0.7" />
      <path d="M12 64 L15 72 H25 L28 64" />
      <path d="M20 72 V80" />
      <circle cx="20" cy="44" r="3" fill={SAFFRON} opacity="0.5" />
    </svg>
  );
}

// Repeating stepped-diamond embroidery band
export function EmbroideryBand({ className = "", height = 18, background = "transparent" }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`block w-full ${className}`} height={height} aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <defs>
        <pattern id={`stitch-${id}`} width="36" height="18" patternUnits="userSpaceOnUse">
          <rect width="36" height="18" fill={background} />
          {/* outer stepped diamond */}
          <path d="M18 1 L22 5 L26 9 L22 13 L18 17 L14 13 L10 9 L14 5 Z" fill={POMEGRANATE} />
          {/* inner diamond */}
          <path d="M18 5.5 L21.5 9 L18 12.5 L14.5 9 Z" fill={SAFFRON} />
          <rect x="17" y="8" width="2" height="2" fill={LAPIS} />
          {/* cross-stitch ticks between motifs */}
          <path d="M1 9 L4 6 M1 9 L4 12 M35 9 L32 6 M35 9 L32 12" stroke={LAPIS} strokeWidth="1.4" strokeLinecap="square" />
          <rect x="0" y="0" width="36" height="1" fill={SAFFRON} opacity="0.55" />
          <rect x="0" y="17" width="36" height="1" fill={SAFFRON} opacity="0.55" />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#stitch-${id})`} />
    </svg>
  );
}

// Vertical tailor's tape: a tick per centimetre, numbers every ten
export function MeasuringTape({ length = 60, className = "" }) {
  const ticks = Array.from({ length: length + 1 }, (_, i) => i);
  return (
    <svg className={className} viewBox={`0 0 28 ${length * 10 + 2}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="28" height={length * 10 + 2} rx="2" fill={SAFFRON} />
      {ticks.map(i => {
        const y = i * 10 + 1;
        const major = i % 10 === 0;
        const mid = i % 5 === 0;
        return (
          <g key={i}>
            <line x1="0" x2={major ? 13 : mid ? 9 : 6} y1={y} y2={y} stroke="#4A0D26" strokeWidth={major ? 1.2 : 0.8} />
            {major && i > 0 && (
              <text x="22" y={y + 3} textAnchor="middle" fontSize="8" fontFamily="Manrope, sans-serif" fontWeight="700" fill="#4A0D26">{i}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// Horizontal tape used as a scrolling band; words sit between the centimetre marks
export function TapeMarquee({ items }) {
  const run = [...items, ...items];
  return (
    <div className="relative overflow-hidden bg-saffron text-night" aria-hidden="true">
      <div className="absolute inset-x-0 top-0 h-2 [background:repeating-linear-gradient(90deg,#4A0D26_0_1px,transparent_1px_10px)] opacity-80" />
      <div className="absolute inset-x-0 top-0 h-3.5 [background:repeating-linear-gradient(90deg,#4A0D26_0_1.5px,transparent_1.5px_50px)]" />
      <div className="absolute inset-x-0 bottom-0 h-2 [background:repeating-linear-gradient(90deg,#4A0D26_0_1px,transparent_1px_10px)] opacity-80" />
      <div className="flex w-max animate-marquee py-5">
        {run.map((item, i) => (
          <span key={i} className="flex items-center whitespace-nowrap px-8 text-[13px] font-bold uppercase tracking-[0.32em]">
            {item}
            <span className="ml-16 font-display text-base font-normal normal-case tracking-normal opacity-60">{(i % items.length + 1) * 10}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// Pointed arch (mihrab) clip path in object-bounding-box units, so it scales with its box
export function ArchClipDef({ id }) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id} clipPathUnits="objectBoundingBox">
          <path d="M0,1 L0,0.3 C0,0.15 0.26,0.08 0.5,0 C0.74,0.08 1,0.15 1,0.3 L1,1 Z" />
        </clipPath>
      </defs>
    </svg>
  );
}
