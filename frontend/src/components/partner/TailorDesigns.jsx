import React, { useCallback, useEffect, useRef, useState } from "react";
import { customProducts, upload } from "@/api/apiClient";
import { toast } from "sonner";
import { Loader2, Plus, Camera, X, ArrowLeft, Trash2, Pause, Play, Pencil, Star } from "lucide-react";
import { DESIGN_STYLES, FABRIC_SUGGESTIONS, COLOR_PRESETS, designStatus, money } from "@/lib/designs";
import { usePartnerT } from "@/lib/i18n/partner";

const STATUS_KEY = { "Waiting for review": "status.pending", "Changes needed": "status.rejected", "Paused": "status.paused", "Live in the shop": "status.live" };

// Tailor's own designs: what they can make, in which fabrics and colours, and what they're paid.
// Kamistor reviews each design and sets the customer price; orders for it come straight to this tailor.

const TONES = {
  amber: 'border-amber-500/50 bg-amber-50 text-amber-900',
  rose: 'border-rose-500/50 bg-rose-50 text-rose-900',
  grey: 'border-ink/20 bg-cream-deep text-ink-soft',
  green: 'border-emerald-600/40 bg-emerald-50 text-emerald-900',
};

const EMPTY = {
  name: '', style: '', description: '', images: [],
  available_fabrics: [{ fabric: '', description: '', additional_cost: 0 }],
  available_colors: [],
  customization_options: { embroidery_available: false, embroidery_cost: 0 },
  tailor_fee: '', production_time_days: 14,
};

