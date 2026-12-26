import React, { useEffect, useId, useRef, useState } from "react";
import { MapPin, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { address as addressApi } from "@/api/apiClient";
import { COUNTRIES, countryName, toCountryCode } from "@/lib/countries";

// US states and territories we ship to (value = postal code, which tax and shipping use)
export const US_STATES = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"],
  ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"],
  ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"],
  ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"],
  ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"],
  ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"],
  ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"],
  ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"],
  ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"], ["PR", "Puerto Rico"], ["GU", "Guam"],
  ["VI", "U.S. Virgin Islands"], ["AA", "Armed Forces Americas"], ["AE", "Armed Forces Europe"], ["AP", "Armed Forces Pacific"]
];

// Countries where most addresses have no postal code
const NO_POSTCODE = ['AE', 'QA', 'HK', 'MO', 'BS', 'BZ', 'FJ', 'GH', 'JM', 'KI', 'PA', 'SC', 'TV', 'UG', 'YE', 'ZW', 'AG', 'AO', 'AW', 'BF', 'BI', 'BJ', 'BO', 'BW', 'CF', 'CG', 'CD', 'CI', 'CK', 'CM', 'DJ', 'DM', 'ER', 'GD', 'GM', 'GQ', 'GY', 'KM', 'KN', 'LY', 'ML', 'MR', 'MW', 'NR', 'NU', 'QA', 'RW', 'SB', 'SL', 'SO', 'SR', 'ST', 'SY', 'TD', 'TF', 'TG', 'TK', 'TL', 'TO', 'VU'];
export const postcodeRequired = (code) => !NO_POSTCODE.includes(code);
const regionLabel = (code) => (code === 'US' ? 'State' : code === 'CA' ? 'Province' : code === 'GB' || code === 'IE' ? 'County' : code === 'AU' ? 'State / territory' : 'State / province / region');

// A state typed or autofilled as a name ("California") becomes its code ("CA")
export const toStateCode = (s) => {
  const v = String(s || "").trim();
  if (!v) return "";
  const byCode = US_STATES.find(([code]) => code === v.toUpperCase());
  if (byCode) return byCode[0];
  const byName = US_STATES.find(([, name]) => name.toLowerCase() === v.toLowerCase());
  return byName ? byName[0] : v;
};

export const EMPTY_ADDRESS = { street: "", apartment: "", city: "", state: "", zip: "", country: "USA", country_code: "US" };

// Saved or older addresses may use other names for the same parts
export const normalizeAddress = (a = {}) => {
  const code = String(a.country_code || "").toUpperCase() || toCountryCode(a.country) || "US";
  return {
    ...EMPTY_ADDRESS,
    ...a,
    street: a.street || a.address1 || a.line1 || "",
    apartment: a.apartment || a.address2 || a.line2 || "",
    city: a.city || "",
    state: code === "US" ? toStateCode(a.state) : (a.state || ""),
    zip: a.zip || a.zipCode || a.postal_code || "",
    country_code: code,
    country: code === "US" ? "USA" : (countryName(code) || a.country || "")
  };
};

// Everything a courier needs: street and city; state and ZIP in the US; a postal code where the country uses them
export const addressComplete = (value) => {
  const a = normalizeAddress(value);
  if (!a.street.trim() || !a.city.trim()) return false;
  if (a.country_code === "US") return Boolean(a.state.trim() && a.zip.trim());
  return !postcodeRequired(a.country_code) || Boolean(a.zip.trim());
};

/**
 * Street (with address suggestions), apartment/suite, city, state, ZIP and country.
 * value / onChange use { street, apartment, city, state, zip, country }.
 */
