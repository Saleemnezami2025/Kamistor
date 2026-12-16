import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Ruler, Check, Scissors } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SIZE_CHART, MEASURE_HOW } from "@/content/sizeChart";
import { recommendSize, loadBody, saveBody, toInches, fromInches } from "@/lib/sizing";
import { createPageUrl } from "@/utils";

const LABELS = { bust: "Bust", chest: "Chest", waist: "Waist", hips: "Hips", height: "Height" };

// "Find my size": shopper enters body measurements, we pick the size from the shared size chart.
// Measurements are kept on this device so the next product page can suggest a size straight away.
export default function SizeFinder({ open, onOpenChange, product, onChoose }) {
  const chart = SIZE_CHART[product.category];
  const [unit, setUnit] = useState("in");
  const [values, setValues] = useState(() => {
    const saved = loadBody(product.category) || {};
    return Object.fromEntries(chart.finder.map(k => [k, saved[k] ? String(fromInches(saved[k], "in")) : ""]));
  });

  const body = useMemo(
    () => Object.fromEntries(chart.finder.map(k => [k, values[k] ? toInches(Number(values[k]), unit) : 0])),
    [values, unit, chart]
  );
  const result = recommendSize(product.category, body, product.sizes, product.fit_type);

  const switchUnit = (next) => {
    if (next === unit) return;
    setValues(v => Object.fromEntries(Object.entries(v).map(([k, val]) =>
      [k, val ? String(fromInches(toInches(Number(val), unit), next)) : ""])));
    setUnit(next);
  };

  const choose = (size) => {
    saveBody(product.category, body);
    onChoose(size);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl font-medium">
            <Ruler className="h-5 w-5 text-rose-600" aria-hidden="true" /> Find my size
          </DialogTitle>
          <DialogDescription>
            {product.category === "kids"
              ? "Enter your child's height — we'll match it to our kids' sizes."
              : "Enter your body measurements (not your clothes). Two or three numbers is all it takes."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-soft">Measure in</span>
          <div className="inline-flex rounded-full border border-rose-200 p-0.5 text-sm" role="group" aria-label="Units">
            {["in", "cm"].map(u => (
              <button
                key={u}
                type="button"
                onClick={() => switchUnit(u)}
                aria-pressed={unit === u}
                className={`rounded-full px-4 py-1 font-medium transition-colors ${unit === u ? "bg-rose-600 text-white" : "text-ink-soft"}`}
              >
                {u === "in" ? "inches" : "cm"}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {chart.finder.map(k => (
            <label key={k} className="block">
              <span className="flex items-baseline justify-between">
                <span className="font-medium text-ink">{LABELS[k]}</span>
                <span className="text-xs text-ink-muted">{unit === "in" ? "inches" : "cm"}</span>
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step={unit === "in" ? "0.5" : "1"}
                value={values[k]}
                onChange={(e) => setValues(v => ({ ...v, [k]: e.target.value }))}
                name={`fit-${k}`}
                className="mt-1 w-full rounded-md border border-rose-200 bg-white px-3 py-2.5 text-base tabular-nums outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
              />
              <span className="mt-1 block text-xs text-ink-muted">{MEASURE_HOW[k]}</span>
            </label>
          ))}
        </div>

        <div aria-live="polite">
          {result ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
              <p className="text-sm text-ink-soft">Your size in this piece</p>
              <p className="font-display text-4xl font-semibold text-rose-700">{result.size}</p>
              <ul className="mt-2 space-y-1 text-sm text-ink-soft">
                {result.status === "above" && (
                  <li>You measure above our largest size here, so it may feel snug. Made to measure will fit you exactly.</li>
                )}
                {result.status === "below" && <li>This is our smallest size here — it may be a little roomy.</li>}
                {result.between && !result.alternative && (
                  <li>Your measurements fall between {result.between[0]} and {result.between[1]}; we picked {result.size} so it isn't tight anywhere.</li>
                )}
                {result.reason === "relaxed" && (
                  <li>This piece has a relaxed cut, so {result.alternative} could also work if you like a closer fit.</li>
                )}
                {result.reason === "slim" && (
                  <li>This piece is cut slim — choose {result.alternative} if you prefer more room.</li>
                )}
                {product.model_height && product.model_size && (
                  <li>For reference, our model is {product.model_height} and wears {product.model_size}.</li>
                )}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => choose(result.size)} className="btn-ink inline-flex items-center gap-2">
                  <Check className="h-4 w-4" aria-hidden="true" /> Choose {result.size}
                </button>
                {result.alternative && (
                  <button type="button" onClick={() => choose(result.alternative)} className="btn-ghost">
                    Choose {result.alternative}
                  </button>
                )}
              </div>
              {result.status === "above" && (
                <Link to={createPageUrl("CustomClothing")} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 underline-offset-4 hover:underline">
                  <Scissors className="h-4 w-4" aria-hidden="true" /> Have it made to measure
                </Link>
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-rose-200 p-4 text-center text-sm text-ink-muted">
              Your size will appear here as you type.
            </p>
          )}
        </div>

        <p className="text-xs text-ink-muted">
          Saved on this device only, so we can suggest your size on other pieces.{" "}
          <Link to={createPageUrl("SizeGuide")} className="underline underline-offset-2">Full size chart</Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
