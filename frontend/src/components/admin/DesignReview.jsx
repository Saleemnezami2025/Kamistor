import React, { useState } from "react";
import { customProducts } from "@/api/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { styleLabel, designStatus, money } from "@/lib/designs";

const TONE = { amber: "bg-amber-100 text-amber-900", rose: "bg-rose-100 text-rose-900", grey: "bg-gray-100 text-gray-700", green: "bg-emerald-100 text-emerald-900" };

// One tailor design: everything the tailor sent, plus approve-with-price or send-back.
export default function DesignReview({ design, onChanged }) {
  const pending = design.approval_status === "pending";
  const [open, setOpen] = useState(pending);
  const [price, setPrice] = useState(design.base_price > 0 ? String(design.base_price) : "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const st = designStatus(design);
  const fee = Number(design.tailor_fee) || 0;
  const margin = Number(price) - fee;

  const review = async (decision) => {
    setBusy(true);
    try {
      await customProducts.review(design.id, decision === "approve" ? { decision, base_price: Number(price), note } : { decision, note });
      toast.success(decision === "approve" ? "Approved — it's live and the tailor has been told" : "Sent back to the tailor with your note");
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not save the review");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={pending ? "border-2 border-amber-400" : ""}>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start gap-4">
          <img src={design.images?.[0] || design.image} alt="" className="h-28 w-[88px] rounded border object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold">{design.name}</h3>
              <Badge className={TONE[st.tone]}>{st.label}</Badge>
              <Badge variant="outline">Tailor design · {design.maker_name || "tailor"}</Badge>
            </div>
            <p className="mt-1 text-sm text-gray-600">
              {styleLabel(design.style)} · tailor asks <strong>{money(fee)}</strong>
              {design.approval_status === "approved" && <> · customers pay from <strong>{money(design.base_price)}</strong></>}
              {" "}· {design.production_time_days} days · {design.open_orders || 0} open orders
            </p>
            <p className="text-xs text-gray-500">{design.tailor_email}</p>
          </div>
          <Button variant="outline" onClick={() => setOpen(o => !o)}>{open ? "Close" : pending ? "Review" : "Details"}</Button>
        </div>

        {open && (
          <div className="mt-5 space-y-5 border-t pt-5">
            {design.images?.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {design.images.map(url => (
                  <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="" className="h-48 w-36 shrink-0 rounded border object-cover" /></a>
                ))}
              </div>
            )}
            <p className="whitespace-pre-line text-sm text-gray-800">{design.description}</p>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Fabrics</p>
                <ul className="mt-2 divide-y rounded border text-sm">
                  {design.available_fabrics.map(f => (
                    <li key={f.fabric} className="flex justify-between gap-3 px-3 py-2">
                      <span><strong>{f.fabric}</strong>{f.description && <span className="text-gray-600"> — {f.description}</span>}</span>
                      <span className="shrink-0 tabular-nums">{Number(f.additional_cost) ? `+${money(f.additional_cost)}` : "included"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Colours</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {design.available_colors.map(c => (
                    <span key={c.name} className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
                      <span className="h-3 w-3 rounded-full border" style={{ backgroundColor: c.hex || "#ccc" }} />{c.name}
                    </span>
                  ))}
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">Embroidery</p>
                <p className="mt-1 text-sm">{design.customization_options?.embroidery_available ? `Offered · +${money(design.customization_options.embroidery_cost)}` : "Not offered"}</p>
              </div>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-700">
                Fabric and embroidery extras are added to both the customer price and the tailor's pay. Kamistor keeps the
                difference between the price you set and the tailor's {money(fee)}.
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <Label htmlFor={`price-${design.id}`}>Customer price ($)</Label>
                  <Input id={`price-${design.id}`} type="number" min={fee} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-36" />
                </div>
                {price !== "" && (
                  <p className={`pb-2 text-sm ${margin < 0 ? "text-red-600" : "text-gray-700"}`}>
                    Kamistor keeps {money(margin)}{Number(price) > 0 && margin >= 0 ? ` (${Math.round((margin / Number(price)) * 100)}%)` : ""}
                  </p>
                )}
              </div>
              <div className="mt-3">
                <Label htmlFor={`note-${design.id}`}>Note to the tailor {pending ? "(needed when sending back)" : ""}</Label>
                <Textarea id={`note-${design.id}`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="e.g. Please add a photo of the back and the embroidery close up" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button disabled={busy || !(Number(price) > 0) || margin < 0} onClick={() => review("approve")} className="bg-emerald-700 hover:bg-emerald-800">
                  {design.approval_status === "approved" ? "Save new price" : "Approve and publish"}
                </Button>
                <Button variant="outline" disabled={busy || !note.trim()} onClick={() => review("reject")} className="border-red-300 text-red-700 hover:bg-red-50">
                  Send back for changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
