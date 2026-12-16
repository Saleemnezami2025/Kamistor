import React, { useState } from "react";
import { Video, Loader2, CheckCircle2, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { messages } from "@/api/apiClient";
import { SITE } from "@/config/site";

const LANGUAGES = ["English", "Dari", "Pashto", "Urdu"];
const TOPICS = ["Made-to-measure order", "Wedding or Eid outfit", "Help with sizing", "Something else"];
const field = "mt-1 h-11 w-full rounded-md border border-ink/20 bg-white px-3 text-base";

// Free video or phone consultation in English, Dari, Pashto or Urdu (sent to the team as a contact message)
export function ConsultationButton({ className = "btn-ghost", label = "Book a free video consultation" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-2 ${className}`}>
        <Video className="h-4 w-4" aria-hidden="true" /> {label}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
          <ConsultationForm onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ConsultationForm({ onDone }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", language: "Dari", topic: TOPICS[0], when: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF(v => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await messages.contact({
        name: f.name,
        email: f.email,
        subject: `Consultation request (${f.language}) — ${f.topic}`,
        message: `Language: ${f.language}\nTopic: ${f.topic}\nPhone / WhatsApp: ${f.phone || "—"}\nBest time: ${f.when || "—"}\n\n${f.note || ""}`
      });
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't send. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="py-6 text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
        <h2 className="mt-3 font-display text-3xl">Request sent</h2>
        <p className="mt-2 text-ink-soft">We'll contact you to arrange a time. Thank you!</p>
        <button type="button" onClick={onDone} className="btn-ink mt-6">Close</button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <DialogHeader>
        <DialogTitle>Free consultation</DialogTitle>
        <DialogDescription>Talk to us by video or phone in English, Dari, Pashto or Urdu — about sizing, fabric, or an outfit for a wedding or Eid.</DialogDescription>
      </DialogHeader>
      <label className="block text-sm">Your name<input required value={f.name} onChange={set("name")} autoComplete="name" className={field} /></label>
      <label className="block text-sm">Email<input required type="email" value={f.email} onChange={set("email")} autoComplete="email" className={field} /></label>
      <label className="block text-sm">Phone or WhatsApp<input type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" className={field} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">Language
          <select value={f.language} onChange={set("language")} className={field}>{LANGUAGES.map(l => <option key={l}>{l}</option>)}</select>
        </label>
        <label className="block text-sm">About
          <select value={f.topic} onChange={set("topic")} className={field}>{TOPICS.map(t => <option key={t}>{t}</option>)}</select>
        </label>
      </div>
      <label className="block text-sm">Best day and time<input value={f.when} onChange={set("when")} placeholder="e.g. weekday evenings" className={field} /></label>
      <label className="block text-sm">Anything else (optional)<textarea value={f.note} onChange={set("note")} rows={3} className="mt-1 w-full rounded-md border border-ink/20 px-3 py-2 text-base" /></label>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn-ink w-full disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Request a consultation"}
      </button>
    </form>
  );
}

// Floating WhatsApp chat button — shown only when SITE.whatsapp has a number
export function WhatsAppButton() {
  if (!SITE.whatsapp) return null;
  const number = SITE.whatsapp.replace(/[^\d]/g, "");
  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent("Salaam! I have a question about Kamistor.")}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105 lg:bottom-6"
    >
      <MessageCircle className="h-7 w-7" aria-hidden="true" />
    </a>
  );
}
