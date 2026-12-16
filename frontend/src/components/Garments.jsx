import React from "react";

// Illustrated garments for the clothes rail. Each one is drawn on a 200 x 360 canvas:
// the hanger hook sits on the rod at (100, 14) and the shoulders hang from the hanger arms.
// Layers per garment: fabric colour -> print pattern -> fold shading -> embroidery -> outline.

// ---------- shared shapes ----------
const NECK = "M80 54 Q100 76 120 54";

const SHAPES = {
  // long women's kameez with 3/4 sleeves and side slits
  kameez: "M80 54 L52 60 L44 64 L22 146 L44 152 L52 104 L50 240 L46 338 Q100 346 154 338 L150 240 L148 104 L156 152 L178 146 L156 64 L148 60 L120 54 Q100 76 80 54 Z",
  // fitted bodice, full sleeves, wide flared skirt
  anarkali: "M80 54 L52 60 L44 64 L28 196 L46 198 L54 104 L58 134 C40 200 22 280 8 342 Q100 358 192 342 C178 280 160 200 142 134 L146 104 L154 198 L172 196 L156 64 L148 60 L120 54 Q100 76 80 54 Z",
  // short A-line kurti
  kurti: "M80 54 L52 60 L44 64 L26 136 L46 142 L52 102 L50 180 L42 262 Q100 276 158 262 L150 180 L148 102 L154 142 L174 136 L156 64 L148 60 L120 54 Q100 76 80 54 Z",
  // men's kameez / kurta: straight, long sleeves, rounded shirt-tail hem
  mens: "M84 52 L54 58 L44 64 L30 214 L50 216 L54 108 L52 250 L50 326 Q76 340 100 336 Q124 340 150 326 L148 250 L146 108 L150 216 L170 214 L156 64 L146 58 L116 52 Z",
  // little girl's frock
  frock: "M84 58 L64 64 L54 70 L40 104 L58 112 L64 96 L66 136 C52 170 40 210 32 252 Q100 266 168 252 C160 210 148 170 134 136 L136 96 L142 112 L160 104 L146 70 L136 64 L116 58 Q100 74 84 58 Z"
};

function Defs({ id, base, pattern, shade = 0.28 }) {
  return (
    <defs>
      <linearGradient id={`${id}-fold`} x1="0" x2="1">
        <stop offset="0" stopColor="#000" stopOpacity={shade} />
        <stop offset="0.18" stopColor="#000" stopOpacity="0.04" />
        <stop offset="0.38" stopColor="#fff" stopOpacity="0.14" />
        <stop offset="0.55" stopColor="#000" stopOpacity="0.06" />
        <stop offset="0.72" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="1" stopColor="#000" stopOpacity={shade + 0.06} />
      </linearGradient>
      <linearGradient id={`${id}-drop`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.18" />
        <stop offset="0.12" stopColor="#000" stopOpacity="0" />
        <stop offset="0.85" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.12" />
      </linearGradient>
      <linearGradient id={`${id}-gold`} x1="0" x2="1">
        <stop offset="0" stopColor="#8E6A2C" />
        <stop offset="0.5" stopColor="#F3E3B5" />
        <stop offset="1" stopColor="#B8893B" />
      </linearGradient>
      {pattern}
      <rect id={`${id}-base`} width="200" height="360" fill={base} />
    </defs>
  );
}

// Fabric = base colour + optional print + folds, clipped to the garment outline
function Fabric({ id, d, base, print, outline = "rgba(0,0,0,0.25)", folds = [] }) {
  return (
    <g>
      <clipPath id={`${id}-clip`}><path d={d} /></clipPath>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="200" height="360" fill={base} />
        {print && <rect width="200" height="360" fill={`url(#${print})`} />}
        <rect width="200" height="360" fill={`url(#${id}-fold)`} />
        <rect width="200" height="360" fill={`url(#${id}-drop)`} />
        {folds.map((f, i) => (
          <path key={i} d={f} fill="none" stroke={i % 2 ? "#fff" : "#000"} strokeOpacity={i % 2 ? 0.12 : 0.14} strokeWidth="5" strokeLinecap="round" style={{ filter: "blur(2px)" }} />
        ))}
      </g>
      <path d={d} fill="none" stroke={outline} strokeWidth="1" />
    </g>
  );
}

const Stitch = ({ d, id, w = 3, dash = "0" }) => (
  <path d={d} fill="none" stroke={`url(#${id}-gold)`} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} />
);

