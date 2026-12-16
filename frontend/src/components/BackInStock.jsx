import React, { useState } from "react";
import { BellRing, Loader2, Check } from "lucide-react";
import { messages } from "@/api/apiClient";

// "Email me when it's back" for a sold-out product or size
export default function BackInStock({ productId, size, defaultEmail = "" }) {
  const [email, setEmail] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setDone((await messages.stockAlert(productId, size || "", email.trim())).message);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return <p className="flex items-center gap-2 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status"><Check className="h-4 w-4" aria-hidden="true" /> {done}</p>;
  }
  return (
    <form onSubmit={submit} className="rounded-md border border-rose-200 bg-white p-4">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <BellRing className="h-4 w-4 text-rose-600" aria-hidden="true" />
        {size ? `Size ${size} is sold out` : "Sold out"} — get an email when it's back
      </p>
      <div className="mt-3 flex gap-2">
        <label htmlFor="stock-alert-email" className="sr-only">Email</label>
        <input
          id="stock-alert-email"
          type="email"
          required
          autoComplete="email"
          placeholder="Your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-md border border-ink/20 px-3 text-base"
        />
        <button type="submit" disabled={busy} className="btn-ink h-11 shrink-0 disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Notify me"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
    </form>
  );
}
