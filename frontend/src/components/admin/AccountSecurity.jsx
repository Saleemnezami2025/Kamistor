import React, { useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert, Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auth } from "@/api/apiClient";

// Admin's own account: two-step sign-in (authenticator app) and password change
export default function AccountSecurity() {
  const [enabled, setEnabled] = useState(null);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });

  useEffect(() => { auth.twoFactor.status().then(s => setEnabled(s.enabled)).catch(() => setEnabled(false)); }, []);

  const run = async (fn, success) => {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "That didn't work");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const start = () => run(async () => setSetup(await auth.twoFactor.setup()), "Scan the code with your authenticator app");
  const confirm = async () => {
    if (await run(() => auth.twoFactor.enable(code), "Two-step sign-in is on")) {
      setEnabled(true);
      setSetup(null);
      setCode("");
    }
  };
  const turnOff = async () => {
    if (await run(() => auth.twoFactor.disable(code), "Two-step sign-in is off")) {
      setEnabled(false);
      setCode("");
    }
  };
  const changePassword = async (e) => {
    e.preventDefault();
    if (await run(() => auth.changePassword(pw.current, pw.next), "Password changed — other devices were signed out")) setPw({ current: "", next: "" });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {enabled ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> : <ShieldAlert className="h-5 w-5 text-amber-600" />}
          Your account security
        </CardTitle>
        <CardDescription>Admin accounts can see customers, documents and payments. Protect yours with two-step sign-in.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {enabled === null ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : enabled ? (
          <div className="space-y-3">
            <p className="text-sm text-emerald-800">Two-step sign-in is <strong>on</strong>. You enter a 6-digit code from your phone each time you sign in.</p>
            <div className="flex flex-wrap items-end gap-2">
              <div><Label htmlFor="off-code">Code to turn it off</Label><Input id="off-code" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} className="w-36" /></div>
              <Button variant="outline" disabled={busy || code.length < 6} onClick={turnOff}>Turn off</Button>
            </div>
          </div>
        ) : setup ? (
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700">
              <li>Install an authenticator app (Google Authenticator, Microsoft Authenticator or Authy).</li>
              <li>Scan this code with the app, or type the key below.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            <img src={setup.qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded border" />
            <p className="break-all font-mono text-xs text-gray-600">Key: {setup.secret}</p>
            <div className="flex flex-wrap items-end gap-2">
              <div><Label htmlFor="on-code">6-digit code</Label><Input id="on-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} className="w-36" /></div>
              <Button disabled={busy || code.length < 6} onClick={confirm}>Turn on</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-amber-800">Two-step sign-in is <strong>off</strong>. Anyone who learns your password can sign in.</p>
            <Button onClick={start} disabled={busy}><ShieldCheck className="mr-2 h-4 w-4" />Set up two-step sign-in</Button>
          </div>
        )}

        <form onSubmit={changePassword} className="space-y-3 border-t pt-5">
          <p className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4" /> Change password</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="pw-current">Current password</Label><Input id="pw-current" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
            <div><Label htmlFor="pw-next">New password (8+ characters)</Label><Input id="pw-next" type="password" autoComplete="new-password" minLength={8} required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
          </div>
          <Button type="submit" variant="outline" disabled={busy}>Change password</Button>
        </form>
      </CardContent>
    </Card>
  );
}
