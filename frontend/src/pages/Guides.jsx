import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import GUIDES from "@/content/guides.json";
import { faqJsonLd } from "@/content/faqs";
import { SITE, absoluteUrl } from "@/config/site";
import { guideUrl } from "@/utils/urls";
import Seo from "../components/Seo";

const formatDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

// Buying guides: /guides (list) and /guides/<slug> (one guide)
export default function Guides() {
  const { slug } = useParams();
  const guide = slug ? GUIDES.find(g => g.slug === slug) : null;

  if (slug && !guide) {
    return (
      <div className="container-x py-24 text-center">
        <Seo title="Guide not found | Kamistor" path={guideUrl(slug)} noindex />
        <h1 className="font-display text-4xl">Guide not found</h1>
        <Link to={guideUrl()} className="btn-ink mt-6 inline-flex">All guides</Link>
      </div>
    );
  }
  return guide ? <Guide guide={guide} /> : <GuideList />;
}

function GuideList() {
  return (
    <div className="bg-cream">
      <Seo
        title="Guides — Afghan, Pakistani & Indian Clothing, Weddings, Eid & Sizing | Kamistor"
        description="Guides to Afghan, Pakistani and Indian clothing in the USA: salwar kameez vs kurta, wedding guest outfits, Eid and Nowruz, sizing and made to measure."
        path={guideUrl()}
      />
      <header className="container-x border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Guides</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">Guides to Afghan, Pakistani &amp; Indian clothing</h1>
        <p className="mt-4 max-w-2xl text-ink-soft">Straight answers about Afghan and Pakistani clothing — what to buy, how to size it, and when to order for Eid.</p>
      </header>
      <ul className="container-x grid gap-6 py-14 md:grid-cols-2">
        {GUIDES.map(g => (
          <li key={g.slug}>
            <Link to={guideUrl(g.slug)} className="group block h-full rounded-md border border-ink/10 bg-white p-6 transition-colors hover:border-rose-300">
              <h2 className="font-display text-3xl leading-tight group-hover:text-rose-700">{g.title}</h2>
              <p className="mt-3 text-ink-soft">{g.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-rose-700">Read the guide <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Guide({ guide }) {
  const path = guideUrl(guide.slug);
  const faqs = (guide.faqs || []).map(f => ({ question: f.q, answer: f.a }));
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.title,
      description: guide.description,
      dateModified: guide.updated,
      mainEntityOfPage: absoluteUrl(path),
      author: { "@type": "Organization", name: SITE.name, url: SITE.url },
      publisher: { "@type": "Organization", name: SITE.name, url: SITE.url }
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Guides", item: absoluteUrl(guideUrl()) },
        { "@type": "ListItem", position: 3, name: guide.title, item: absoluteUrl(path) }
      ]
    },
    ...(faqs.length ? [faqJsonLd(faqs)] : [])
  ];

  return (
    <article className="bg-cream">
      <Seo title={`${guide.title} | Kamistor`} description={guide.description} path={path} type="article" jsonLd={jsonLd} />
      <header className="container-x max-w-3xl border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
          <Link to="/" className="hover:text-ink">Home</Link> / <Link to={guideUrl()} className="hover:text-ink">Guides</Link>
        </nav>
        <h1 className="mt-4 font-display text-4xl leading-tight md:text-6xl">{guide.title}</h1>
        <p className="mt-3 text-sm text-ink-muted">Updated {formatDate(guide.updated)}</p>
        <p className="mt-6 text-lg text-ink-soft">{guide.intro}</p>
      </header>

      <div className="container-x max-w-3xl space-y-12 py-12">
        {guide.sections.map(s => (
          <section key={s.heading}>
            <h2 className="font-display text-3xl">{s.heading}</h2>
            {s.paragraphs?.map(p => <p key={p} className="mt-4 leading-relaxed text-ink-soft">{p}</p>)}
            {s.list && (
              <ul className="mt-4 list-disc space-y-2 pl-6 text-ink-soft marker:text-rose-500">
                {s.list.map(item => <li key={item}>{item}</li>)}
              </ul>
            )}
            {s.links && (
              <div className="mt-5 flex flex-wrap gap-2">
                {s.links.map(l => (
                  <Link key={l.to} to={l.to} className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:border-rose-400">
                    {l.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}

        {guide.faqs?.length > 0 && (
          <section aria-labelledby="guide-faq">
            <h2 id="guide-faq" className="font-display text-3xl">Questions</h2>
            <div className="mt-4 divide-y divide-ink/15 border-y border-ink/15">
              {guide.faqs.map(f => (
                <div key={f.q} className="py-5">
                  <h3 className="font-semibold text-ink">{f.q}</h3>
                  <p className="mt-2 text-ink-soft">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <aside className="rounded-md border border-ink/10 bg-white p-6">
          <h2 className="font-display text-2xl">More guides</h2>
          <ul className="mt-3 space-y-2">
            {GUIDES.filter(g => g.slug !== guide.slug).map(g => (
              <li key={g.slug}><Link to={guideUrl(g.slug)} className="text-rose-700 underline-offset-4 hover:underline">{g.title}</Link></li>
            ))}
          </ul>
        </aside>
      </div>
    </article>
  );
}
