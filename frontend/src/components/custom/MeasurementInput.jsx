import React, { useState } from "react";
import { Ruler, AlertTriangle, History } from "lucide-react";
import MeasureFigure from "./MeasureFigure";

const CM_PER_INCH = 2.54;

// What each measurement means to the tailor, where the tape starts and ends, and a sensible adult range (cm)
export const MEASUREMENT_GUIDE = [
  {
    key: "qad_height", dari: "قد", english: "Kameez length", required: true,
    from: "Top of the shoulder, right beside the neck", to: "Where you want the kameez to end (usually just below the knee)",
    tip: "Not your body height. Easiest: measure a kameez that fits you well, from the shoulder seam to the hem.",
    range: [70, 130]
  },
  {
    key: "baghal_chest", dari: "بغل", english: "Chest", required: true,
    from: "Under the arms, around the fullest part of the chest", to: "All the way round, back to the start",
    tip: "Keep the tape level across the back and one finger loose — not tight.",
    range: [70, 160]
  },
  {
    key: "shanah_shoulder", dari: "شانه", english: "Shoulder", required: true,
    from: "Tip of one shoulder (where the arm begins)", to: "Tip of the other shoulder, across the back",
    tip: "Ask someone to help — measure across the back, following its curve.",
    range: [30, 62]
  },
  {
    key: "yakhan_collar", dari: "یخن", english: "Collar", required: false,
    from: "Base of the neck, where a collar sits", to: "All the way round",
    tip: "Slip one finger under the tape so the collar isn't tight.",
    range: [30, 55]
  },
  {
    key: "asteen_sleeve", dari: "آستین", english: "Sleeve", required: true,
    from: "Tip of the shoulder", to: "Wrist bone, with the arm hanging straight",
    tip: "Run the tape down the outside of the arm.",
    range: [45, 80]
  },
  {
    key: "qad_tunban_salwar_height", dari: "قد تنبان", english: "Shalwar / tunban length", required: false,
    from: "Waist, where the drawstring sits", to: "Ankle bone",
    tip: "Measure down the outside of the leg, standing straight, without shoes.",
    range: [75, 120]
  },
  {
    key: "daman_bottom", dari: "دامن", english: "Daman (hem width)", required: false,
    from: "One side seam at the bottom of the kameez", to: "The other side seam, straight across",
    tip: "Lay a kameez you like flat and measure straight across the bottom edge.",
    range: [40, 85]
  }
];

const round1 = (n) => Math.round(n * 10) / 10;

export default function MeasurementInput({ measurements, onChange, previousMeasurements }) {
  const unit = measurements?.unit || "cm";
  const [active, setActive] = useState("qad_height");

  // Switching units converts the numbers already entered instead of silently re-labelling them
  const handleUnitChange = (newUnit) => {
    if (newUnit === unit) return;
    const factor = newUnit === "inch" ? 1 / CM_PER_INCH : CM_PER_INCH;
    const converted = { ...measurements, unit: newUnit };
    MEASUREMENT_GUIDE.forEach(({ key }) => {
      if (Number(measurements?.[key]) > 0) converted[key] = round1(measurements[key] * factor);
    });
    onChange(converted);
  };

  const handleChange = (key, value) => {
    onChange({ ...measurements, unit, [key]: value === "" ? null : parseFloat(value) });
  };

  const outOfRange = (field) => {
    const v = Number(measurements?.[field.key]);
    if (!(v > 0)) return null;
    const cm = unit === "inch" ? v * CM_PER_INCH : v;
    const [min, max] = field.range;
    if (cm < min * 0.85) return "smaller";
    if (cm > max * 1.15) return "larger";
    return null;
  };

  const activeField = MEASUREMENT_GUIDE.find(f => f.key === active) || MEASUREMENT_GUIDE[0];

  return (
    <div className="border border-ink/10 bg-white p-5 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-3xl text-ink">
            <Ruler className="h-6 w-6 text-rose-600" aria-hidden="true" /> Your measurements
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Use a soft tape over light clothing. Each picture shows where the tape starts (open dot) and ends (filled dot).
          </p>
        </div>
        <div role="radiogroup" aria-label="Measurement unit" className="flex overflow-hidden rounded-full border border-ink/20 text-sm">
          {[["cm", "Centimetres"], ["inch", "Inches"]].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={unit === value}
              onClick={() => handleUnitChange(value)}
              className={`px-4 py-2 font-medium transition-colors ${unit === value ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-rose-50'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {previousMeasurements && (
        <button
          type="button"
          onClick={() => onChange({ ...previousMeasurements })}
          className="mt-5 flex w-full items-center gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-left text-sm hover:border-rose-400"
        >
          <History className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <span><strong className="text-ink">Use the measurements from your last order</strong> — you can still change any of them.</span>
        </button>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Large guide that follows the field you're filling in */}
        <aside className="hidden lg:block">
          <div className="sticky top-28 rounded-md bg-rose-50/70 p-4">
            <MeasureFigure highlight={active} className="mx-auto h-[360px] w-auto" />
            <p className="mt-3 text-center text-sm font-semibold text-ink">{activeField.english}</p>
            <p className="mt-1 text-center text-xs leading-relaxed text-ink-soft">
              <span className="font-semibold text-rose-600">From</span> {activeField.from.toLowerCase()}<br />
              <span className="font-semibold text-rose-600">to</span> {activeField.to.toLowerCase()}
            </p>
          </div>
        </aside>

        <ol className="space-y-4">
          {MEASUREMENT_GUIDE.map((field, i) => {
            const warn = outOfRange(field);
            const isActive = active === field.key;
            return (
              <li
                key={field.key}
                className={`flex gap-4 rounded-md border p-4 transition-colors ${isActive ? 'border-rose-300 bg-rose-50/40' : 'border-ink/10'}`}
                onMouseEnter={() => setActive(field.key)}
              >
                <div className="w-16 shrink-0 rounded bg-rose-50 p-1 sm:w-20">
                  <MeasureFigure highlight={field.key} only className="h-auto w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <label htmlFor={field.key} className="flex flex-wrap items-baseline gap-x-2 text-ink">
                    <span className="text-xs tabular-nums text-ink-muted">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-semibold">{field.english}</span>
                    <span lang="fa" dir="rtl" className="text-sm text-ink-soft">{field.dari}</span>
                    {field.required ? <span className="text-xs font-semibold text-rose-600">Required</span> : <span className="text-xs text-ink-muted">Optional</span>}
                  </label>
                  <p className="mt-1 text-sm text-ink-soft">
                    <span className="font-medium text-ink">From:</span> {field.from}. <span className="font-medium text-ink">To:</span> {field.to}.
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{field.tip}</p>
                  <div className="mt-3 flex max-w-[220px] items-center rounded-md border border-ink/20 bg-white focus-within:border-rose-500">
                    <input
                      id={field.key}
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      value={measurements?.[field.key] ?? ""}
                      onChange={(e) => handleChange(field.key, e.target.value)}
                      onFocus={() => setActive(field.key)}
                      required={field.required}
                      aria-describedby={warn ? `${field.key}-warn` : undefined}
                      className="h-11 min-w-0 flex-1 rounded-l-md bg-transparent px-3 text-base tabular-nums focus:outline-none"
                    />
                    <span className="px-3 text-sm text-ink-muted">{unit === "inch" ? "in" : "cm"}</span>
                  </div>
                  {warn && (
                    <p id={`${field.key}-warn`} className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      This is {warn} than usual for an adult {field.english.toLowerCase()} — please check the number and that the unit is {unit === "inch" ? "inches" : "centimetres"}.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
