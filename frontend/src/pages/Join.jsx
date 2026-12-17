import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Scissors, Store, CheckCircle2, Lock, Upload, Loader2, FileText } from "lucide-react";
import { partners } from "@/api/apiClient";
import { User } from "@/api/entities";
import { createPageUrl } from "@/utils";
import Seo from "../components/Seo";

const PATHS = {
  tailor: {
    icon: Scissors,
    title: "Sew for Kamistor",
    lead: "Make made-to-measure shalwar kameez and suits from home. We bring the customers; you do what you do best.",
    steps: [
      ["Apply", "Tell us about your work and upload your photo ID. We check it and approve your account."],
      ["Add your designs", "Show what you can make — photos, fabrics, colours and your price. We review each design and put it in the shop."],
      ["Get orders", "When a customer orders your design, it comes straight to the Atelier app on your phone, with every measurement and the customer's address."],
      ["Sew, ship, get paid", "Send photos for a quick quality check, post it to the customer, and get paid for every garment at the end of each month."]
    ],
    specialties: ["Men's shalwar kameez", "Women's suits", "Kids' clothes", "Hand embroidery", "Waistcoats", "Alterations"]
  },
  seller: {
    icon: Store,
    title: "Sell on Kamistor",
    lead: "Bring your clothing brand or boutique to Sacramento's home for Afghan and South Asian fashion.",
    steps: [
      ["Apply", "Tell us about your shop and upload your photo ID and seller's permit."],
      ["List your products", "Add products in the Seller Centre — or import them from your own website. We review each one."],
      ["Ship & get paid", "You ship your orders. Kamistor keeps a 10% commission and pays you the rest at the end of each month."]
    ],
    productTypes: ["Women's clothing", "Men's clothing", "Kids' clothing", "Bridal & party wear", "Shawls & dupattas", "Jewellery & accessories"]
  }
};

const DOCS = {
  tailor: [
    { key: "photo_id", label: "Government photo ID", hint: "Driver licence, state ID or passport", required: true },
    { key: "work_sample", label: "Photos of your work", hint: "Garments you have made (optional)", multiple: true },
    { key: "w9", label: "IRS Form W-9", hint: "Needed before your first payment — you can add it later" }
  ],
  seller: [
    { key: "photo_id", label: "Government photo ID", hint: "Driver licence, state ID or passport", required: true },
    { key: "seller_permit", label: "Seller's permit or business licence", hint: "California seller's permit or your business licence", required: true },
    { key: "w9", label: "IRS Form W-9", hint: "Needed before your first payment — you can add it later" }
  ]
};

