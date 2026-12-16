import { SIZE_CHART } from "@/content/sizeChart";

const STORAGE_KEY = "kamistor-body";
const TOLERANCE = 0.5; // inches a measurement may sit above a size before moving up

// Measurements are remembered on this device only, per section (women / men / kids)
export function loadBody(category) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return all[category] || null;
  } catch {
    return null;
  }
}

export function saveBody(category, body) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    all[category] = body;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // storage blocked — the recommendation still works for this visit
  }
}

// Recommend a size from body measurements (inches).
// Returns { size, status: 'ok' | 'above' | 'below', between?: [small, large], alternative?, reason? } or null.
export function recommendSize(category, body, availableSizes, fitType) {
  const chart = SIZE_CHART[category];
  if (!chart || !body) return null;
  const rows = chart.sizes.filter(r => !availableSizes?.length || availableSizes.includes(r.size));
  const keys = chart.finder.filter(k => Number(body[k]) > 0);
  if (!rows.length || !keys.length) return null;

  // For each measurement, the smallest size it fits into; the garment has to fit the largest of them
  const fits = keys.map(k => {
    const value = Number(body[k]);
    const i = rows.findIndex(r => value <= r[k][1] + TOLERANCE);
    return i === -1 ? rows.length : i;
  });
  const hi = Math.max(...fits);
  const lo = Math.min(...fits);

  if (hi >= rows.length) return { size: rows[rows.length - 1].size, status: "above" };

  const result = {
    size: rows[hi].size,
    status: keys.every(k => Number(body[k]) < rows[0][k][0] - 1) ? "below" : "ok"
  };
  if (hi > lo) {
    result.between = [rows[lo].size, rows[hi].size];
    if (fitType === "relaxed") {
      result.alternative = rows[hi - 1].size;
      result.reason = "relaxed";
    }
  } else if (fitType === "slim" && hi + 1 < rows.length && keys.some(k => Number(body[k]) >= rows[hi][k][1])) {
    result.alternative = rows[hi + 1].size;
    result.reason = "slim";
  }
  return result;
}

export const toInches = (value, unit) => (unit === "cm" ? value / 2.54 : value);
export const fromInches = (value, unit) => (unit === "cm" ? Math.round(value * 2.54) : Math.round(value * 2) / 2);
