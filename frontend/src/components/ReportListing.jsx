import React, { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { messages } from "@/api/apiClient";

const REASONS = [
  ["counterfeit", "Fake or copied brand"],
  ["misleading", "Photos or description are misleading"],
  ["unsafe", "Unsafe item"],
  ["stolen", "Stolen goods"],
  ["prohibited", "Not allowed to be sold"],
  ["other", "Something else"]
];

// "Report this listing" — required for online marketplaces (INFORM Consumers Act)
export default function ReportListing({ productId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("misleading");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await messages.reportListing({ product_id: productId, reason, details, email });
      toast.success(r.message);
      setOpen(false);
      setDetails("");
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't send the report");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline">
        <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report this listing
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report this listing</DialogTitle>
            <DialogDescription>Tell us if something about this product looks wrong. We review every report.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">What's the problem?</legend>
              {REASONS.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} className="accent-rose-600" /> {label}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm">Details (optional)
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-ink/20 px-3 py-2 text-base" />
            </label>
            <label className="block text-sm">Your email (optional, if you'd like a reply)
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-11 w-full rounded-md border border-ink/20 px-3 text-base" />
            </label>
            <button type="submit" disabled={busy} className="btn-ink w-full disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Send report"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
