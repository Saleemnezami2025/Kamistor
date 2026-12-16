import React, { useState } from "react";
import { FileText, Eye, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { partners } from "@/api/apiClient";

const STATUS_STYLE = {
  approved: "bg-emerald-100 text-emerald-900",
  pending: "bg-amber-100 text-amber-900",
  rejected: "bg-red-100 text-red-800"
};
const STATUS_LABEL = { approved: "Verified", pending: "To check", rejected: "Rejected" };

// Admin: view a partner's private documents and approve or reject each one
export default function PartnerDocuments({ documents, onChanged }) {
  const [busy, setBusy] = useState(null);

  const open = (id) => partners.openDocument(id).catch(() => toast.error("Couldn't open the document"));

  const review = async (doc, status) => {
    let note;
    if (status === "rejected") {
      note = prompt("Why isn't this document accepted? (sent to the person)");
      if (note === null) return;
    }
    setBusy(doc.id);
    try {
      await partners.reviewDocument(doc.id, status, note);
      onChanged?.();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save");
    } finally {
      setBusy(null);
    }
  };

  if (!documents?.length) return <p className="text-sm text-gray-500">No documents uploaded.</p>;

  return (
    <ul className="divide-y rounded-md border">
      {documents.map(d => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
          <FileText className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-gray-900">{d.label}</span>
            <span className="block truncate text-xs text-gray-500">{d.original_name} · {new Date(d.created_date).toLocaleDateString()}</span>
            {d.review_note && <span className="block text-xs text-red-700">{d.review_note}</span>}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[d.status]}`}>{STATUS_LABEL[d.status]}</span>
          <Button size="sm" variant="outline" onClick={() => open(d.id)}><Eye className="mr-1 h-4 w-4" />View</Button>
          {d.status !== "approved" && (
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={busy === d.id} onClick={() => review(d, "approved")}>
              <Check className="mr-1 h-4 w-4" />Verify
            </Button>
          )}
          {d.status !== "rejected" && (
            <Button size="sm" variant="ghost" disabled={busy === d.id} onClick={() => review(d, "rejected")} aria-label="Reject document">
              <X className="h-4 w-4 text-red-600" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