export default function AddressFields({ value, onChange, idPrefix = "ship", inputClassName = "", labelClassName = "", stateOptional = false }) {
  const a = normalizeAddress(value);
  const set = (patch) => onChange({ ...a, ...patch });
  const code = a.country_code;
  const us = code === "US";
  const listId = useId();

  // Suggestions while typing the street
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searching, setSearching] = useState(false);
  const typed = useRef(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!typed.current) return;
    const q = a.street.trim();
    if (q.length < 4) { setSuggestions([]); setOpen(false); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await addressApi.suggest([q, a.city, a.state].filter(Boolean).join(", "), code);
        if (!cancelled) { setSuggestions(found); setOpen(found.length > 0); setActive(-1); }
      } catch {
        if (!cancelled) { setSuggestions([]); setOpen(false); }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
    // Only the street text drives the search; city/state just narrow it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.street, code]);

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (s) => {
    typed.current = false;
    const c = s.country_code || code;
    set({ street: s.line1, city: s.city, state: s.state, zip: s.zip || a.zip, country_code: c, country: c === "US" ? "USA" : countryName(c) });
    setOpen(false);
    setSuggestions([]);
    // Next: the apartment number, if there is one
    setTimeout(() => document.getElementById(`${idPrefix}-apartment`)?.focus(), 0);
  };

  const onStreetKey = (e) => {
    if (!open || !suggestions.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => (i + 1) % suggestions.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => (i <= 0 ? suggestions.length - 1 : i - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(suggestions[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  // A complete ZIP fills in the city and state when they are still empty
  const [zipNote, setZipNote] = useState("");
  const onZip = async (zip) => {
    set({ zip });
    setZipNote("");
    if (a.city && (a.state || !us)) return;
    const value = us ? zip.trim().slice(0, 5) : zip.trim();
    if (us ? !/^\d{5}$/.test(value) : value.length < 3) return;
    try {
      const place = await addressApi.zip(value, code);
      onChange({ ...a, zip, city: a.city || place.city, state: a.state || place.state || "" });
    } catch (error) {
      if (us && error.response?.status === 404) setZipNote("We couldn't find this ZIP code — please check it.");
    }
  };

  const field = `h-11 ${inputClassName}`;
  const label = labelClassName;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-country`} className={label}>Country *</Label>
        <select
          id={`${idPrefix}-country`}
          name="country"
          autoComplete="country"
          value={code}
          onChange={(e) => {
            const c = e.target.value;
            // A US state code means nothing in another country (and the other way round)
            const keepState = (c === "US") === us;
            setSuggestions([]);
            setZipNote("");
            set({ country_code: c, country: c === "US" ? "USA" : countryName(c), state: keepState ? a.state : "" });
          }}
          className={`flex w-full rounded-md border border-input bg-white px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm ${field}`}
        >
          {COUNTRIES().map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>

      <div className="relative space-y-2" ref={boxRef}>
        <Label htmlFor={`${idPrefix}-street`} className={label}>Street address *</Label>
        <div className="relative">
          <Input
            id={`${idPrefix}-street`}
            name="address-line1"
            autoComplete="address-line1"
            value={a.street}
            onChange={(e) => { typed.current = true; set({ street: e.target.value }); }}
            onKeyDown={onStreetKey}
            onFocus={() => suggestions.length && setOpen(true)}
            placeholder={us ? "House number and street, e.g. 1215 K Street" : "House number and street"}
            className={`${field} pr-9`}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true">
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
          </span>
        </div>
        {open && (
          <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-gray-200 bg-white shadow-lg">
            {suggestions.map((s, i) => (
              <li
                key={s.label}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); pick(s); }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-start gap-2 px-3 py-2.5 text-sm ${i === active ? "bg-pink-50" : ""}`}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" aria-hidden="true" />
                <span>
                  <span className="block font-medium text-gray-900">{s.line1}</span>
                  <span className="block text-gray-500">{[s.city, [s.state, s.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}{s.country_code && s.country_code !== "US" ? ` · ${countryName(s.country_code)}` : ""}</span>
                </span>
              </li>
            ))}
            <li className="border-t px-3 py-1.5 text-[11px] text-gray-400">Not listed? Just keep typing your address.</li>
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-apartment`} className={label}>
          Apartment, suite, unit or building <span className="font-normal text-gray-500">(optional)</span>
        </Label>
        <Input
          id={`${idPrefix}-apartment`}
          name="address-line2"
          autoComplete="address-line2"
          value={a.apartment}
          onChange={(e) => set({ apartment: e.target.value })}
          placeholder="Apt 4B, Suite 210, Building C"
          className={field}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-city`} className={label}>City *</Label>
          <Input
            id={`${idPrefix}-city`}
            name="address-level2"
            autoComplete="address-level2"
            value={a.city}
            onChange={(e) => set({ city: e.target.value })}
            placeholder={us ? "Sacramento" : ""}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-state`} className={label}>{regionLabel(code)}{us && !stateOptional ? " *" : <span className="font-normal text-gray-500"> (if any)</span>}</Label>
          {us ? (
            <select
              id={`${idPrefix}-state`}
              name="address-level1"
              autoComplete="address-level1"
              value={a.state}
              onChange={(e) => set({ state: e.target.value })}
              className={`flex w-full rounded-md border border-input bg-white px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm ${field}`}
            >
              <option value="">Choose…</option>
              {US_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          ) : (
            <Input
              id={`${idPrefix}-state`}
              name="address-level1"
              autoComplete="address-level1"
              value={a.state}
              onChange={(e) => set({ state: e.target.value })}
              placeholder=""
              className={field}
            />
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-zip`} className={label}>{us ? "ZIP code *" : postcodeRequired(code) ? (code === "GB" ? "Postcode *" : "Postal code *") : <>Postal code <span className="font-normal text-gray-500">(if any)</span></>}</Label>
          <Input
            id={`${idPrefix}-zip`}
            name="postal-code"
            autoComplete="postal-code"
            inputMode={us ? "numeric" : "text"}
            value={a.zip}
            onChange={(e) => onZip(e.target.value)}
            placeholder={us ? "95814" : ""}
            maxLength={us ? 10 : 16}
            className={field}
          />
          {zipNote && <p className="text-xs text-amber-700">{zipNote}</p>}
        </div>
      </div>
    </div>
  );
}
