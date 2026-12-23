// Delivery estimates (business days, skipping weekends) and the Eid / Nowruz "order by" dates.

const addBusinessDays = (from, days) => {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  return d;
};

const fmt = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

// Standard US delivery, as the published policy says (POLICIES.standardDelivery: 10–20 business days).
// `extraDays` adds time for items a seller ships themselves.
export function deliveryWindow(extraDays = 0, now = new Date()) {
  const earliest = addBusinessDays(now, 10 + extraDays);
  const latest = addBusinessDays(now, 20 + extraDays);
  return { earliest, latest, label: `${fmt(earliest)} – ${fmt(latest)}` };
}

// Upcoming celebrations and the last day to order for delivery in time
export const SEASONS = [
  { name: "Eid al-Fitr", date: "2027-03-09", orderBy: "2027-02-25", madeToMeasureBy: "2027-01-15" },
  { name: "Nowruz", date: "2027-03-21", orderBy: "2027-03-09", madeToMeasureBy: "2027-01-29" },
  { name: "Eid al-Adha", date: "2027-05-16", orderBy: "2027-05-03", madeToMeasureBy: "2027-04-01" }
];

// The next celebration within `withinDays`, if its order-by date hasn't passed yet
export function upcomingSeason({ madeToMeasure = false, withinDays = 120, now = new Date() } = {}) {
  for (const s of SEASONS) {
    const by = new Date(`${madeToMeasure ? s.madeToMeasureBy : s.orderBy}T23:59:59`);
    const days = Math.ceil((by - now) / 86400000);
    if (days >= 0 && days <= withinDays) {
      return { ...s, by, byLabel: by.toLocaleDateString("en-US", { month: "long", day: "numeric" }), daysLeft: days };
    }
  }
  return null;
}

export const ORIGIN_LABELS = {
  imported: "Imported",
  made_in_usa: "Made in USA",
  usa_imported_materials: "Made in USA of imported fabric"
};