const Buti = ({ points, r = 1.6, color = "#E6CF9A" }) => points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={color} />);

// ---------- print patterns ----------
const blockPrint = (id) => (
  <pattern id={`${id}-p`} width="22" height="22" patternUnits="userSpaceOnUse">
    <g fill="#E8ECFF" opacity="0.85">
      <circle cx="11" cy="11" r="2.2" />
      <ellipse cx="11" cy="5.5" rx="1.8" ry="3" /><ellipse cx="11" cy="16.5" rx="1.8" ry="3" />
      <ellipse cx="5.5" cy="11" rx="3" ry="1.8" /><ellipse cx="16.5" cy="11" rx="3" ry="1.8" />
    </g>
    <circle cx="0" cy="0" r="1.2" fill="#E8ECFF" opacity="0.6" /><circle cx="22" cy="22" r="1.2" fill="#E8ECFF" opacity="0.6" />
  </pattern>
);
const floralPrint = (id) => (
  <pattern id={`${id}-p`} width="30" height="30" patternUnits="userSpaceOnUse">
    <g opacity="0.9">
      <circle cx="8" cy="8" r="3.2" fill="#E91E63" /><circle cx="8" cy="8" r="1.3" fill="#FCE4EC" />
      <path d="M11 11 q5 2 6 7" stroke="#2E7D5B" strokeWidth="1.2" fill="none" />
      <circle cx="23" cy="22" r="2.6" fill="#F4A340" /><circle cx="23" cy="22" r="1" fill="#fff" />
      <ellipse cx="18" cy="26" rx="2.4" ry="1.2" fill="#2E7D5B" transform="rotate(-30 18 26)" />
    </g>
  </pattern>
);
const jamawar = (id, color = "#E6CF9A") => (
  <pattern id={`${id}-p`} width="26" height="30" patternUnits="userSpaceOnUse">
    <path d="M13 6 c6 0 7 8 1 12 c-3 2 -6 5 -4 8 c-5 -2 -7 -8 -4 -13 c1 -4 4 -7 7 -7 z" fill={color} opacity="0.35" />
    <circle cx="2" cy="26" r="1" fill={color} opacity="0.5" />
  </pattern>
);
const chikan = (id) => (
  <pattern id={`${id}-p`} width="24" height="26" patternUnits="userSpaceOnUse">
    <g fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="0.9">
      <path d="M12 4 q4 4 0 8 q-4 -4 0 -8 z" /><path d="M6 14 q4 1 6 -2 q2 3 6 2" />
    </g>
    <circle cx="12" cy="20" r="1" fill="#fff" fillOpacity="0.7" />
  </pattern>
);

// ---------- the garments ----------
function WomensSuit({ id }) {
  const dupatta = "M58 58 C70 50 84 50 92 58 L82 120 C76 190 72 260 70 352 L36 348 C40 260 46 180 52 112 Z";
  return (
    <>
      <Defs id={id} base="#1F2C6E" pattern={blockPrint(id)} />
      <Fabric id={id} d={SHAPES.kameez} base="#1F2C6E" print={`${id}-p`} folds={["M76 120 L74 330", "M100 110 L102 336", "M126 120 L128 330"]} />
      <Stitch id={id} d={NECK} w={4} />
      <Stitch id={id} d="M24 146 L44 152 M156 152 L176 146" w={4} />
      <Stitch id={id} d="M48 330 Q100 338 152 330" w={5} dash="1 3" />
      {/* chiffon dupatta over the left shoulder */}
      <path d={dupatta} fill="#C9D3EE" fillOpacity="0.82" />
      <path d={dupatta} fill={`url(#${id}-fold)`} />
      <path d="M38 334 L70 338" stroke="#1F2C6E" strokeWidth="5" />
      <path d="M38 334 L70 338" stroke={`url(#${id}-gold)`} strokeWidth="2" strokeDasharray="2 2" />
      {[40, 47, 54, 61, 68].map(x => <path key={x} d={`M${x} 348 l-1 8`} stroke="#B8893B" strokeWidth="1.2" />)}
    </>
  );
}

