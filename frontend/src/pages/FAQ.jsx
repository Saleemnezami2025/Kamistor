import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import Seo from "../components/Seo";
import { SITE } from "@/config/site";
import { FAQ_SECTIONS, ALL_FAQS, faqJsonLd } from "@/content/faqs";

export default function FAQ() {
  return (
    <div className="bg-cream">
      <Seo
        title="FAQ — Shipping, Returns, Sizing & Made to Measure | Kamistor Sacramento"
        description="Answers about Kamistor: where we're based in Sacramento, shipping times, free shipping over $150, 30-day returns, sizing and custom-made shalwar kameez."
        path="/FAQ"
        jsonLd={faqJsonLd(ALL_FAQS)}
      />
      <header className="container-x border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Help</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">Questions, answered</h1>
      </header>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[220px_1fr]">
        <nav aria-label="FAQ sections" className="hidden lg:block">
          <ul className="sticky top-28 space-y-2 text-sm">
            {FAQ_SECTIONS.map(section => (
              <li key={section.category}>
                <a href={`#${section.category.replace(/\W+/g, '-').toLowerCase()}`} className="text-ink-soft hover:text-ink">{section.category}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-3xl space-y-14">
          {FAQ_SECTIONS.map(section => (
            <section key={section.category} id={section.category.replace(/\W+/g, '-').toLowerCase()} className="scroll-mt-28">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">{section.category}</h2>
              <div className="mt-4 divide-y divide-ink/15 border-y border-ink/15">
                {section.questions.map(faq => (
                  <details key={faq.id} id={faq.id} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-6">
                      <h3 className="font-display text-2xl leading-snug">{faq.question}</h3>
                      <span className="mt-2 text-xl leading-none text-ink-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                    </summary>
                    <p className="mt-3 leading-relaxed text-ink-soft">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}

          <section className="border border-ink/15 bg-white p-8">
            <h2 className="font-display text-3xl">Still have a question?</h2>
            <p className="mt-2 text-ink-soft">
              Email <a href={`mailto:${SITE.email}`} className="font-medium text-ink underline underline-offset-4">{SITE.email}</a>
              {SITE.phone && <> or call <a href={`tel:${SITE.phone.replace(/[^+\d]/g, '')}`} className="font-medium text-ink underline underline-offset-4">{SITE.phone}</a></>},
              or <Link to={createPageUrl("ContactUs")} className="font-medium text-ink underline underline-offset-4">send us a message</Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
