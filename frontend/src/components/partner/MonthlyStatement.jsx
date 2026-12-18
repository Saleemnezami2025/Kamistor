import React from "react";
import { usePartnerT } from "@/lib/i18n/partner";

// The invisible marks around it keep "$40.00" in this order inside right-to-left text (Dari, Pashto, Urdu)
export const money = (n) => `⁦$${Number(n || 0).toFixed(2)}⁩`;
export const monthLabel = (period) =>
  new Date(`${period}-15T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });

// Month-by-month pay: what was earned and whether Kamistor has paid it yet
export default function MonthlyStatement({ months, countLabel, showCommission }) {
  const { t, lang, date } = usePartnerT();
  // In the Atelier the words come from the tailor's language; elsewhere (Seller Centre) English as before
  const translated = lang !== "en";
  if (!months?.length) {
    return <p className="mt-3 border border-ink/10 bg-white px-4 py-6 text-center text-sm text-ink-muted">{t("month.nothing")}</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
      {months.map(m => (
        <li key={m.period} className="px-4 py-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">{translated ? date(`${m.period}-15T12:00:00`, { month: "long", year: "numeric" }) : monthLabel(m.period)}</span>
            <span className="font-display text-2xl tabular-nums">{money(m.amount)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span>
              {translated && countLabel === "garments" ? t(m.count === 1 ? "month.garment" : "month.garments", { n: m.count }) : <>{m.count} {m.count === 1 ? countLabel.replace(/s$/, "") : countLabel}</>}
              {showCommission && m.gross > 0 && <> · sales {money(m.gross)} − commission {money(m.commission)}{m.shipping > 0 ? ` + shipping ${money(m.shipping)}` : ""}</>}
            </span>
            {m.status === "paid" ? (
              <span className="font-semibold text-emerald-700">
                {t("month.paid", { amount: money(m.payout.amount) })}{m.payout.method ? ` · ${m.payout.method.replace(/_/g, " ")}` : ""} · {date(m.payout.created_date, { year: "numeric", month: "short", day: "numeric" })}
              </span>
            ) : m.status === "open" ? (
              <span className="text-ink-muted">{t("month.open")}</span>
            ) : (
              <span className="font-semibold text-gold">{t("month.due")}</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