function PartyWedding({ id }) {
  return (
    <>
      <Defs id={id} base="#7A1031" pattern={jamawar(id)} shade={0.34} />
      <Fabric id={id} d={SHAPES.anarkali} base="#7A1031" print={`${id}-p`} folds={["M80 140 C64 220 44 290 34 344", "M100 140 L100 352", "M120 140 C136 220 156 290 166 344", "M90 140 C80 230 70 300 66 350", "M110 140 C120 230 130 300 134 350"]} />
      {/* kalis: the panels of the flared skirt */}
      {[["M70 136 C56 210 40 280 28 344"], ["M86 136 C80 220 74 290 70 350"], ["M114 136 C120 220 126 290 130 350"], ["M130 136 C144 210 160 280 172 344"]].map(([d]) => (
        <path key={d} d={d} fill="none" stroke="#E6CF9A" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 3" />
      ))}
      <Stitch id={id} d="M58 134 Q100 142 142 134" w={6} />
      <Stitch id={id} d="M12 330 Q100 346 188 330" w={9} />
      <Stitch id={id} d="M16 318 Q100 334 184 318" w={2} dash="1 4" />
      <Stitch id={id} d={NECK} w={5} />
      <Stitch id={id} d="M84 58 Q100 86 116 58" w={1.5} dash="1 3" />
      <Stitch id={id} d="M28 194 L46 196 M154 196 L172 194" w={5} />
      <Buti points={[[70, 170], [100, 190], [130, 170], [56, 240], [100, 250], [144, 240], [44, 300], [100, 310], [156, 300]]} r={2.2} />
    </>
  );
}

function Kurti({ id }) {
  return (
    <>
      <Defs id={id} base="#FDE6D3" pattern={floralPrint(id)} shade={0.2} />
      <Fabric id={id} d={SHAPES.kurti} base="#FDE6D3" print={`${id}-p`} outline="rgba(120,60,40,0.3)" folds={["M78 110 L74 262", "M122 110 L126 262"]} />
      <path d="M100 66 L100 100" stroke="#C2185B" strokeWidth="2" />
      <path d={NECK} fill="none" stroke="#C2185B" strokeWidth="3" />
      <path d="M28 136 L46 142 M154 142 L172 136" stroke="#C2185B" strokeWidth="4" />
      <path d="M44 258 Q100 272 156 258" fill="none" stroke="#C2185B" strokeWidth="4" />
      <circle cx="100" cy="102" r="2.4" fill="#C9A253" />
    </>
  );
}

function EveningWear({ id }) {
  return (
    <>
      <Defs id={id} base="#16121A" pattern={jamawar(id, "#C9C3D6")} shade={0.4} />
      <Fabric id={id} d={SHAPES.kameez} base="#16121A" print={`${id}-p`} outline="rgba(255,255,255,0.12)" folds={["M78 120 L76 330", "M100 110 L100 336", "M124 120 L126 330"]} />
      {/* zari panel down the front */}
      <path d="M86 70 L84 200 Q100 212 116 200 L114 70 Q100 84 86 70 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.5" />
      <Buti points={[[100, 96], [92, 120], [108, 120], [100, 144], [92, 168], [108, 168], [100, 190]]} r={2.4} />
      <Stitch id={id} d={NECK} w={4} />
      <Stitch id={id} d="M48 318 Q100 326 152 318" w={3} dash="1 3" />
      <Stitch id={id} d="M47 332 Q100 340 153 332" w={7} />
      <Stitch id={id} d="M24 144 L44 150 M156 150 L176 144" w={5} />
    </>
  );
}

