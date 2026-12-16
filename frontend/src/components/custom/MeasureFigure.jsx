import React from "react";

// Front-view figure in kameez and shalwar with a guide line for each measurement.
// `highlight` = measurement key to emphasise; `only` draws just that one line (for thumbnails).
const PINK = "#C2185B";
const GOLD = "#C9A253";

const GUIDES = {
  // Kameez length: top of the shoulder beside the neck, straight down to the hem
  qad_height: { kind: "line", from: [112, 64], to: [112, 216], label: [118, 142] },
  // Chest: all the way round the fullest part, under the arms
  baghal_chest: { kind: "around", cx: 100, cy: 96, rx: 38, ry: 7 },
  // Shoulder: from one shoulder tip to the other, across the back
  shanah_shoulder: { kind: "line", from: [56, 71], to: [144, 71], curve: -6 },
  // Collar: round the base of the neck
  yakhan_collar: { kind: "around", cx: 100, cy: 56, rx: 12, ry: 4 },
  // Sleeve: shoulder tip down the outside of the arm to the wrist bone
  asteen_sleeve: { kind: "line", from: [145, 72], to: [171, 176] },
  // Trouser length: waistband down the outside of the leg to the ankle
  qad_tunban_salwar_height: { kind: "line", from: [76, 162], to: [72, 330] },
  // Daman: straight across the bottom of the kameez, side seam to side seam
  daman_bottom: { kind: "line", from: [49, 222], to: [151, 222] }
};

function Guide({ g, strong }) {
  const width = strong ? 3 : 1.6;
  const opacity = strong ? 1 : 0.35;
  if (g.kind === "around") {
    return (
      <g opacity={opacity}>
        <ellipse cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} fill="none" stroke={PINK} strokeWidth={width} strokeDasharray={strong ? "0" : "3 3"} />
        {strong && <path d={`M${g.cx + g.rx - 4} ${g.cy - 5} l6 5 l-7 3`} fill="none" stroke={PINK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      </g>
    );
  }
  const [x1, y1] = g.from;
  const [x2, y2] = g.to;
  const d = g.curve
    ? `M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + g.curve} ${x2} ${y2}`
    : `M${x1} ${y1} L${x2} ${y2}`;
  return (
    <g opacity={opacity}>
      <path d={d} fill="none" stroke={PINK} strokeWidth={width} strokeLinecap="round" />
      <circle cx={x1} cy={y1} r={strong ? 4.5 : 3} fill="#fff" stroke={PINK} strokeWidth="2" />
      <circle cx={x2} cy={y2} r={strong ? 4.5 : 3} fill={PINK} />
    </g>
  );
}

export const MEASURE_KEYS = Object.keys(GUIDES);

export default function MeasureFigure({ highlight, only = false, className = "" }) {
  const keys = only ? [highlight] : MEASURE_KEYS;
  return (
    <svg viewBox="0 0 200 350" className={className} role="img" aria-hidden="true" focusable="false">
      {/* figure */}
      <g fill="#FCE4EC" stroke="#8C7482" strokeWidth="1.4" strokeLinejoin="round">
        <circle cx="100" cy="32" r="17" fill="#F5E1D5" />
        <path d="M93 47 h14 v12 h-14 z" fill="#F5E1D5" />
        {/* shalwar */}
        <path d="M66 200 L62 330 L90 330 L98 232 L102 232 L110 330 L138 330 L134 200 Z" fill="#FFF0F5" />
        {/* sleeves */}
        <path d="M58 70 L28 172 L42 178 L70 98 Z" />
        <path d="M142 70 L172 172 L158 178 L130 98 Z" />
        {/* kameez */}
        <path d="M86 58 Q100 66 114 58 L144 70 L134 110 L151 220 L49 220 L66 110 L56 70 Z" />
        <path d="M100 60 L100 92" fill="none" />
        {/* hands and feet */}
        <circle cx="35" cy="182" r="6" fill="#F5E1D5" />
        <circle cx="165" cy="182" r="6" fill="#F5E1D5" />
        <path d="M60 330 h30 l2 8 h-34 z M110 330 h30 l2 8 h-34 z" fill="#8C7482" />
      </g>
      {/* collar embroidery hint */}
      <path d="M90 60 Q100 68 110 60" fill="none" stroke={GOLD} strokeWidth="1.5" />
      {/* guides */}
      {keys.map(k => GUIDES[k] && <Guide key={k} g={GUIDES[k]} strong={!highlight || k === highlight} />)}
    </svg>
  );
}
