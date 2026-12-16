import React from "react";

export const money = (n) => `$${Number(n || 0).toFixed(2)}`;
export const monthLabel = (period) =>
  new Date(`${period}-15T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });

// Month-by-month pay: what was earned and whether Kamistor has paid it yet
export default function MonthlyStatement({ months, countLabel, showCommission }) {
  if (!months?.length) {
    return <p className="mt-3 border border-ink/10 bg-white px-4 py-6 text-center text-sm text-ink-muted">Nothing yet — your first month will show here.</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
      {months.map(m => (
        <li key={m.period} className="px-4 py-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">{monthLabel(m.period)}</span>
            <span className="font-display text-2xl tabular-nums">{money(m.amount)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span>
              {m.count} {m.count === 1 ? countLabel.replace(/s$/, "") : countLabel}
              {showCommission && m.gross > 0 && <> · sales {money(m.gross)} − commission {money(m.commission)}{m.shipping > 0 ? ` + shipping ${money(m.shipping)}` : ""}</>}
            </span>
            {m.status === "paid" ? (
              <span className="font-semibold text-emerald-700">
                Paid {money(m.payout.amount)}{m.payout.method ? ` · ${m.payout.method.replace(/_/g, " ")}` : ""} · {new Date(m.payout.created_date).toLocaleDateString()}
              </span>
            ) : m.status === "open" ? (
              <span className="text-ink-muted">This month — paid after month end</span>
            ) : (
              <span className="font-semibold text-gold">Payment due</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