function Shawl({ id }) {
  const front = "M28 64 Q100 56 172 64 L170 210 Q140 230 110 214 L104 300 L44 306 Z";
  return (
    <>
      <Defs id={id} base="#C2185B" pattern={jamawar(id)} />
      {/* back layer */}
      <path d="M150 64 L176 64 L180 250 L154 246 Z" fill="#8F1243" />
      <Fabric id={id} d={front} base="#C2185B" print={`${id}-p`} folds={["M60 80 L54 300", "M90 76 L86 300", "M130 76 L134 210"]} />
      <Stitch id={id} d="M44 296 L104 290" w={8} />
      <Stitch id={id} d="M110 206 Q140 222 170 202" w={6} />
      <Stitch id={id} d="M154 240 L180 244" w={5} />
      {[46, 54, 62, 70, 78, 86, 94, 102].map(x => (
        <g key={x}><path d={`M${x} 302 l0 14`} stroke="#E6CF9A" strokeWidth="1.4" /><circle cx={x} cy={318} r="2" fill="#C9A253" /></g>
      ))}
    </>
  );
}

function MensKameez({ id, base = "#BFD3E6", print }) {
  return (
    <>
      <Defs id={id} base={base} pattern={print} shade={0.24} />
      <Fabric id={id} d={SHAPES.mens} base={base} print={print ? `${id}-p` : null} outline="rgba(30,50,80,0.3)" folds={["M74 120 L72 330", "M100 140 L100 336", "M126 120 L128 330"]} />
      {/* band collar + placket with buttons */}
      <path d="M86 50 L114 50 L116 60 Q100 64 84 60 Z" fill={base} stroke="rgba(30,50,80,0.4)" />
      <path d="M100 62 L100 150" stroke="rgba(30,50,80,0.35)" strokeWidth="1.2" />
      <path d="M104 62 L104 150" stroke="rgba(30,50,80,0.2)" strokeWidth="1" />
      {[76, 98, 120, 142].map(y => <circle key={y} cx="102" cy={y} r="2.4" fill="#F7F3EA" stroke="rgba(0,0,0,0.25)" />)}
      <path d="M32 204 L50 206 M150 206 L168 204" stroke="rgba(30,50,80,0.35)" strokeWidth="1.2" />
      {/* side slits */}
      <path d="M52 268 L50 326 M148 268 L150 326" stroke="rgba(30,50,80,0.4)" strokeWidth="1.2" />
    </>
  );
}

