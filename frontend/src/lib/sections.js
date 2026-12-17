import { useEffect, useState } from "react";
import { Category } from "@/api/entities";

// Shop sections — Women, Men, Kids and any section added in Admin -> Categories (a category with
// no parent). Each section has its own page (/women), menu item and types (/women/suits).
// Loaded once per page visit and shared by the menu, shop pages and product form.

// Shown while the list loads (and if it can't load), so the menu never appears empty
export const DEFAULT_SECTIONS = [
  { slug: "women", name: "Women" },
  { slug: "men", name: "Men" },
  { slug: "kids", name: "Kids" },
];

let cache = null;
let pending = null;
const listeners = new Set();

const build = (all) => {
  const list = Array.isArray(all) ? all : [];
  const sections = list
    .filter(c => !c.parent_category)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || a.name.localeCompare(b.name));
  const typesOf = (slug, { includeHidden = false } = {}) => list
    .filter(c => c.parent_category === slug && (includeHidden || c.is_active !== false))
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || a.name.localeCompare(b.name));
  return {
    loaded: true,
    all: list,
    // Active sections for shoppers; admin forms use allSections (hidden ones too)
    sections: sections.filter(s => s.is_active !== false),
    allSections: sections,
    typesOf,
  };
};

const EMPTY = { loaded: false, all: [], sections: DEFAULT_SECTIONS, allSections: DEFAULT_SECTIONS, typesOf: () => [] };

export function loadSections(force = false) {
  if (force) { cache = null; pending = null; }
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = Category.list("sort_order")
      .then(all => { cache = build(all); return cache; })
      .catch(() => { pending = null; return { ...EMPTY, loaded: true }; })
      .then(result => { listeners.forEach(fn => fn(result)); return result; });
  }
  return pending;
}

// Call after adding, renaming or deleting a category so every screen picks it up
export const refreshSections = () => loadSections(true);

export function useSections() {
  const [state, setState] = useState(cache || EMPTY);
  useEffect(() => {
    listeners.add(setState);
    loadSections().then(setState);
    return () => listeners.delete(setState);
  }, []);
  return state;
}

export const sectionName = (sections, slug) =>
  sections.find(s => s.slug === slug)?.name || String(slug || "").replace(/-/g, " ").replace(/^\w/, c => c.toUpperCase());
