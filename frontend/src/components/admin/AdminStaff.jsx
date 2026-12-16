import React, { useState, useEffect } from "react";
import { Staff } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, UserPlus, KeyRound, Copy, ShieldCheck, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { partners } from "@/api/apiClient";
import PartnerDocuments from "./PartnerDocuments";
import { money } from "../partner/MonthlyStatement";

const EMPTY = { full_name: "", username: "", email: "", phone: "", password: "", role: "tailor" };

// A readable random password the admin can pass on to a tailor
const generatePassword = () => {
  const words = ['silk', 'linen', 'cotton', 'needle', 'thread', 'button', 'collar', 'sleeve', 'hem', 'pleat'];
  const pick = () => words[Math.floor(Math.random() * words.length)];
  return `${pick()}-${pick()}-${Math.floor(100 + Math.random() * 900)}`;
};

export default function AdminStaff() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [docsFor, setDocsFor] = useState(null);
  const [docs, setDocs] = useState(null);

  const openDocs = async (member) => {
    setDocsFor(member);
    setDocs(null);
    try {
      setDocs((await partners.userDocuments(member.id)).documents);
    } catch {
      toast.error("Couldn't load documents");
    }
  };

  const load = async () => {
    try {
      setStaff(await Staff.list());
    } catch (error) {
      toast.error("Failed to load staff");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const member = await Staff.create(form);
      setCreated({ username: member.username, password: form.password, name: member.full_name });
      setForm(EMPTY);
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't create the account");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member) => {
    try {
      await Staff.update(member.id, { is_active: !member.is_active });
      toast.success(member.is_active ? `${member.full_name} can no longer sign in` : `${member.full_name} can sign in again`);
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || "Update failed");
    }
  };

  const resetPassword = async (member) => {
    const password = generatePassword();
    try {
      await Staff.update(member.id, { password });
      setCreated({ username: member.username || member.email, password, name: member.full_name, reset: true });
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't reset the password");
    }
  };

  const atelierUrl = `${window.location.origin}/Atelier`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Tailors & Staff</h2>
        <p className="text-gray-600">
          Tailors sign in at <a href={atelierUrl} target="_blank" rel="noreferrer" className="font-medium underline">{atelierUrl}</a> and only see the orders you assign them.
        </p>
      </div>

      {created && (
        <Card className="border-emerald-300 bg-emerald-50">
          <CardContent className="p-5">
            <p className="font-semibold text-emerald-900">
              {created.reset ? `New password for ${created.name}` : `Account created for ${created.name}`}
            </p>
            <p className="mt-1 text-sm text-emerald-900">Give them these details. The password won't be shown again.</p>
            <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-sm">
              <span>Username: <strong>{created.username}</strong></span>
              <span>Password: <strong>{created.password}</strong></span>
              <Button size="sm" variant="outline" onClick={() => {
                navigator.clipboard.writeText(`Kamistor Atelier\n${atelierUrl}\nUsername: ${created.username}\nPassword: ${created.password}`);
                toast.success("Copied");
              }}>
                <Copy className="mr-2 h-4 w-4" /> Copy
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>Done</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5" /> Add a staff account</CardTitle>
          <CardDescription>Tailors don't need an email address — a username is enough.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="s-name">Full name *</Label>
              <Input id="s-name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="s-user">Username *</Label>
              <Input id="s-user" required autoCapitalize="none" value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, '.') })} placeholder="e.g. ahmad.tailor" />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(role) => setForm({ ...form, role })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tailor">Tailor — workroom only</SelectItem>
                  <SelectItem value="admin">Admin — full access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="s-email">Email</Label>
              <Input id="s-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="s-phone">Phone</Label>
              <Input id="s-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="s-pass">Password *</Label>
              <div className="flex gap-2">
                <Input id="s-pass" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                <Button type="button" variant="outline" onClick={() => setForm({ ...form, password: generatePassword() })}>Generate</Button>
              </div>
            </div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Active orders</TableHead>
                  <TableHead>Garments made</TableHead>
                  <TableHead>Earned this month</TableHead>
                  <TableHead>To pay</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map(member => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <p className="font-medium">{member.full_name}</p>
                      {member.phone && <p className="text-xs text-gray-500">{member.phone}</p>}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{member.username || member.email}</TableCell>
                    <TableCell className="capitalize">{member.role}</TableCell>
                    <TableCell className="tabular-nums">{member.active_orders}</TableCell>
                    <TableCell className="tabular-nums">
                      {member.totals?.garments_made ?? 0}
                      {member.totals?.made_this_month > 0 && <span className="block text-xs text-gray-500">{member.totals.made_this_month} this month</span>}
                    </TableCell>
                    <TableCell className="tabular-nums">{money(member.totals?.this_month)}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{money(member.totals?.balance)}</TableCell>
                    <TableCell>
                      {member.role === 'tailor' ? (
                        <button type="button" onClick={() => openDocs(member)} className="flex items-center gap-1 text-sm underline-offset-4 hover:underline">
                          {member.verification?.verified && member.verification?.payout_ready
                            ? <><ShieldCheck className="h-4 w-4 text-emerald-600" /> Verified</>
                            : <><AlertTriangle className="h-4 w-4 text-amber-600" /> {member.verification?.verified ? 'No W-9' : 'Check'}</>}
                        </button>
                      ) : <span className="text-gray-400">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.is_active ? 'default' : 'secondary'}>{member.is_active ? 'Active' : 'Deactivated'}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2 whitespace-nowrap">
                      <Button size="sm" variant="outline" onClick={() => resetPassword(member)}>
                        <KeyRound className="mr-1 h-4 w-4" /> Reset password
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleActive(member)}>
                        {member.is_active ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(docsFor)} onOpenChange={(o) => !o && setDocsFor(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{docsFor?.full_name} — documents</DialogTitle></DialogHeader>
          {docs ? <PartnerDocuments documents={docs} onChanged={() => { openDocs(docsFor); load(); }} /> : <Loader2 className="h-5 w-5 animate-spin" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
