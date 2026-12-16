import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Scissors } from "lucide-react";
import { createPageUrl } from "@/utils";
import Seo from "../components/Seo";
import { SIZE_CHART, MEASURE_HOW } from "@/content/sizeChart";

const fmt = (range, unit) => {
  if (!Array.isArray(range)) return range;
  const conv = (v) => (unit === "cm" ? Math.round(v * 2.54) : v);
  return `${conv(range[0])}–${conv(range[1])}`;
};

export default function SizeGuide() {
  const [unit, setUnit] = useState("in");

  return (
    <div className="bg-cream">
      <Seo
        title="Size Guide — Women's, Men's & Kids' Sizes | Kamistor"
        description="Kamistor size chart for women's suits, men's shalwar kameez and kids' outfits, in inches and centimetres, with how to measure yourself at home."
        path="/SizeGuide"
      />
      <header className="container-x border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Help</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">Size guide</h1>
        <p className="mt-4 max-w-2xl text-ink-soft">
          Body measurements for each size. On any product page, tap <strong className="text-ink">Find my size</strong> and
          we'll pick the size for you.
        </p>
      </header>

      <div className="container-x space-y-14 py-14">
        <div className="flex items-center gap-3">
          <span className="text-sm text-ink-soft">Show in</span>
          <div className="inline-flex rounded-full border border-rose-200 bg-white p-0.5 text-sm" role="group" aria-label="Units">
            {["in", "cm"].map(u => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                aria-pressed={unit === u}
                className={`rounded-full px-4 py-1 font-medium transition-colors ${unit === u ? "bg-rose-600 text-white" : "text-ink-soft"}`}
              >
                {u === "in" ? "inches" : "cm"}
              </button>
            ))}
          </div>
        </div>

        {Object.entries(SIZE_CHART).map(([key, chart]) => (
          <section key={key} id={key} className="scroll-mt-28">
            <h2 className="font-display text-3xl">{chart.title}</h2>
            <div className="mt-4 overflow-x-auto rounded-md border border-ink/10 bg-white" tabIndex={0} role="region" aria-label={`${chart.title} size chart`}>
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-rose-50 text-ink">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Size</th>
                    {chart.columns.map(([col, label]) => (
                      <th key={col} scope="col" className="px-4 py-3 font-semibold">
                        {label}{["age", "weight"].includes(col) ? "" : ` (${unit})`}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10 tabular-nums">
                  {chart.sizes.map(row => (
                    <tr key={row.size}>
                      <th scope="row" className="px-4 py-3 font-semibold text-ink">{row.size}</th>
                      {chart.columns.map(([col]) => (
                        <td key={col} className="px-4 py-3 text-ink-soft">
                          {col === "weight" ? fmt(row[col], "in") : fmt(row[col], unit)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <section>
          <h2 className="font-display text-3xl">How to measure</h2>
          <dl className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2">
            {Object.entries(MEASURE_HOW).map(([key, how]) => (
              <div key={key} className="border-t border-ink/10 pt-3">
                <dt className="font-semibold capitalize text-ink">{key}</dt>
                <dd className="mt-1 text-sm text-ink-soft">{how}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-ink-soft">
            Measure over light clothing with the tape snug but not tight — it's easier if someone helps you.
          </p>
        </section>

        <section className="flex flex-col items-start gap-4 rounded-md border border-rose-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl">Between sizes, or outside the chart?</h2>
            <p className="mt-1 text-sm text-ink-soft">Our tailors can make your shalwar kameez to your exact measurements.</p>
          </div>
          <Link to={createPageUrl("CustomClothing")} className="btn-ink inline-flex items-center gap-2">
            <Scissors className="h-4 w-4" aria-hidden="true" /> Made to measure
          </Link>
        </section>
      </div>
    </div>
  );
}
