import React, { useEffect, useRef, useState } from "react";
import { X, Camera, Upload, Loader2, Download, RotateCcw, ShieldCheck, Lock } from "lucide-react";
import { tryOn, API_URL } from "@/api/apiClient";

// Fitting room. Two engines:
//  - "device" (default, free): runs entirely in the shopper's browser — their photo never leaves the device.
//  - "ai": a paid AI service (FASHN) when FASHN_API_KEY is configured on the server.
const MAX_SIDE = 1536;

const toJpegDataUrl = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    resolve(canvas.toDataURL("image/jpeg", 0.9));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
  img.src = url;
});

export default function TryOnModal({ product, imageIndex = 0, onClose, onAddToBag }) {
  const [engine, setEngine] = useState(null); // 'device' | 'ai'
  const [photo, setPhoto] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState("choose"); // choose | working | done | error
  const [stage, setStage] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [adjust, setAdjust] = useState({ scale: 1, shiftY: 0 });
  const fitting = useRef(null);
  const productImage = (product.images || [])[imageIndex] || (product.images || [])[0];

  useEffect(() => {
    tryOn.config().then(c => setEngine(c.enabled ? "ai" : "device")).catch(() => setEngine("device"));
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Re-render instantly when the shopper fine-tunes the fit
  useEffect(() => {
    if (state === "done" && engine === "device" && fitting.current) {
      setResult(fitting.current.render(adjust));
    }
  }, [adjust, state, engine]);

  const choose = async (file) => {
    if (!file) return;
    setError("");
    try {
      setPhoto(await toJpegDataUrl(file));
      if (state === "error") setState("choose");
    } catch (e) {
      setError("We couldn't open that photo. Please choose a JPG or PNG.");
    }
  };

  const runOnDevice = async () => {
    setStage("Preparing the fitting room (first time only)…");
    const { prepareFitting, loadFittingRoom } = await import("@/lib/tryon2d");
    await loadFittingRoom();
    setStage(`Fitting ${product.name} to you…`);
    // let the message paint before the heavy work
    await new Promise(r => setTimeout(r, 50));
    fitting.current = await prepareFitting(photo, `${API_URL}/try-on/garment/${product.id}?i=${imageIndex}`);
    setAdjust({ scale: 1, shiftY: 0 });
    setResult(fitting.current.render({ scale: 1, shiftY: 0 }));
  };

  const runWithAi = async () => {
    setStage(`Dressing you in ${product.name}…`);
    const { id } = await tryOn.start(product.id, photo);
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const s = await tryOn.status(id);
      if (s.status === "completed" && s.image) { setResult(s.image); return; }
      if (s.status === "failed") throw new Error(s.error);
    }
    throw new Error("This is taking longer than usual. Please try again.");
  };

  const start = async () => {
    setState("working");
    setError("");
    try {
      if (engine === "ai") await runWithAi(); else await runOnDevice();
      setState("done");
    } catch (e) {
      setError(e.response?.data?.error || e.message || "Something went wrong. Please try again.");
      setState("error");
    }
  };

  const savePicture = () => {
    const a = document.createElement("a");
    a.href = result;
    a.download = `kamistor-${product.name.replace(/\W+/g, "-").toLowerCase()}.jpg`;
    a.target = "_blank";
    a.click();
  };

  const canStart = photo && (engine === "device" || agreed);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="tryon-title" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-rose-100 bg-white px-5 py-4">
          <div>
            <h2 id="tryon-title" className="font-display text-2xl text-ink">Fitting room</h2>
            <p className="text-xs text-ink-muted">{product.name}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-rose-50" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {engine === null && <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-rose-600" /></div>}

          {engine && (state === "choose" || state === "error") && (
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-ink">1. Your photo</p>
                <label className="mt-2 flex aspect-[3/4] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/60 text-center hover:border-rose-400">
                  {photo ? (
                    <img src={photo} alt="Your photo" className="h-full w-full object-cover" />
                  ) : (
                    <span className="px-6">
                      <Upload className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
                      <span className="mt-2 block text-sm font-semibold text-ink">Upload or take a photo</span>
                      <span className="mt-1 block text-xs text-ink-muted">Stand straight facing the camera, waist-up or full body, arms slightly away from your sides</span>
                    </span>
                  )}
                  <input type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
                </label>
                {photo && (
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-rose-600">
                    <Camera className="h-4 w-4" aria-hidden="true" /> Use a different photo
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
                  </label>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">2. The piece</p>
                <div className="mt-2 aspect-[3/4] overflow-hidden rounded-xl bg-rose-50">
                  {productImage && <img src={productImage} alt={product.name} className="h-full w-full object-cover" />}
                </div>
              </div>

              <div className="md:col-span-2">
                {engine === "device" ? (
                  <p className="flex items-start gap-2 rounded-lg border border-rose-100 bg-rose-50/50 p-3 text-sm text-ink-soft">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                    Private: your photo stays on this device. It isn't uploaded or saved anywhere.
                  </p>
                ) : (
                  <label className="flex items-start gap-3 rounded-lg border border-rose-100 bg-rose-50/50 p-3 text-sm text-ink-soft">
                    <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-rose-600" />
                    <span>
                      <ShieldCheck className="mr-1 inline h-4 w-4 text-rose-600" aria-hidden="true" />
                      I agree to send my photo to Kamistor's try-on partner (FASHN) to create this picture. Kamistor doesn't keep my photo,
                      and the result is deleted within 3 days. I'm 18 or older and this is a photo of me.
                    </span>
                  </label>
                )}
                {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
                <button
                  type="button"
                  onClick={start}
                  disabled={!canStart}
                  className="mt-4 h-12 w-full rounded-full bg-rose-600 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(194,24,91,0.7)] hover:bg-rose-700 disabled:opacity-40"
                >
                  Try it on
                </button>
              </div>
            </div>
          )}

          {engine && state === "working" && (
            <div className="flex flex-col items-center py-14 text-center">
              <div className="relative h-40 w-32 overflow-hidden rounded-xl">
                <img src={photo} alt="" className="h-full w-full object-cover opacity-60" />
                <div className="absolute inset-x-0 h-1/3 animate-pulse bg-gradient-to-b from-transparent via-white/70 to-transparent" />
              </div>
              <Loader2 className="mt-5 h-6 w-6 animate-spin text-rose-600" aria-hidden="true" />
              <p className="mt-3 font-semibold text-ink" role="status">{stage}</p>
            </div>
          )}

          {engine && state === "done" && result && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                <figure>
                  <img src={photo} alt="Your photo" className="aspect-[3/4] w-full rounded-xl object-cover" />
                  <figcaption className="mt-1 text-center text-xs text-ink-muted">Before</figcaption>
                </figure>
                <figure>
                  <img src={result} alt={`You wearing ${product.name}`} className="aspect-[3/4] w-full rounded-xl object-cover ring-2 ring-rose-300" />
                  <figcaption className="mt-1 text-center text-xs font-semibold text-rose-600">Wearing {product.name}</figcaption>
                </figure>
              </div>

              {engine === "device" && (
                <div className="mt-4 grid gap-4 rounded-xl bg-rose-50/60 p-4 sm:grid-cols-2">
                  <label className="text-sm text-ink">
                    <span className="flex justify-between"><span className="font-semibold">Size</span><span className="text-ink-muted">{Math.round(adjust.scale * 100)}%</span></span>
                    <input type="range" min="0.85" max="1.15" step="0.01" value={adjust.scale}
                      onChange={(e) => setAdjust(a => ({ ...a, scale: Number(e.target.value) }))} className="mt-2 w-full accent-rose-600" />
                  </label>
                  <label className="text-sm text-ink">
                    <span className="flex justify-between"><span className="font-semibold">Position</span><span className="text-ink-muted">{adjust.shiftY > 0 ? 'lower' : adjust.shiftY < 0 ? 'higher' : 'centred'}</span></span>
                    <input type="range" min="-0.2" max="0.2" step="0.01" value={adjust.shiftY}
                      onChange={(e) => setAdjust(a => ({ ...a, shiftY: Number(e.target.value) }))} className="mt-2 w-full accent-rose-600" />
                  </label>
                </div>
              )}

              <p className="mt-3 text-center text-xs text-ink-muted">
                A preview to help you imagine the look — fabric drape, colour and fit will look a little different in real life.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {onAddToBag && (
                  <button type="button" onClick={() => { onAddToBag(); onClose(); }} className="h-12 rounded-full bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700">
                    Add to bag
                  </button>
                )}
                <button type="button" onClick={savePicture} className="flex h-12 items-center justify-center gap-2 rounded-full border border-rose-200 text-sm font-semibold text-ink hover:bg-rose-50">
                  <Download className="h-4 w-4" aria-hidden="true" /> Save picture
                </button>
                <button type="button" onClick={() => { setState("choose"); setResult(null); fitting.current = null; }} className="flex h-12 items-center justify-center gap-2 rounded-full border border-rose-200 text-sm font-semibold text-ink hover:bg-rose-50">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try another photo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
