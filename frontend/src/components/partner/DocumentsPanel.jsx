import React, { useEffect, useState, useCallback } from "react";
import { Loader2, CheckCircle2, Clock, XCircle, Upload, Lock, FileText } from "lucide-react";
import { toast } from "sonner";
import { partners } from "@/api/apiClient";

const STATUS = {
  approved: { icon: CheckCircle2, label: "Verified", cls: "text-emerald-700" },
  pending: { icon: Clock, label: "Being checked", cls: "text-gold" },
  rejected: { icon: XCircle, label: "Not accepted", cls: "text-rose-600" }
};

const UPLOADABLE = ["photo_id", "seller_permit", "w9", "proof_of_address", "other"];

// Tailor / seller verification documents: checklist, status of each upload, and upload more
export default function DocumentsPanel({ partnerType }) {
  const [data, setData] = useState(null);
  const [docType, setDocType] = useState("w9");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => partners.myDocuments().then(setData).catch(() => toast.error("Couldn't load your documents.")), []);
  useEffect(() => { load(); }, [load]);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append(`doc_${docType}`, file);
      await partners.uploadDocuments(form);
      toast.success("Uploaded — we'll check it soon");
      setFile(null);
      e.target.reset();
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const v = data.verification;
  const types = UPLOADABLE.filter(t => partnerType === "seller" || t !== "seller_permit");

  return (
    <div className="space-y-8 pt-6">
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Verification</h2>
        <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
          {[...v.required.map(r => ({ ...r, why: "Required for your account" })), ...v.payout.map(r => ({ ...r, why: "Needed before we can pay you" }))].map(r => (
            <li key={r.doc_type} className="flex items-center justify-between gap-4 px-4 py-3">
              <span>
                <span className="block font-medium">{r.label}</span>
                <span className="text-xs text-ink-muted">{r.why}</span>
              </span>
              <span className={`text-sm font-semibold ${r.approved ? "text-emerald-700" : r.uploaded ? "text-gold" : "text-rose-600"}`}>
                {r.approved ? "Verified" : r.uploaded ? "Being checked" : "Missing"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Your documents</h2>
        {data.documents.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No documents yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
            {data.documents.map(d => {
              const s = STATUS[d.status] || STATUS.pending;
              return (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <FileText className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <button type="button" onClick={() => partners.openDocument(d.id).catch(() => toast.error("Couldn't open the file"))} className="min-w-0 flex-1 text-left">
                    <span className="block font-medium">{d.label}</span>
                    <span className="block truncate text-xs text-ink-muted">{d.original_name} · {new Date(d.created_date).toLocaleDateString()}</span>
                    {d.status === "rejected" && d.review_note && <span className="mt-1 block text-xs text-rose-600">{d.review_note}</span>}
                  </button>
                  <span className={`flex items-center gap-1 text-sm font-medium ${s.cls}`}>
                    <s.icon className="h-4 w-4" aria-hidden="true" /> {s.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <form onSubmit={upload} className="border border-ink/15 bg-white p-4">
        <h2 className="font-semibold">Upload a document</h2>
        <label htmlFor="doc-type" className="mt-3 block text-sm text-ink-soft">Document</label>
        <select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value)} className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base">
          {types.map(t => <option key={t} value={t}>{data.doc_types[t]}</option>)}
        </select>
        <label htmlFor="doc-file" className="mt-3 block text-sm text-ink-soft">Photo or PDF (up to 10 MB)</label>
        <input id="doc-file" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-sm" required />
        <button type="submit" disabled={busy || !file} className="btn-ink mt-4 inline-flex items-center gap-2 disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />} Upload
        </button>
        <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Documents are stored privately and only the Kamistor team can see them.
        </p>
      </form>
    </div>
  );
}
