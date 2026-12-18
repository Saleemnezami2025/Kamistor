import React, { useEffect, useState, useCallback } from "react";
import { Loader2, CheckCircle2, Clock, XCircle, Upload, Lock, FileText } from "lucide-react";
import { toast } from "sonner";
import { partners } from "@/api/apiClient";
import { usePartnerT } from "@/lib/i18n/partner";

const STATUS = {
  approved: { icon: CheckCircle2, label: "doc.verified", cls: "text-emerald-700" },
  pending: { icon: Clock, label: "doc.checking", cls: "text-gold" },
  rejected: { icon: XCircle, label: "doc.notAccepted", cls: "text-rose-600" }
};

const UPLOADABLE = ["photo_id", "seller_permit", "w9", "proof_of_address", "other"];

// Tailor / seller verification documents: checklist, status of each upload, and upload more
export default function DocumentsPanel({ partnerType }) {
  const { t, lang, date } = usePartnerT();
  // Document names from the server are English; in another language use our own wording
  const docName = (type, fallback) => (lang === "en" ? fallback : t(`doctype.${type}`));
  const [data, setData] = useState(null);
  const [docType, setDocType] = useState("w9");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => partners.myDocuments().then(setData).catch(() => toast.error(t("doc.loadFail"))), [t]);
  useEffect(() => { load(); }, [load]);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append(`doc_${docType}`, file);
      await partners.uploadDocuments(form);
      toast.success(t("doc.uploaded"));
      setFile(null);
      e.target.reset();
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || t("doc.uploadFail"));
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
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t("doc.verification")}</h2>
        <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
          {[...v.required.map(r => ({ ...r, why: t("doc.reqAccount") })), ...v.payout.map(r => ({ ...r, why: t("doc.reqPay") }))].map(r => (
            <li key={r.doc_type} className="flex items-center justify-between gap-4 px-4 py-3">
              <span>
                <span className="block font-medium">{docName(r.doc_type, r.label)}</span>
                <span className="text-xs text-ink-muted">{r.why}</span>
              </span>
              <span className={`text-sm font-semibold ${r.approved ? "text-emerald-700" : r.uploaded ? "text-gold" : "text-rose-600"}`}>
                {r.approved ? t("doc.verified") : r.uploaded ? t("doc.checking") : t("doc.missing")}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted rtl:tracking-normal">{t("doc.yours")}</h2>
        {data.documents.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{t("doc.none")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10 bg-white">
            {data.documents.map(d => {
              const s = STATUS[d.status] || STATUS.pending;
              return (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <FileText className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <button type="button" onClick={() => partners.openDocument(d.id).catch(() => toast.error(t("doc.openFail")))} className="min-w-0 flex-1 text-start">
                    <span className="block font-medium">{docName(d.doc_type, d.label)}</span>
                    <span className="block truncate text-xs text-ink-muted">{d.original_name} · {date(d.created_date, { year: "numeric", month: "short", day: "numeric" })}</span>
                    {d.status === "rejected" && d.review_note && <span className="mt-1 block text-xs text-rose-600">{d.review_note}</span>}
                  </button>
                  <span className={`flex items-center gap-1 text-sm font-medium ${s.cls}`}>
                    <s.icon className="h-4 w-4" aria-hidden="true" /> {t(s.label)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <form onSubmit={upload} className="border border-ink/15 bg-white p-4">
        <h2 className="font-semibold">{t("doc.uploadTitle")}</h2>
        <label htmlFor="doc-type" className="mt-3 block text-sm text-ink-soft">{t("doc.label")}</label>
        <select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value)} className="mt-1 h-12 w-full border border-ink/20 bg-white px-3 text-base">
          {types.map(type => <option key={type} value={type}>{docName(type, data.doc_types[type])}</option>)}
        </select>
        <label htmlFor="doc-file" className="mt-3 block text-sm text-ink-soft">{t("doc.file")}</label>
        <input id="doc-file" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-sm" required />
        <button type="submit" disabled={busy || !file} className="btn-ink mt-4 inline-flex items-center gap-2 disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />} {t("doc.upload")}
        </button>
        <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t("doc.private")}
        </p>
      </form>
    </div>
  );
}
