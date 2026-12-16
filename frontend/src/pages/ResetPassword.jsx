import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Loader2, MailCheck, CheckCircle2 } from "lucide-react";
import { auth } from "@/api/apiClient";
import Seo from "../components/Seo";

const field = "mt-2 h-12 w-full rounded-md border border-ink/20 bg-white px-4 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100";

// /ResetPassword            → ask for a reset link by email
// /ResetPassword?token=…    → choose a new password (link from the email, valid 1 hour)
export default function ResetPassword() {
  const token = new URLSearchParams(useLocation().search).get("token");
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-cream px-4 py-16">
      <Seo title="Reset password | Kamistor" path="/ResetPassword" noindex />
      <div className="w-full max-w-sm">{token ? <NewPassword token={token} /> : <AskForLink />}</div>
    </div>
  );
}

function AskForLink() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setSent((await auth.forgotPassword(email.trim())).message);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center" role="status">
        <MailCheck className="mx-auto h-12 w-12 text-rose-600" aria-hidden="true" />
        <h1 className="mt-4 font-display text-4xl">Check your email</h1>
        <p className="mt-3 text-ink-soft">{sent}</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit}>
      <p className="eyebrow">Kamistor</p>
      <h1 className="mt-2 font-display text-5xl">Forgot password</h1>
      <p className="mt-2 text-sm text-ink-muted">Enter your email and we'll send you a link to choose a new password.</p>
      <label htmlFor="email" className="mt-8 block text-sm font-medium">Email</label>
      <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn-ink mt-8 w-full disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Send reset link"}
      </button>
    </form>
  );
}

function NewPassword({ token }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await auth.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
        <h1 className="mt-4 font-display text-4xl">Password changed</h1>
        <p className="mt-3 text-ink-soft">You can sign in with your new password. Other devices have been signed out.</p>
        <Link to="/" className="btn-ink mt-6 inline-flex">Go to the shop</Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit}>
      <p className="eyebrow">Kamistor</p>
      <h1 className="mt-2 font-display text-5xl">New password</h1>
      <label htmlFor="password" className="mt-8 block text-sm font-medium">New password</label>
      <input id="password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      <span className="mt-1 block text-xs text-ink-muted">At least 8 characters</span>
      <label htmlFor="confirm" className="mt-5 block text-sm font-medium">Type it again</label>
      <input id="confirm" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} />
      {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn-ink mt-8 w-full disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Save new password"}
      </button>
    </form>
  );
}
