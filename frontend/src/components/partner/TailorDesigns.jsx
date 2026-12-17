import React, { useCallback, useEffect, useRef, useState } from "react";
import { customProducts, upload } from "@/api/apiClient";
import { toast } from "sonner";
import { Loader2, Plus, Camera, X, ArrowLeft, Trash2, Pause, Play, Pencil, Star } from "lucide-react";
import { DESIGN_STYLES, styleLabel, FABRIC_SUGGESTIONS, COLOR_PRESETS, designStatus, money } from "@/lib/designs";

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
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // design object or EMPTY

  const load = useCallback(async () => {
    try {
      setData(await customProducts.mine());
    } catch (error) {
      toast.error("Couldn't load your designs.");
      setData({ designs: [] });
    }
  }, []);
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
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;

  const act = async (fn, ok) => {
    try { await fn(); toast.success(ok); load(); } catch (error) { toast.error(error.response?.data?.error || 'That did not work'); }
  };

  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="font-display text-4xl leading-tight">My designs</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Add the garments you can make, with photos, fabrics and colours. Kamistor checks each design and sets the price customers pay.
            When someone orders one of your designs, the order comes straight to you.
          </p>
        </div>
        <button type="button" onClick={() => setEditing(EMPTY)} className="btn-ink">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a design
        </button>
      </div>

      {data.designs.length === 0 ? (
        <div className="mt-10 border border-dashed border-ink/25 bg-white px-6 py-14 text-center">
          <p className="font-display text-2xl">No designs yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Start with the garment you make best. Good, bright photos of a finished piece help it get approved quickly.
          </p>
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
                    <span className={`inline-block border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${TONES[st.tone]}`}>{st.label}</span>
                    <h2 className="mt-2 font-display text-2xl leading-tight">{d.name}</h2>
                    <p className="text-sm text-ink-muted">{styleLabel(d.style)} · {d.available_fabrics.length} fabric{d.available_fabrics.length === 1 ? '' : 's'} · {d.available_colors.length} colour{d.available_colors.length === 1 ? '' : 's'}</p>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 text-sm">
                      <dt className="text-ink-muted">Your pay</dt><dd className="tabular-nums">{money(d.tailor_fee)}</dd>
                      <dt className="text-ink-muted">Customers pay</dt><dd className="tabular-nums">{d.approval_status === 'approved' ? `from ${money(d.base_price)}` : 'set at review'}</dd>
                      <dt className="text-ink-muted">Orders</dt><dd className="tabular-nums">{d.total_orders}{d.open_orders ? ` (${d.open_orders} in progress)` : ''}</dd>
                    </dl>
                  </div>
                </div>
                {d.approval_status === 'rejected' && d.review_note && (
                  <p className="mx-4 mb-4 border-l-2 border-rose-500 bg-rose-50 px-3 py-2 text-sm text-rose-900"><strong>Kamistor:</strong> {d.review_note}</p>
                )}
                <div className="mt-auto flex flex-wrap border-t border-ink/10 text-sm">
                  <button type="button" onClick={() => setEditing(d)} className="flex flex-1 items-center justify-center gap-2 px-3 py-3 hover:bg-cream">
                    <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                  </button>
                  {d.approval_status === 'approved' && (
                    <button type="button" onClick={() => act(() => customProducts.setMineActive(d.id, !d.is_active), d.is_active ? 'Paused — customers can’t order it for now' : 'Taking orders again')}
                      className="flex flex-1 items-center justify-center gap-2 border-l border-ink/10 px-3 py-3 hover:bg-cream">
                      {d.is_active ? <><Pause className="h-4 w-4" aria-hidden="true" /> Pause</> : <><Play className="h-4 w-4" aria-hidden="true" /> Resume</>}
                    </button>
                  )}
                  <button type="button" onClick={() => window.confirm(`Delete “${d.name}”? This can't be undone.`) && act(() => customProducts.removeMine(d.id), 'Design deleted')}
                    className="flex flex-1 items-center justify-center gap-2 border-l border-ink/10 px-3 py-3 text-rose-700 hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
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
      toast.error(error.response?.data?.error || 'Photo upload failed');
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
    if (!name) return toast.error('Give the colour a name, e.g. “Emerald”');
    if (hasColor(name)) return toast.error('That colour is already in the list');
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
      toast.success('Sent to Kamistor for review. We’ll let you know when it’s live.');
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not save the design');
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
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> My designs
      </button>
      <h1 className="mt-2 font-display text-4xl leading-tight">{isNew ? 'Add a design' : `Edit ${initial.name}`}</h1>
      {!isNew && initial.approval_status === 'approved' && (
        <p className="mt-3 border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Saving changes sends this design back to Kamistor for review. It won’t show in the shop until it’s approved again.
          To stop orders for a while, use <strong>Pause</strong> instead.
        </p>
      )}

      <Section n="1" title="Photos" hint={`Up to ${maxPhotos}. The first photo is the one customers see first. Use daylight and show the whole garment.`}>
        <div className="flex flex-wrap gap-3">
          {d.images.map((url, i) => (
            <div key={url} className="relative h-36 w-28">
              <img src={url} alt={`Design photo ${i + 1}`} className={`h-full w-full object-cover ${i === 0 ? 'ring-2 ring-ink ring-offset-2' : 'border border-ink/15'}`} />
              <button type="button" onClick={() => set({ images: d.images.filter(x => x !== url) })} className="absolute -right-2 -top-2 rounded-full bg-ink p-1.5 text-cream" aria-label={`Remove photo ${i + 1}`}>
                <X className="h-3.5 w-3.5" />
              </button>
              {i === 0 ? (
                <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1 text-center text-[11px] font-semibold text-cream">Main photo</span>
              ) : (
                <button type="button" onClick={() => set({ images: [url, ...d.images.filter(x => x !== url)] })} className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-white/90 py-1 text-[11px] font-semibold text-ink">
                  <Star className="h-3 w-3" aria-hidden="true" /> Make main
                </button>
              )}
            </div>
          ))}
          {d.images.length < maxPhotos && (
            <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="flex h-36 w-28 flex-col items-center justify-center gap-2 border border-dashed border-ink/30 bg-white text-sm text-ink-soft">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Camera className="h-6 w-6" aria-hidden="true" />}
              Add photos
            </button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files?.length && addPhotos(e.target.files)} />
      </Section>

      <Section n="2" title="About the design">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>Design name
            <input className={input} value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} placeholder="e.g. Kandahari embroidered perahan" required />
          </label>
          <label className={label}>Type of garment
            <select className={input} value={d.style} onChange={(e) => set({ style: e.target.value })} required>
              <option value="" disabled>Choose…</option>
              {DESIGN_STYLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
        <label className={`${label} mt-5`}>Details
          <textarea className={`${input} h-36 py-2`} value={d.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} required
            placeholder="Describe the cut and finish: neckline and collar, sleeves, buttons, pockets, embroidery, lining, how it fits." />
          <span className="mt-1 block text-xs font-normal text-ink-muted">{d.description.length}/2000 · at least 20 characters</span>
        </label>
      </Section>

      <Section n="3" title="Fabrics you can make it in" hint="List each cloth you can use, with a short description. “Extra” is added to the price when a customer picks it — and to your pay, because you buy the cloth.">
        <datalist id="fabric-suggestions">{FABRIC_SUGGESTIONS.map(f => <option key={f} value={f} />)}</datalist>
        <div className="space-y-3">
          {d.available_fabrics.map((f, i) => (
            <div key={i} className="grid gap-3 border border-ink/15 bg-white p-3 sm:grid-cols-[1fr_2fr_120px_auto] sm:items-end">
              <label className="text-xs font-semibold text-ink-soft">Fabric
                <input className={input} list="fabric-suggestions" value={f.fabric} onChange={(e) => setFabric(i, { fabric: e.target.value })} maxLength={60} placeholder="e.g. Lawn" />
              </label>
              <label className="text-xs font-semibold text-ink-soft">Cloth details
                <input className={input} value={f.description || ''} onChange={(e) => setFabric(i, { description: e.target.value })} maxLength={200} placeholder="e.g. 100% cotton, light, good for summer" />
              </label>
              <label className="text-xs font-semibold text-ink-soft">Extra ($)
                <input className={input} type="number" min="0" max="1000" step="0.01" value={f.additional_cost} onChange={(e) => setFabric(i, { additional_cost: e.target.value })} />
              </label>
              <button type="button" onClick={() => set({ available_fabrics: d.available_fabrics.filter((_, j) => j !== i) })} disabled={d.available_fabrics.length === 1}
                className="flex h-11 items-center justify-center gap-1 px-3 text-sm text-rose-700 disabled:invisible" aria-label={`Remove fabric ${i + 1}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        {d.available_fabrics.length < 12 && (
          <button type="button" onClick={() => set({ available_fabrics: [...d.available_fabrics, { fabric: '', description: '', additional_cost: 0 }] })} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-rose-700">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add another fabric
          </button>
        )}
      </Section>

      <Section n="4" title="Colours" hint="Tap every colour you can make it in. Customers can only order the colours you choose.">
        <div className="flex flex-wrap gap-2">
          {COLOR_PRESETS.map(c => {
            const on = hasColor(c.name);
            return (
              <button key={c.name} type="button" onClick={() => toggleColor(c)} aria-pressed={on}
                className={`flex items-center gap-2 border px-3 py-2 text-sm ${on ? 'border-ink bg-ink text-cream' : 'border-ink/20 bg-white text-ink hover:border-ink/50'}`}>
                <span className="h-4 w-4 rounded-full border border-ink/20" style={{ backgroundColor: c.hex }} aria-hidden="true" />{c.name}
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
          <label className="text-xs font-semibold text-ink-soft">Another colour
            <input className={`${input} w-48`} value={customColor.name} onChange={(e) => setCustomColor({ ...customColor, name: e.target.value })} maxLength={40} placeholder="e.g. Emerald"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomColor(); } }} />
          </label>
          <input type="color" value={customColor.hex} onChange={(e) => setCustomColor({ ...customColor, hex: e.target.value })} className="h-11 w-14 border border-ink/20 bg-white" aria-label="Pick the colour" />
          <button type="button" onClick={addCustomColor} className="h-11 border border-ink px-4 text-sm font-semibold">Add</button>
        </div>
        <p className="mt-2 text-sm text-ink-muted">{d.available_colors.length} chosen</p>
      </Section>

      <Section n="5" title="Embroidery">
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-ink" checked={embroidery.embroidery_available}
            onChange={(e) => set({ customization_options: { ...embroidery, embroidery_available: e.target.checked } })} />
          I can add embroidery when a customer asks for it
        </label>
        {embroidery.embroidery_available && (
          <label className="mt-3 block text-xs font-semibold text-ink-soft">Extra for embroidery ($)
            <input className={`${input} w-40`} type="number" min="0" max="500" step="0.01" value={embroidery.embroidery_cost}
              onChange={(e) => set({ customization_options: { ...embroidery, embroidery_cost: e.target.value } })} />
          </label>
        )}
      </Section>

      <Section n="6" title="Your pay and time">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>Your pay for this design ($)
            <input className={input} type="number" min="1" max="5000" step="0.01" value={d.tailor_fee} onChange={(e) => set({ tailor_fee: e.target.value })} required />
            <span className="mt-1 block text-xs font-normal text-ink-muted">What you want for making one, before fabric and embroidery extras.</span>
          </label>
          <label className={label}>Days to make it
            <input className={input} type="number" min="2" max="90" value={d.production_time_days} onChange={(e) => set({ production_time_days: e.target.value })} required />
            <span className="mt-1 block text-xs font-normal text-ink-muted">From when Kamistor confirms the order until it's ready to post.</span>
          </label>
        </div>
        {Number(d.tailor_fee) > 0 && (
          <p className="mt-4 border border-ink/15 bg-white px-4 py-3 text-sm text-ink-soft">
            Example: an order in {d.available_fabrics[0]?.fabric || 'the first fabric'} pays you <strong className="text-ink">{money(Number(d.tailor_fee) + firstFabricExtra)}</strong>
            {embroidery.embroidery_available && Number(embroidery.embroidery_cost) > 0 && <> ({money(Number(d.tailor_fee) + firstFabricExtra + Number(embroidery.embroidery_cost))} with embroidery)</>}.
            Kamistor sets the price customers pay when it approves the design.
          </p>
        )}
      </Section>

      <div className="sticky bottom-0 mt-10 flex items-center justify-between gap-3 border-t border-ink/15 bg-cream/95 py-4 backdrop-blur" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <button type="button" onClick={onCancel} className="text-sm text-ink-soft hover:text-ink">Cancel</button>
        <button type="submit" disabled={busy || uploading} className="btn-ink disabled:opacity-60">
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…</> : 'Send for review'}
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