export default function TailorDesigns() {
  const { t } = usePartnerT();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // design object or EMPTY

  const load = useCallback(async () => {
    try {
      setData(await customProducts.mine());
    } catch (error) {
      toast.error(t("d.loadFail"));
      setData({ designs: [] });
    }
  }, [t]);
  useEffect(() => { load(); }, [load]);

  if (editing) {
    return (
      <DesignForm
        initial={editing}
        maxPhotos={data?.max_photos || 8}
        onCancel={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label={t("loading")} /></div>;

  const act = async (fn, ok) => {
    try { await fn(); toast.success(ok); load(); } catch (error) { toast.error(error.response?.data?.error || t("d.failed")); }
  };

  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="font-display text-4xl leading-tight">{t("d.title")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("d.intro")}</p>
        </div>
        <button type="button" onClick={() => setEditing(EMPTY)} className="btn-ink">
          <Plus className="h-4 w-4" aria-hidden="true" /> {t("d.add")}
        </button>
      </div>

      {data.designs.length === 0 ? (
        <div className="mt-10 border border-dashed border-ink/25 bg-white px-6 py-14 text-center">
          <p className="font-display text-2xl">{t("d.none")}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{t("d.noneHint")}</p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2">
          {data.designs.map(d => {
            const st = designStatus(d);
            return (
              <li key={d.id} className="flex flex-col border border-ink/15 bg-white">
                <div className="flex gap-4 p-4">
                  <img src={d.images?.[0] || d.image} alt="" className="h-32 w-24 shrink-0 border border-ink/10 object-cover" />
                  <div className="min-w-0 flex-1">
                    <span className={`inline-block border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide rtl:tracking-normal ${TONES[st.tone]}`}>{t(STATUS_KEY[st.label])}</span>
                    <h2 className="mt-2 font-display text-2xl leading-tight">{d.name}</h2>
                    <p className="text-sm text-ink-muted">{t(`style.${d.style}`)} · {t("d.fabricsN", { n: d.available_fabrics.length })} · {t("d.colorsN", { n: d.available_colors.length })}</p>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 text-sm">
                      <dt className="text-ink-muted">{t("d.yourPay")}</dt><dd className="tabular-nums">{money(d.tailor_fee)}</dd>
                      <dt className="text-ink-muted">{t("d.customersPay")}</dt><dd className="tabular-nums">{d.approval_status === 'approved' ? t("d.from", { price: money(d.base_price) }) : t("d.atReview")}</dd>
                      <dt className="text-ink-muted">{t("d.orders")}</dt><dd className="tabular-nums">{d.total_orders}{d.open_orders ? ` ${t("d.inProgress", { n: d.open_orders })}` : ''}</dd>
                    </dl>
                  </div>
                </div>
                {d.approval_status === 'rejected' && d.review_note && (
                  <p className="mx-4 mb-4 border-s-2 border-rose-500 bg-rose-50 px-3 py-2 text-sm text-rose-900"><strong>{t("d.kamistor")}</strong> {d.review_note}</p>
                )}
                <div className="mt-auto flex flex-wrap border-t border-ink/10 text-sm">
                  <button type="button" onClick={() => setEditing(d)} className="flex flex-1 items-center justify-center gap-2 px-3 py-3 hover:bg-cream">
                    <Pencil className="h-4 w-4" aria-hidden="true" /> {t("d.edit")}
                  </button>
                  {d.approval_status === 'approved' && (
                    <button type="button" onClick={() => act(() => customProducts.setMineActive(d.id, !d.is_active), d.is_active ? t("d.paused") : t("d.resumed"))}
                      className="flex flex-1 items-center justify-center gap-2 border-s border-ink/10 px-3 py-3 hover:bg-cream">
                      {d.is_active ? <><Pause className="h-4 w-4" aria-hidden="true" /> {t("d.pause")}</> : <><Play className="h-4 w-4" aria-hidden="true" /> {t("d.resume")}</>}
                    </button>
                  )}
                  <button type="button" onClick={() => window.confirm(t("d.deleteConfirm", { name: d.name })) && act(() => customProducts.removeMine(d.id), t("d.deleted"))}
                    className="flex flex-1 items-center justify-center gap-2 border-s border-ink/10 px-3 py-3 text-rose-700 hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> {t("d.delete")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function DesignForm({ initial, maxPhotos, onCancel, onSaved }) {
  const { t } = usePartnerT();
  const isNew = !initial.id;
  const [d, setD] = useState(() => ({
    ...EMPTY,
    ...initial,
    images: initial.images?.length ? initial.images : (initial.image ? [initial.image] : []),
    available_fabrics: initial.available_fabrics?.length ? initial.available_fabrics.map(f => ({ description: '', ...f })) : EMPTY.available_fabrics,
    customization_options: { ...EMPTY.customization_options, ...(initial.customization_options || {}) },
  }));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [customColor, setCustomColor] = useState({ name: '', hex: '#C2185B' });
  const fileInput = useRef(null);
  const set = (patch) => setD(prev => ({ ...prev, ...patch }));

  const addPhotos = async (files) => {
    setUploading(true);
    try {
      for (const file of [...files].slice(0, maxPhotos - d.images.length)) {
        const { url } = await upload.single(file);
        setD(prev => ({ ...prev, images: [...prev.images, url].slice(0, maxPhotos) }));
      }
    } catch (error) {
      toast.error(error.response?.data?.error || t("photo.fail"));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const setFabric = (i, patch) => set({ available_fabrics: d.available_fabrics.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const hasColor = (name) => d.available_colors.some(c => c.name.toLowerCase() === name.toLowerCase());
  const toggleColor = (c) => set({ available_colors: hasColor(c.name) ? d.available_colors.filter(x => x.name.toLowerCase() !== c.name.toLowerCase()) : [...d.available_colors, c] });
  const addCustomColor = () => {
    const name = customColor.name.trim();
    if (!name) return toast.error(t("d.colorName"));
    if (hasColor(name)) return toast.error(t("d.colorExists"));
    set({ available_colors: [...d.available_colors, { name, hex: customColor.hex }] });
    setCustomColor({ name: '', hex: customColor.hex });
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        name: d.name, style: d.style, description: d.description, images: d.images,
        available_fabrics: d.available_fabrics.filter(f => f.fabric.trim()),
        available_colors: d.available_colors,
        customization_options: d.customization_options,
        tailor_fee: Number(d.tailor_fee), production_time_days: Number(d.production_time_days),
      };
      if (isNew) await customProducts.createMine(body); else await customProducts.updateMine(d.id, body);
      toast.success(t("d.sent"));
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.error || t("d.saveFail"));
    } finally {
      setBusy(false);
    }
  };

  const embroidery = d.customization_options;
  const label = 'block text-sm font-semibold text-ink';
  const input = 'mt-2 h-11 w-full border border-ink/20 bg-white px-3 text-base focus:border-ink focus:outline-none';
  const firstFabricExtra = Number(d.available_fabrics[0]?.additional_cost) || 0;

  return (
    <form onSubmit={save} className="pt-6">
      <button type="button" onClick={onCancel} className="flex items-center gap-2 py-2 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {t("d.title")}
      </button>
      <h1 className="mt-2 font-display text-4xl leading-tight">{isNew ? t("d.add") : t("d.editTitle", { name: initial.name })}</h1>
      {!isNew && initial.approval_status === 'approved' && (
        <p className="mt-3 border-s-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{t("d.reReview")}</p>
      )}

      <Section n="1" title={t("d.s1")} hint={t("d.s1hint", { n: maxPhotos })}>
        <div className="flex flex-wrap gap-3">
          {d.images.map((url, i) => (
            <div key={url} className="relative h-36 w-28">
              <img src={url} alt={t("d.photoN", { n: i + 1 })} className={`h-full w-full object-cover ${i === 0 ? 'ring-2 ring-ink ring-offset-2' : 'border border-ink/15'}`} />
              <button type="button" onClick={() => set({ images: d.images.filter(x => x !== url) })} className="absolute -end-2 -top-2 rounded-full bg-ink p-1.5 text-cream" aria-label={t("photo.remove")}>
                <X className="h-3.5 w-3.5" />
              </button>
              {i === 0 ? (
                <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1 text-center text-[11px] font-semibold text-cream">{t("d.main")}</span>
              ) : (
                <button type="button" onClick={() => set({ images: [url, ...d.images.filter(x => x !== url)] })} className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-white/90 py-1 text-[11px] font-semibold text-ink">
                  <Star className="h-3 w-3" aria-hidden="true" /> {t("d.makeMain")}
                </button>
              )}
            </div>
          ))}
          {d.images.length < maxPhotos && (
            <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="flex h-36 w-28 flex-col items-center justify-center gap-2 border border-dashed border-ink/30 bg-white text-sm text-ink-soft">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Camera className="h-6 w-6" aria-hidden="true" />}
              {t("d.addPhotos")}
            </button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files?.length && addPhotos(e.target.files)} />
      </Section>

      <Section n="2" title={t("d.s2")} hint={t("d.s2hint")}>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>{t("d.name")}
            <input className={input} value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} placeholder={t("d.namePh")} required />
          </label>
          <label className={label}>{t("d.type")}
            <select className={input} value={d.style} onChange={(e) => set({ style: e.target.value })} required>
              <option value="" disabled>{t("d.choose")}</option>
              {DESIGN_STYLES.map(([k]) => <option key={k} value={k}>{t(`style.${k}`)}</option>)}
            </select>
          </label>
        </div>
        <label className={`${label} mt-5`}>{t("d.details")}
          <textarea className={`${input} h-36 py-2`} value={d.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} required
            placeholder={t("d.detailsPh")} />
          <span className="mt-1 block text-xs font-normal text-ink-muted">{t("d.chars", { n: d.description.length })}</span>
        </label>
      </Section>

      <Section n="3" title={t("d.s3")} hint={t("d.s3hint")}>
        <datalist id="fabric-suggestions">{FABRIC_SUGGESTIONS.map(f => <option key={f} value={f} />)}</datalist>
        <div className="space-y-3">
          {d.available_fabrics.map((f, i) => (
            <div key={i} className="grid gap-3 border border-ink/15 bg-white p-3 sm:grid-cols-[1fr_2fr_120px_auto] sm:items-end">
              <label className="text-xs font-semibold text-ink-soft">{t("d.fabric")}
                <input className={input} list="fabric-suggestions" value={f.fabric} onChange={(e) => setFabric(i, { fabric: e.target.value })} maxLength={60} placeholder="e.g. Lawn" />
              </label>
              <label className="text-xs font-semibold text-ink-soft">{t("d.clothDetails")}
                <input className={input} value={f.description || ''} onChange={(e) => setFabric(i, { description: e.target.value })} maxLength={200} placeholder={t("d.clothPh")} />
              </label>
              <label className="text-xs font-semibold text-ink-soft">{t("d.extra")}
                <input className={input} dir="ltr" type="number" min="0" max="1000" step="0.01" value={f.additional_cost} onChange={(e) => setFabric(i, { additional_cost: e.target.value })} />
              </label>
              <button type="button" onClick={() => set({ available_fabrics: d.available_fabrics.filter((_, j) => j !== i) })} disabled={d.available_fabrics.length === 1}
                className="flex h-11 items-center justify-center gap-1 px-3 text-sm text-rose-700 disabled:invisible" aria-label={t("d.removeFabric", { n: i + 1 })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        {d.available_fabrics.length < 12 && (
          <button type="button" onClick={() => set({ available_fabrics: [...d.available_fabrics, { fabric: '', description: '', additional_cost: 0 }] })} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-rose-700">
            <Plus className="h-4 w-4" aria-hidden="true" /> {t("d.addFabric")}
          </button>
        )}
      </Section>

      <Section n="4" title={t("d.s4")} hint={t("d.s4hint")}>
        <div className="flex flex-wrap gap-2">
          {COLOR_PRESETS.map(c => {
            const on = hasColor(c.name);
            return (
              <button key={c.name} type="button" onClick={() => toggleColor(c)} aria-pressed={on}
                className={`flex items-center gap-2 border px-3 py-2 text-sm ${on ? 'border-ink bg-ink text-cream' : 'border-ink/20 bg-white text-ink hover:border-ink/50'}`}>
                <span className="h-4 w-4 rounded-full border border-ink/20" style={{ backgroundColor: c.hex }} aria-hidden="true" />{t(`color.${c.name}`) === `color.${c.name}` ? c.name : t(`color.${c.name}`)}
              </button>
            );
          })}
          {d.available_colors.filter(c => !COLOR_PRESETS.some(p => p.name.toLowerCase() === c.name.toLowerCase())).map(c => (
            <button key={c.name} type="button" onClick={() => toggleColor(c)} aria-pressed="true" className="flex items-center gap-2 border border-ink bg-ink px-3 py-2 text-sm text-cream">
              <span className="h-4 w-4 rounded-full border border-cream/40" style={{ backgroundColor: c.hex || '#ccc' }} aria-hidden="true" />{c.name} <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-ink-soft">{t("d.anotherColor")}
            <input className={`${input} w-48`} value={customColor.name} onChange={(e) => setCustomColor({ ...customColor, name: e.target.value })} maxLength={40} placeholder="e.g. Emerald"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomColor(); } }} />
          </label>
          <input type="color" value={customColor.hex} onChange={(e) => setCustomColor({ ...customColor, hex: e.target.value })} className="h-11 w-14 border border-ink/20 bg-white" aria-label={t("d.pickColor")} />
          <button type="button" onClick={addCustomColor} className="h-11 border border-ink px-4 text-sm font-semibold">{t("d.addBtn")}</button>
        </div>
        <p className="mt-2 text-sm text-ink-muted">{t("d.chosen", { n: d.available_colors.length })}</p>
      </Section>

      <Section n="5" title={t("d.s5")}>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-ink" checked={embroidery.embroidery_available}
            onChange={(e) => set({ customization_options: { ...embroidery, embroidery_available: e.target.checked } })} />
          {t("d.canEmbroider")}
        </label>
        {embroidery.embroidery_available && (
          <label className="mt-3 block text-xs font-semibold text-ink-soft">{t("d.embExtra")}
            <input className={`${input} w-40`} dir="ltr" type="number" min="0" max="500" step="0.01" value={embroidery.embroidery_cost}
              onChange={(e) => set({ customization_options: { ...embroidery, embroidery_cost: e.target.value } })} />
          </label>
        )}
      </Section>

      <Section n="6" title={t("d.s6")}>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>{t("d.payLabel")}
            <input className={input} dir="ltr" type="number" min="1" max="5000" step="0.01" value={d.tailor_fee} onChange={(e) => set({ tailor_fee: e.target.value })} required />
            <span className="mt-1 block text-xs font-normal text-ink-muted">{t("d.payHint")}</span>
          </label>
          <label className={label}>{t("d.days")}
            <input className={input} dir="ltr" type="number" min="2" max="90" value={d.production_time_days} onChange={(e) => set({ production_time_days: e.target.value })} required />
            <span className="mt-1 block text-xs font-normal text-ink-muted">{t("d.daysHint")}</span>
          </label>
        </div>
        {Number(d.tailor_fee) > 0 && (
          <p className="mt-4 border border-ink/15 bg-white px-4 py-3 text-sm text-ink-soft">
            {t("d.example", { fabric: d.available_fabrics[0]?.fabric || t("d.firstFabric"), amount: money(Number(d.tailor_fee) + firstFabricExtra) })}
            {embroidery.embroidery_available && Number(embroidery.embroidery_cost) > 0 && <> {t("d.withEmb", { amount: money(Number(d.tailor_fee) + firstFabricExtra + Number(embroidery.embroidery_cost)) })}</>}.
            {" "}{t("d.priceSetBy")}
          </p>
        )}
      </Section>

      <div className="sticky bottom-0 mt-10 flex items-center justify-between gap-3 border-t border-ink/15 bg-cream/95 py-4 backdrop-blur" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <button type="button" onClick={onCancel} className="text-sm text-ink-soft hover:text-ink">{t("d.cancel")}</button>
        <button type="submit" disabled={busy || uploading} className="btn-ink disabled:opacity-60">
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t("d.sending")}</> : t("d.send")}
        </button>
      </div>
    </form>
  );
}

function Section({ n, title, hint, children }) {
  return (
    <section className="mt-10">
      <h2 className="flex items-baseline gap-3 border-b border-ink/15 pb-2">
        <span className="text-xs tabular-nums text-ink-muted">0{n}</span>
        <span className="font-display text-2xl">{title}</span>
      </h2>
      {hint && <p className="mt-2 max-w-2xl text-sm text-ink-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
