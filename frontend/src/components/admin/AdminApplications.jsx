import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Scissors, Store, Mail, Phone, MapPin, Globe, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { partners } from "@/api/apiClient";
import PartnerDocuments from "./PartnerDocuments";

const FILTERS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Declined"], ["all", "All"]];

// Tailor and seller applications: check documents, then approve (creates the account) or decline
export default function AdminApplications() {
  const [apps, setApps] = useState(null);
  const [laterDocs, setLaterDocs] = useState([]);
  const [filter, setFilter] = useState("pending");

  const load = useCallback(async () => {
    try {
      const [a, d] = await Promise.all([partners.applications(), partners.pendingDocuments()]);
      setApps(a);
      setLaterDocs(d);
    } catch {
      toast.error("Couldn't load applications");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!apps) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>;
  const list = apps.filter(a => filter === "all" || a.status === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Applications</h1>
        <p className="mt-1 text-gray-600">Tailors and sellers who want to work with Kamistor. Verify their documents, then approve.</p>
      </div>

      {laterDocs.length > 0 && (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="font-semibold text-gray-900">Documents from approved partners to check</h2>
            {Object.entries(laterDocs.reduce((g, d) => ({ ...g, [`${d.owner_role}: ${d.owner}`]: [...(g[`${d.owner_role}: ${d.owner}`] || []), d] }), {})).map(([owner, docs]) => (
              <div key={owner}>
                <p className="mb-1 text-sm font-medium text-gray-700">{owner}</p>
                <PartnerDocuments documents={docs} onChanged={load} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Application status">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === key ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-200"}`}>
            {label} <span className="opacity-70">{apps.filter(a => key === "all" || a.status === key).length}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="py-16 text-center text-gray-500">No applications here.</p>
      ) : (
        list.map(app => <ApplicationCard key={app.id} app={app} onChanged={load} />)
      )}
    </div>
  );
}

function ApplicationCard({ app, onChanged }) {
  const [commission, setCommission] = useState(10);
  const [busy, setBusy] = useState(false);
  const d = app.details || {};
  const isSeller = app.type === "seller";
  const tags = isSeller ? d.product_types : d.specialties;

  const approve = async () => {
    setBusy(true);
    try {
      const result = await partners.approve(app.id, isSeller ? { commission_rate: Number(commission) } : {});
      toast.success(`${isSeller ? "Seller" : "Tailor"} account created${result.username ? ` — username ${result.username}` : ""}. We've emailed them.`);
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't approve");
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    const note = prompt("Reason (optional — included in the email to the applicant):");
    if (note === null) return;
    setBusy(true);
    try {
      await partners.reject(app.id, note);
      toast.success("Application declined");
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't decline");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pink-100 text-pink-700">
              {isSeller ? <Store className="h-5 w-5" aria-hidden="true" /> : <Scissors className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <p className="text-lg font-semibold text-gray-900">{isSeller ? app.business_name : app.full_name}</p>
              <p className="text-sm text-gray-600">{isSeller ? `${app.full_name} · Seller` : "Tailor"} · applied {new Date(app.created_date).toLocaleDateString()}</p>
            </div>
          </div>
          <Badge className={app.status === "pending" ? "bg-amber-100 text-amber-900 hover:bg-amber-100" : app.status === "approved" ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-100" : "bg-gray-100 text-gray-700 hover:bg-gray-100"}>
            {app.status === "pending" ? "Waiting" : app.status === "approved" ? "Approved" : "Declined"}
          </Badge>
        </div>

        <div className="grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
          <a href={`mailto:${app.email}`} className="flex items-center gap-2 hover:text-pink-700"><Mail className="h-4 w-4" aria-hidden="true" />{app.email}</a>
          <a href={`tel:${app.phone}`} className="flex items-center gap-2 hover:text-pink-700"><Phone className="h-4 w-4" aria-hidden="true" />{app.phone}</a>
          <span className="flex items-center gap-2"><MapPin className="h-4 w-4" aria-hidden="true" />{app.city}, {app.state}</span>
          {app.website && <a href={/^https?:/.test(app.website) ? app.website : `https://${app.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 break-all hover:text-pink-700"><Globe className="h-4 w-4" aria-hidden="true" />{app.website}</a>}
        </div>

        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {!isSeller && d.experience_years && <><dt className="text-gray-500">Experience</dt><dd>{d.experience_years} years</dd></>}
          {!isSeller && d.weekly_capacity && <><dt className="text-gray-500">Per week</dt><dd>{d.weekly_capacity} garments</dd></>}
          {!isSeller && <><dt className="text-gray-500">Own machine</dt><dd>{d.own_machine ? "Yes" : "No"}</dd></>}
          {isSeller && d.product_count && <><dt className="text-gray-500">Products</dt><dd>About {d.product_count}</dd></>}
          {isSeller && d.ships_from && <><dt className="text-gray-500">Ships from</dt><dd>{d.ships_from}</dd></>}
        </dl>
        {tags?.length > 0 && <div className="flex flex-wrap gap-1.5">{tags.map(t => <Badge key={t} variant="outline">{t}</Badge>)}</div>}
        {d.about && <p className="rounded-md bg-gray-50 p-3 text-sm text-gray-700">{d.about}</p>}

        <div>
          <p className="mb-2 text-sm font-semibold text-gray-900">Documents</p>
          <PartnerDocuments documents={app.documents} onChanged={onChanged} />
          <p className="mt-2 flex flex-wrap gap-x-4 text-xs">
            {app.verification.required.map(r => (
              <span key={r.doc_type} className={r.approved ? "text-emerald-700" : "text-amber-700"}>
                {r.approved ? "✓" : "•"} {r.label}{r.approved ? " verified" : r.uploaded ? " — check it" : " — missing"}
              </span>
            ))}
          </p>
        </div>

        {app.status === "pending" && (
          <div className="flex flex-wrap items-end gap-3 border-t pt-4">
            {isSeller && (
              <label className="text-sm">
                <span className="block text-gray-600">Commission %</span>
                <Input type="number" min="0" max="50" step="0.5" value={commission} onChange={(e) => setCommission(e.target.value)} className="mt-1 w-24" />
              </label>
            )}
            <Button onClick={approve} disabled={busy || !app.verification.verified} className="bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle2 className="mr-2 h-4 w-4" />Approve & create account
            </Button>
            <Button variant="outline" onClick={decline} disabled={busy}>Decline</Button>
            {!app.verification.verified && <p className="w-full text-xs text-gray-500">Verify the required documents first.</p>}
          </div>
        )}
        {app.status !== "pending" && app.admin_note && <p className="text-sm text-gray-600">Note: {app.admin_note}</p>}
      </CardContent>
    </Card>
  );
}