function Waistcoat({ id }) {
  const vest = "M64 56 L86 50 L100 150 L114 50 L136 56 L150 96 L148 232 Q124 242 102 234 L100 150 L98 234 Q76 242 52 232 L50 96 Z";
  return (
    <>
      <MensKameez id={`${id}-k`} base="#F6F2E8" />
      <defs>
        {jamawar(id)}
        <linearGradient id={`${id}-gold`} x1="0" x2="1"><stop offset="0" stopColor="#8E6A2C" /><stop offset="0.5" stopColor="#F3E3B5" /><stop offset="1" stopColor="#B8893B" /></linearGradient>
        <linearGradient id={`${id}-v`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity="0.35" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.08" /><stop offset="1" stopColor="#000" stopOpacity="0.4" /></linearGradient>
      </defs>
      <path d={vest} fill="#5A0F2F" />
      <path d={vest} fill={`url(#${id}-p)`} />
      <path d={vest} fill={`url(#${id}-v)`} />
      {/* mandarin collar pieces */}
      <path d="M84 46 L96 44 L100 58 L88 58 Z M116 46 L104 44 L100 58 L112 58 Z" fill="#4A0D26" />
      <Stitch id={id} d="M86 52 L100 150 L114 52" w={1.6} dash="1 3" />
      {[100, 122, 144, 166, 188, 210].map(y => <circle key={y} cx="104" cy={y > 150 ? y : 150} r={y > 150 ? 2.6 : 0} fill={`url(#${id}-gold)`} />)}
      <path d="M118 176 L138 174" stroke={`url(#${id}-gold)`} strokeWidth="2" />
      <path d="M62 176 L80 178" stroke={`url(#${id}-gold)`} strokeWidth="2" />
    </>
  );
}

function KidsFrock({ id }) {
  return (
    <>
      <Defs id={id} base="#F7B6CC" pattern={chikan(id)} shade={0.2} />
      <Fabric id={id} d={SHAPES.frock} base="#F7B6CC" print={`${id}-p`} outline="rgba(150,30,80,0.3)" folds={["M76 140 C66 190 56 230 48 256", "M100 140 L100 262", "M124 140 C134 190 144 230 152 256"]} />
      <Stitch id={id} d="M66 134 Q100 142 134 134" w={5} />
      <Stitch id={id} d="M36 246 Q100 262 164 246" w={6} />
      <Stitch id={id} d="M84 58 Q100 74 116 58" w={3} />
      <Buti points={[[80, 92], [100, 100], [120, 92], [90, 116], [110, 116]]} r={2} color="#C9A253" />
      {/* bow at the waist */}
      <path d="M100 136 q-14 -10 -16 2 q2 10 16 -2 q14 -10 16 2 q-2 10 -16 -2 z" fill="#C2185B" />
      <circle cx="100" cy="136" r="3" fill="#AD1457" />
    </>
  );
}

function MadeToMeasure({ id }) {
  return (
    <>
      <MensKameez id={`${id}-k`} base="#EFE4CF" print={chikan(`${id}-k`)} />
      {/* tailor's tape draped round the neck */}
      <path d="M86 50 C70 70 66 120 70 200" fill="none" stroke="#F2C94C" strokeWidth="11" strokeLinecap="butt" />
      <path d="M114 50 C134 76 138 130 132 176" fill="none" stroke="#F2C94C" strokeWidth="11" />
      <path d="M86 50 C70 70 66 120 70 200" fill="none" stroke="#3B2A10" strokeWidth="4" strokeDasharray="0.8 4" />
      <path d="M114 50 C134 76 138 130 132 176" fill="none" stroke="#3B2A10" strokeWidth="4" strokeDasharray="0.8 4" />
      <path d="M86 50 Q100 40 114 50" fill="none" stroke="#E0B93D" strokeWidth="11" />
      <rect x="62" y="198" width="16" height="8" rx="1.5" fill="#B8893B" />
      <rect x="124" y="174" width="16" height="8" rx="1.5" fill="#B8893B" />
    </>
  );
}

const KINDS = {
  "women-suit": WomensSuit,
  "party": PartyWedding,
  "kurti": Kurti,
  "evening": EveningWear,
  "shawl": Shawl,
  "mens": MensKameez,
  "waistcoat": Waistcoat,
  "kids": KidsFrock,
  "mtm": MadeToMeasure
};

export function GarmentArt({ kind, uid }) {
  const Kind = KINDS[kind] || MensKameez;
  return (
    <svg viewBox="0 0 200 360" className="block w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-hook`} x1="0" x2="1">
          <stop offset="0" stopColor="#8E6A2C" /><stop offset="0.45" stopColor="#F3E3B5" /><stop offset="1" stopColor="#B8893B" />
        </linearGradient>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9A5B34" /><stop offset="0.5" stopColor="#6E3B1F" /><stop offset="1" stopColor="#4A2612" />
        </linearGradient>
        <filter id={`${uid}-shadow`} x="-20%" y="-10%" width="140%" height="130%">
          <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#4A0D26" floodOpacity="0.28" />
        </filter>
      </defs>
      {/* hook over the rod (rod centre y = 14) */}
      <path d="M107 19 A8.5 8.5 0 1 0 91.5 14 C91.5 22 100 24 100 31 L100 44" fill="none" stroke={`url(#${uid}-hook)`} strokeWidth="3" strokeLinecap="round" />
      <g filter={`url(#${uid}-shadow)`}>
        <Kind id={uid} />
      </g>
      {/* wooden hanger arms, drawn over the shoulders */}
      <path d="M100 42 Q62 50 20 62 Q12 65 15 69 Q18 71 24 69 Q64 58 100 51 Q136 58 176 69 Q182 71 185 69 Q188 65 180 62 Q138 50 100 42 Z" fill={`url(#${uid}-wood)`} />
      <path d="M26 64 Q64 54 100 47 Q136 54 174 64" fill="none" stroke="#E2B98A" strokeOpacity="0.5" strokeWidth="0.8" />
      <circle cx="100" cy="45" r="3.4" fill={`url(#${uid}-hook)`} />
    </svg>
  );
}
