import React from "react";
import { Link, useLocation } from "react-router-dom";
import Seo from "../components/Seo";
import { SITE } from "@/config/site";

// Privacy policy, terms and accessibility statement. They describe how the site actually works.
// Have a California lawyer review them before launch and update the date when anything changes.
const UPDATED = "November 16, 2026";

const PAGES = {
  "/privacy": {
    title: "Privacy Policy",
    description: "What personal information Kamistor collects, why, who it is shared with, and your California privacy rights.",
    sections: [
      ["Who we are", [`${SITE.name} is an online clothing store and marketplace based in Sacramento, California. Contact us about privacy at ${SITE.email}.`]],
      ["What we collect", [
        "Account and order details: your name, email, phone, delivery and billing address, and what you ordered.",
        "Made-to-measure measurements you enter, so your garment can be made. Your tailor sees the measurements and your delivery name, phone and address so they can make and post it.",
        "Size-finder measurements are saved only on your own device, not on our servers.",
        "Fitting room photos are processed inside your browser and are not uploaded to us. If you choose the optional AI fitting room (only when offered), the photo is sent to our provider FASHN to create the image, after you agree.",
        "Reviews, wishlist and messages you send us.",
        "For sellers and tailors who apply to work with us: identity and tax documents (photo ID, seller's permit, W-9) and payout details. These are encrypted and only the Kamistor team can see them.",
        "Visit statistics: which pages are opened, the website or app that sent you (for example a search engine or an AI assistant), your approximate location (city and country, worked out from your internet connection), and your device type and browser. We do not store your IP address, and the visitor id we use changes every day so it cannot follow you over time. If your browser sends a Global Privacy Control signal, we don't count your visit.",
        "Sign-ins: when you sign in, we record the time, your approximate city and country, and your device and browser, to protect your account and spot sign-ins that aren't you."
      ]],
      ["What we don't collect", [
        "We never see or store your full card number — payments are handled by Stripe.",
        "We don't use advertising trackers and we don't sell or share your personal information for advertising."
      ]],
      ["Who we share it with", [
        "Sellers and tailors: only what they need to make and deliver your order.",
        "Service providers who work for us: Stripe (payments), Resend (email), our hosting provider, and shipping carriers.",
        "Authorities, if the law requires it."
      ]],
      ["How long we keep it", [
        "Order records are kept as long as tax and accounting law requires (generally 7 years). Partner documents are kept while you work with us and as long as the law requires afterwards. You can ask us to delete your account at any time."
      ]],
      ["Your California privacy rights", [
        `You can ask to know what personal information we hold about you, to get a copy, to correct it, or to delete it. Email ${SITE.email} from the address on your account. We won't treat you differently for using these rights.`,
        "We do not sell or share personal information, and we do not use sensitive personal information to infer things about you."
      ]],
      ["Emails and notifications", [
        "Order emails are part of your purchase. Marketing emails only go to people who signed up, and every one has an unsubscribe link. Push notifications are only sent to people who turn them on."
      ]],
      ["Security", [
        "Passwords are stored as one-way hashes, partner documents and bank details are encrypted, and admin accounts can use two-step sign-in. If a data breach affects you, we will tell you as the law requires."
      ]],
      ["Children", ["Our store is for adults. We do not knowingly collect information from children under 13."]]
    ]
  },
  "/terms": {
    title: "Terms of Service",
    description: "The terms for shopping on Kamistor, buying from marketplace sellers, made-to-measure orders and using the site.",
    sections: [
      ["About these terms", [`These terms apply when you use ${SITE.url.replace("https://", "")} or buy from ${SITE.name}. By placing an order you agree to them.`]],
      ["Prices and payment", [
        "Prices are in US dollars. Sales tax is calculated from your delivery address at checkout, and shipping is shown before you pay — there are no hidden fees.",
        "If a price is clearly wrong because of an error, we will contact you before shipping and you can cancel."
      ]],
      ["Marketplace sellers", [
        "Some products are sold and shipped by independent sellers. The seller's name is shown on the product page and in your order. Kamistor takes the payment, passes the order to the seller, and helps if something goes wrong.",
        "Each seller ships their own items, so one order may arrive in more than one parcel, each with its own tracking number."
      ]],
      ["Delivery", [
        "Delivery dates shown are estimates. If we or a seller can't ship within the time we promised, we'll tell you and you can choose to wait or cancel for a full refund."
      ]],
      ["Returns", [
        "Ready-to-wear items can be returned within 30 days if unworn with tags — see our Returns page.",
        "Made-to-measure items are made for one person and are final sale, except as covered by our Fit Promise."
      ]],
      ["Reviews", ["Reviews must be honest and about your own experience. We don't pay for reviews and we publish good and bad reviews alike, removing only spam, abuse or private information."]],
      ["Your account", ["Keep your password private. Tell us straight away if you think someone else used your account."]],
      ["Law", ["These terms are governed by the laws of California."]]
    ]
  },
  "/accessibility": {
    title: "Accessibility",
    description: "Kamistor's commitment to an accessible website and how to get help.",
    sections: [
      ["Our goal", ["We want everyone to be able to shop at Kamistor. We work to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA: clear text, keyboard access, labels for screen readers, enough colour contrast and captions where needed."]],
      ["What we've done", [
        "Pages work with a keyboard and screen readers, images have text descriptions, and the design respects \"reduce motion\" settings.",
        "Forms have labels and clear error messages, and text can be enlarged without breaking the page."
      ]],
      ["Need help or found a problem?", [`If any part of the site is hard to use, email ${SITE.email}. We'll help you place your order another way and fix the problem.`]]
    ]
  }
};

export default function Legal() {
  const path = useLocation().pathname.toLowerCase();
  const page = PAGES[path] || PAGES["/privacy"];
  return (
    <div className="bg-cream">
      <Seo title={`${page.title} | Kamistor`} description={page.description} path={path} />
      <header className="container-x max-w-3xl border-b border-ink/10 pb-8 pt-14 md:pt-20">
        <p className="eyebrow">Kamistor</p>
        <h1 className="mt-3 font-display text-5xl">{page.title}</h1>
        <p className="mt-3 text-sm text-ink-muted">Last updated {UPDATED}</p>
      </header>
      <div className="container-x max-w-3xl space-y-10 py-12">
        {page.sections.map(([heading, paragraphs]) => (
          <section key={heading}>
            <h2 className="font-display text-2xl">{heading}</h2>
            {paragraphs.map(p => <p key={p} className="mt-3 leading-relaxed text-ink-soft">{p}</p>)}
          </section>
        ))}
        <p className="border-t border-ink/10 pt-6 text-sm text-ink-muted">
          <Link to="/privacy" className="underline underline-offset-2">Privacy</Link> · <Link to="/terms" className="underline underline-offset-2">Terms</Link> · <Link to="/accessibility" className="underline underline-offset-2">Accessibility</Link> · <Link to="/Returns" className="underline underline-offset-2">Returns</Link>
        </p>
      </div>
    </div>
  );
}
