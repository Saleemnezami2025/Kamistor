import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, Eye, EyeOff, LayoutGrid, Pencil, Tag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { homeTiles } from "@/api/apiClient";
import { Category } from "@/api/entities";
import { UploadFile } from "@/api/integrations";
import CategoryCircle from "../CategoryCircle";

// The round "Shop by category" photos on the home page, shown inside Admin -> Categories.
// Circles that belong to a category are switched on in the category itself and follow its name,
// photo and address; here they can only be put in order. Special links (Made to Measure…) are edited here.
const EXTRA_LINKS = [
  { label: "Made to Measure", link: "/CustomClothing" },
  { label: "All clothing", link: "/shop" }
];
const MAX_MB = 10;

function TileEditor({ tile, linkOptions, first, last, onSaved, onMove, onRemove }) {
  const isNew = !tile.id;
  const [draft, setDraft] = useState(tile);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  useEffect(() => setDraft(tile), [tile]);

  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));
  const changed = isNew || ["name", "link", "image", "alt", "is_active"].some(k => (draft[k] ?? "") !== (tile[k] ?? ""));
  const known = linkOptions.some(o => o.link === draft.link);

  const upload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose a photo (JPG, PNG or WebP)");
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`That photo is over ${MAX_MB} MB. Please choose a smaller one.`);
    setUploading(true);
    try {
      const { url } = await UploadFile({ file });
      set("image", url);
      toast.success("Photo uploaded — press Save to put it on the home page");
    } catch (error) {
      toast.error(error.response?.data?.error || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const body = { name: draft.name, link: draft.link, image: draft.image, alt: draft.alt || "", is_active: draft.is_active !== false };
      if (isNew) await homeTiles.create(body); else await homeTiles.update(tile.id, body);
      toast.success(isNew ? "Circle added to the home page" : "Saved");
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`grid gap-5 rounded-xl border p-4 sm:grid-cols-[160px_1fr] sm:p-5 ${draft.is_active === false ? "border-dashed border-gray-300 bg-gray-50" : "border-gray-200 bg-white"}`}>
      {/* preview, exactly as on the home page */}
      <div className={`group text-center ${draft.is_active === false ? "opacity-50" : ""}`}>
        <div className="mx-auto w-[140px]">
          <CategoryCircle image={draft.image} alt={draft.alt} name={draft.name || "Name"} hint={draft.is_active === false ? "Hidden" : "Shop now →"} />
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="font-medium text-gray-800">Name</span>
            <Input value={draft.name || ""} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Men's Shalwar Kameez" className="mt-1" />
          </label>
          <label className="text-sm">
            <span className="font-medium text-gray-800">Opens</span>
            <select
              value={known ? draft.link : "__other"}
              onChange={(e) => set("link", e.target.value === "__other" ? "/" : e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {linkOptions.map(o => <option key={o.link} value={o.link}>{o.label}</option>)}
              <option value="__other">Another page…</option>
            </select>
            {!known && (
              <Input value={draft.link || ""} onChange={(e) => set("link", e.target.value)} placeholder="/women/suits" className="mt-2" aria-label="Page address" />
            )}
          </label>
        </div>

        <div className="text-sm">
          <span className="font-medium text-gray-800">Photo</span>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} aria-label={`Upload a photo for ${draft.name || "this circle"}`} />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading} className="shrink-0">
              {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-2 h-4 w-4" />}
              {uploading ? "Uploading…" : "Upload photo"}
            </Button>
            <Input value={draft.image || ""} onChange={(e) => set("image", e.target.value)} placeholder="…or paste an image link (https://…)" aria-label="Image link" />
          </div>
          <p className="mt-1 text-xs text-gray-500">Square photos look best. Keep the face in the top half — the circle crops from the top.</p>
        </div>

        <label className="block text-sm">
          <span className="font-medium text-gray-800">Photo description</span>
          <span className="ml-1 text-xs text-gray-500">(read out to blind visitors and used by Google)</span>
          <Input value={draft.alt || ""} maxLength={200} onChange={(e) => set("alt", e.target.value)} placeholder="e.g. Man in a white embroidered kurta" className="mt-1" />
        </label>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button type="button" onClick={save} disabled={busy || !changed} className="bg-gray-900 hover:bg-gray-800">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isNew ? "Add to home page" : "Save"}
          </Button>
          <Button type="button" variant="outline" onClick={() => set("is_active", draft.is_active === false)}>
            {draft.is_active === false ? <><Eye className="mr-2 h-4 w-4" /> Show</> : <><EyeOff className="mr-2 h-4 w-4" /> Hide</>}
          </Button>
          {!isNew && (
            <>
              <Button type="button" variant="ghost" size="icon" onClick={() => onMove(-1)} disabled={first} aria-label={`Move ${tile.name} earlier`}><ArrowUp className="h-4 w-4" /></Button>
              <Button type="button" variant="ghost" size="icon" onClick={() => onMove(1)} disabled={last} aria-label={`Move ${tile.name} later`}><ArrowDown className="h-4 w-4" /></Button>
            </>
          )}
          <Button type="button" variant="ghost" onClick={onRemove} className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="mr-2 h-4 w-4" /> {isNew ? "Cancel" : "Delete"}
          </Button>
          {changed && !isNew && <span className="w-full text-xs text-amber-700">Unsaved changes</span>}
        </div>
      </div>
    </div>
  );
}

