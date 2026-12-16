import React from "react";
import { Link } from "react-router-dom";
import { Ruler, Scissors, Camera, CheckCircle2 } from "lucide-react";
import Seo from "../components/Seo";
import { SITE } from "@/config/site";

// The made-to-measure Fit Promise. Owner: change these terms to match what Kamistor will honour.
const TERMS = {
  reportWithinDays: 14,
  toleranceInches: 1,
  toleranceCm: 2.5
};

const STEPS = [
  { icon: Ruler, title: "We check your measurements", text: "Before cutting, we look over your measurements. If something looks unusual — for example a sleeve much longer than the arm length suggests — we contact you first." },
  { icon: Scissors, title: "Your tailor measures the finished garment", text: "At quality check, the finished kameez length, chest and sleeve are measured and compared with your order, and photographed with a tape measure." },
  { icon: Camera, title: "Tell us within " + TERMS.reportWithinDays + " days", text: "If something doesn't fit, send us a message with photos within " + TERMS.reportWithinDays + " days of delivery. Please don't wash or alter it first." }
];

export default function FitPromise() {
  return (
    <div className="bg-cream">
      <Seo
        title="Made-to-Measure Fit Promise | Kamistor"
        description={`If your made-to-measure garment doesn't match the measurements you gave us, Kamistor alters or remakes it free. Report within ${TERMS.reportWithinDays} days of delivery.`}
        path="/FitPromise"
      />
      <header className="container-x max-w-3xl border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Made to measure</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">Our Fit Promise</h1>
        <p className="mt-4 text-lg text-ink-soft">
          Your garment is cut to your measurements. If it doesn't match them, we'll make it right — free.
        </p>
      </header>

      <div className="container-x max-w-3xl space-y-12 py-12">
        <section>
          <h2 className="font-display text-3xl">What we promise</h2>
          <ul className="mt-4 space-y-3">
            {[
              `If the finished garment differs from the measurements on your order by more than ${TERMS.toleranceInches} inch (${TERMS.toleranceCm} cm), we alter or remake it free, including shipping.`,
              "If the measurements you sent were not quite right, we alter it once for free where the fabric allows.",
              "If we can't make it fit, we refund you."
            ].map(t => (
              <li key={t} className="flex gap-3 text-ink-soft">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-display text-3xl">How it works</h2>
          <ol className="mt-6 space-y-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-night text-cream"><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <span>
                  <span className="block font-semibold">{i + 1}. {s.title}</span>
                  <span className="mt-1 block text-ink-soft">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-md border border-ink/10 bg-white p-6">
          <h2 className="font-display text-2xl">Good to know</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-ink-soft">
            <li>Made-to-measure garments are made for one person, so they are final sale — they can't be returned for a refund just because you changed your mind.</li>
            <li>Ready-to-wear items have our normal <Link to="/Returns" className="text-rose-700 underline underline-offset-2">30-day returns</Link>.</li>
            <li>Questions before you order? <Link to="/ContactUs" className="text-rose-700 underline underline-offset-2">Contact us</Link> or email {SITE.email}.</li>
          </ul>
          <Link to="/CustomClothing" className="btn-ink mt-6 inline-flex">Start a made-to-measure order</Link>
        </section>
      </div>
    </div>
  );
}