const field = "mt-1.5 h-12 w-full rounded-md border border-ink/20 bg-white px-4 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100";

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export default function Join() {
  const location = useLocation();
  const navigate = useNavigate();
  const type = new URLSearchParams(location.search).get("type") === "seller" ? "seller" : "tailor";
  const path = PATHS[type];
  const [account, setAccount] = useState(null);
  const [form, setForm] = useState({});
  const [chips, setChips] = useState([]);
  const [files, setFiles] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("token")) User.me().then(setAccount).catch(() => setAccount(null));
  }, []);
  useEffect(() => { setChips([]); setFiles({}); setError(""); setDone(false); }, [type]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggleChip = (c) => setChips(list => (list.includes(c) ? list.filter(x => x !== c) : [...list, c]));
  const signedIn = account && account.role === "user";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const missing = DOCS[type].filter(d => d.required && !files[d.key]?.length);
    if (missing.length) {
      setError(`Please upload: ${missing.map(d => d.label).join(", ")}`);
      return;
    }
    setBusy(true);
    try {
      const data = new FormData();
      data.append("type", type);
      Object.entries(form).forEach(([k, v]) => data.append(k, String(v)));
      data.append(type === "tailor" ? "specialties" : "product_types", JSON.stringify(chips));
      Object.entries(files).forEach(([k, list]) => [...list].forEach(f => data.append(`doc_${k}`, f)));
      await partners.apply(data);
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-cream">
      <Seo
        title={type === "seller" ? "Sell on Kamistor — Clothing Marketplace in Sacramento" : "Tailor Jobs — Sew Made-to-Measure Clothes for Kamistor"}
        description={type === "seller"
          ? "Sell your clothing on Kamistor, Sacramento's online store for Afghan and South Asian fashion. 10% commission, monthly payouts."
          : "Tailors in Sacramento and across the US: sew made-to-measure shalwar kameez and suits for Kamistor customers. Work from home, get paid monthly."}
        path={`/Join?type=${type}`}
      />

      <header className="container-x border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Work with Kamistor</p>
        <div role="tablist" aria-label="How do you want to work with us?" className="mt-5 inline-flex rounded-full border border-rose-200 bg-white p-1">
          {Object.entries(PATHS).map(([key, p]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={type === key}
              onClick={() => navigate(`/Join?type=${key}`, { replace: true })}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${type === key ? "bg-rose-600 text-white" : "text-ink-soft"}`}
            >
              <p.icon className="h-4 w-4" aria-hidden="true" /> {key === "tailor" ? "I'm a tailor" : "I sell clothes"}
            </button>
          ))}
        </div>
        <h1 className="mt-6 font-display text-5xl md:text-6xl">{path.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">{path.lead}</p>
      </header>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[1fr_1.4fr]">
        <aside>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">How it works</h2>
          <ol className="mt-4 space-y-6">
            {path.steps.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-night font-display text-lg text-cream">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block text-ink-soft">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex items-start gap-3 rounded-md border border-rose-200 bg-white p-4 text-sm text-ink-soft">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            Your documents are only used to verify who you are. They're stored privately and seen only by the Kamistor team.
          </p>
        </aside>

        {done ? (
          <section className="rounded-md border border-rose-200 bg-white p-8 text-center" aria-live="polite">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
            <h2 className="mt-4 font-display text-4xl">Application received</h2>
            <p className="mx-auto mt-3 max-w-md text-ink-soft">
              Thank you! We check every application by hand and usually reply within 3 working days. We've sent a confirmation to your email.
            </p>
            <p className="mx-auto mt-3 max-w-md text-ink-soft">
              Once approved, sign in at the <strong>{type === "seller" ? "Seller Centre" : "Atelier"}</strong> with your email and the password you chose.
            </p>
            <Link to={createPageUrl("Home")} className="btn-ghost mt-6 inline-flex">Back to the shop</Link>
          </section>
        ) : (
          <form onSubmit={submit} className="space-y-8 rounded-md border border-ink/10 bg-white p-5 sm:p-8">
            <fieldset className="space-y-4">
              <legend className="font-display text-2xl">About you</legend>
              <Field label="Full name"><input required className={field} autoComplete="name" onChange={set("full_name")} /></Field>
              {type === "seller" && (
                <Field label="Shop or brand name"><input required className={field} autoComplete="organization" onChange={set("business_name")} /></Field>
              )}
              {signedIn ? (
                <p className="rounded-md bg-rose-50 px-4 py-3 text-sm text-ink-soft">Applying as <strong className="text-ink">{account.email}</strong> — you'll keep using this account.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Email"><input required type="email" className={field} autoComplete="email" onChange={set("email")} /></Field>
                  <Field label="Choose a password" hint="At least 8 characters — you'll use it to sign in once approved">
                    <input required type="password" minLength={8} className={field} autoComplete="new-password" onChange={set("password")} />
                  </Field>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Phone"><input required type="tel" className={field} autoComplete="tel" onChange={set("phone")} /></Field>
                <Field label="City"><input required className={field} autoComplete="address-level2" onChange={set("city")} /></Field>
                <Field label="State"><input required className={field} autoComplete="address-level1" defaultValue="" placeholder="CA" onChange={set("state")} /></Field>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="font-display text-2xl">{type === "tailor" ? "Your tailoring" : "Your products"}</legend>
              <div>
                <span className="text-sm font-medium">{type === "tailor" ? "What do you sew?" : "What do you sell?"}</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(type === "tailor" ? path.specialties : path.productTypes).map(c => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={chips.includes(c)}
                      onClick={() => toggleChip(c)}
                      className={`rounded-full border px-4 py-2 text-sm transition-colors ${chips.includes(c) ? "border-rose-600 bg-rose-600 text-white" : "border-rose-200 bg-white text-ink hover:border-rose-400"}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              {type === "tailor" ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Years of experience"><input type="number" min="0" inputMode="numeric" className={field} onChange={set("experience_years")} /></Field>
                    <Field label="Garments you can make per week"><input type="number" min="1" inputMode="numeric" className={field} onChange={set("weekly_capacity")} /></Field>
                  </div>
                  <label className="flex items-center gap-3 text-sm">
                    <input type="checkbox" className="h-5 w-5 accent-rose-600" onChange={set("own_machine")} /> I have my own sewing machine
                  </label>
                </>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Website or Instagram"><input className={field} placeholder="https://" onChange={set("website")} /></Field>
                  <Field label="About how many products?"><input type="number" min="1" inputMode="numeric" className={field} onChange={set("product_count")} /></Field>
                  <Field label="Where do you ship from?"><input className={field} placeholder="City, state" onChange={set("ships_from")} /></Field>
                </div>
              )}
              <Field label={type === "tailor" ? "Tell us about your work" : "Tell us about your shop"}>
                <textarea rows={4} className="mt-1.5 w-full rounded-md border border-ink/20 bg-white px-4 py-3 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100" onChange={set("about")} />
              </Field>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="font-display text-2xl">Verification documents</legend>
              <p className="text-sm text-ink-soft">A clear photo or PDF, up to 10 MB each.</p>
              {DOCS[type].map(d => (
                <div key={d.key} className="flex flex-wrap items-center gap-3 rounded-md border border-ink/15 p-4">
                  <FileText className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{d.label}{d.required && <span className="text-rose-600"> *</span>}</span>
                    <span className="block text-xs text-ink-muted">
                      {files[d.key]?.length ? [...files[d.key]].map(f => f.name).join(", ") : d.hint}
                    </span>
                  </span>
                  <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold ${files[d.key]?.length ? "border-emerald-600 text-emerald-700" : "border-rose-300 text-rose-700"}`}>
                    {files[d.key]?.length ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                    {files[d.key]?.length ? "Change" : "Upload"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      multiple={Boolean(d.multiple)}
                      name={`doc_${d.key}`}
                      className="sr-only"
                      onChange={(e) => setFiles(f => ({ ...f, [d.key]: e.target.files }))}
                    />
                  </label>
                </div>
              ))}
            </fieldset>

            <label className="flex items-start gap-3 text-sm text-ink-soft">
              <input type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-rose-600" onChange={set("agree")} />
              <span>
                {type === "seller"
                  ? "I agree that Kamistor keeps a 10% commission on each sale, that I ship my own orders within 3 working days, and that payouts are made monthly."
                  : "I agree to keep customers' measurements and addresses private, to send photos for quality check before shipping, and that pay is made monthly."}
              </span>
            </label>

            {error && <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-ink inline-flex w-full items-center justify-center gap-2 disabled:opacity-60 sm:w-auto">
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Send application
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
