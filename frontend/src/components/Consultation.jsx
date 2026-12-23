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

// Floating WhatsApp button — shown only when SITE.whatsapp has a number. Sits just above the live chat button.
export const WHATSAPP_PATH = "M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.79-1.31l-.34-.2-3.56.93.95-3.47-.22-.36a9.38 9.38 0 0 1-1.44-5.01c0-5.19 4.23-9.41 9.42-9.41a9.36 9.36 0 0 1 9.41 9.42c0 5.19-4.23 9.41-9.42 9.41zm8.01-17.43A11.27 11.27 0 0 0 12.04.75C5.8.75.72 5.83.72 12.07c0 2 .52 3.95 1.51 5.66L.62 23.25l5.65-1.48a11.3 11.3 0 0 0 5.4 1.38h.01c6.24 0 11.32-5.08 11.32-11.32 0-3.03-1.18-5.87-3.32-8z";

export function WhatsAppButton() {
  if (!SITE.whatsapp) return null;
  const number = SITE.whatsapp.replace(/[^\d]/g, "");
  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent("Salaam! I have a question about Kamistor.")}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      title="WhatsApp"
      className="fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105 bottom-[calc(140px+env(safe-area-inset-bottom))] lg:bottom-[84px]"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d={WHATSAPP_PATH} /></svg>
    </a>
  );
}