// A circle that comes from a category: order it here, edit it in the category
function CategoryTileRow({ tile, first, last, onMove, onEdit, onRemove }) {
  const hidden = tile.category_active === false;
  return (
    <div className={`flex flex-wrap items-center gap-4 rounded-xl border p-3 sm:p-4 ${hidden ? "border-dashed border-gray-300 bg-gray-50" : "border-gray-200 bg-white"}`}>
      <div className={`w-[84px] shrink-0 ${hidden ? "opacity-50" : ""}`}><CategoryCircle image={tile.image} alt={tile.alt} name="" hint="" /></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900">{tile.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-sm text-gray-600">
          <Tag className="h-3.5 w-3.5" aria-hidden="true" /> Category: {tile.category_name} · opens {tile.link}
          {tile.label && <span className="text-gray-500">· homepage label “{tile.label}”</span>}
        </p>
        {hidden && <p className="mt-1 text-xs font-medium text-amber-700">Not showing — the category is switched off</p>}
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" onClick={() => onMove(-1)} disabled={first} aria-label={`Move ${tile.name} earlier`}><ArrowUp className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" onClick={() => onMove(1)} disabled={last} aria-label={`Move ${tile.name} later`}><ArrowDown className="h-4 w-4" /></Button>
        <Button type="button" variant="outline" size="sm" onClick={onEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit category</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-red-600 hover:bg-red-50 hover:text-red-700">Take off homepage</Button>
      </div>
    </div>
  );
}

export default function AdminHomeTiles({ embedded = false, onEditCategory, refreshKey = 0, onChanged }) {
  const [tiles, setTiles] = useState(null);
  const [adding, setAdding] = useState(false);
  const [categories, setCategories] = useState([]);

  const load = useCallback(() => homeTiles.all().then(setTiles).catch(() => toast.error("Couldn't load the home page circles")), []);
  useEffect(() => {
    load();
    Category.list().then(setCategories).catch(() => {});
  }, [load, refreshKey]);

  // Every category page, plus a few other useful pages
  const linkOptions = useMemo(() => {
    const opts = [];
    const mains = categories.filter(c => !c.parent_category);
    for (const m of mains) {
      opts.push({ label: m.name, link: `/${m.slug}` });
      for (const s of categories.filter(c => c.parent_category === m.slug)) opts.push({ label: `${m.name} › ${s.name}`, link: `/${m.slug}/${s.slug}` });
    }
    return [...opts, ...EXTRA_LINKS];
  }, [categories]);

  const move = async (index, dir) => {
    const next = [...tiles];
    const [t] = next.splice(index, 1);
    next.splice(index + dir, 0, t);
    setTiles(next);
    try {
      await homeTiles.reorder(next.map(x => x.id));
    } catch {
      toast.error("Couldn't change the order");
      load();
    }
  };

  const remove = async (tile) => {
    if (!confirm(`Remove "${tile.name}" from the home page?`)) return;
    try {
      if (tile.from_category) await Category.setHomepage(tile.category_id, { show_on_home: false });
      else await homeTiles.remove(tile.id);
      toast.success("Removed from the home page");
      load();
      onChanged?.();
    } catch {
      toast.error("Couldn't remove it");
    }
  };

  const shown = (tiles || []).filter(t => t.is_active !== false && t.category_active !== false && t.image);

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Homepage</h1>
          <p className="mt-1 text-gray-600">Change the round category photos on the home page.</p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><LayoutGrid className="h-5 w-5" /> Homepage circles</CardTitle>
          <CardDescription>
            This is how the “Shop by category” row looks on the home page. To add a category, switch on <strong>Show on homepage</strong> in the category below.
            Six circles fill the row on a computer; on phones visitors swipe sideways.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tiles === null ? (
            <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">No circles are showing. The home page will use Kamistor's standard six until you add or show one.</p>
          ) : (
            <ul className="flex gap-6 overflow-x-auto rounded-xl bg-[#FFF9FB] px-4 pb-4 pt-5">
              {shown.map(t => (
                <li key={t.id} className="group w-[130px] shrink-0 text-center">
                  <CategoryCircle image={t.image} alt={t.alt} name={t.name} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {tiles !== null && (
        <div className="space-y-4">
          {tiles.map((t, i) => t.from_category ? (
            <CategoryTileRow
              key={t.id}
              tile={t}
              first={i === 0}
              last={i === tiles.length - 1}
              onMove={(dir) => move(i, dir)}
              onEdit={() => onEditCategory?.(t.category_id)}
              onRemove={() => remove(t)}
            />
          ) : (
            <TileEditor
              key={t.id}
              tile={t}
              linkOptions={linkOptions}
              first={i === 0}
              last={i === tiles.length - 1}
              onSaved={load}
              onMove={(dir) => move(i, dir)}
              onRemove={() => remove(t)}
            />
          ))}
          {adding ? (
            <TileEditor
              tile={{ name: "", link: linkOptions[0]?.link || "/women", image: "", alt: "", is_active: true }}
              linkOptions={linkOptions}
              first
              last
              onSaved={() => { setAdding(false); load(); }}
              onMove={() => {}}
              onRemove={() => setAdding(false)}
            />
          ) : (
            <Button type="button" variant="outline" onClick={() => setAdding(true)} className="w-full border-dashed py-6">
              <Plus className="mr-2 h-4 w-4" /> Add a special link (a page that isn't a category, e.g. Made to Measure)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
