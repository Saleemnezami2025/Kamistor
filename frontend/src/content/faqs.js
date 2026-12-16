import { POLICIES, SITE } from "@/config/site";

// One source for FAQ answers: the FAQ page, the home page Q&A and the FAQPage structured data.
// Answers lead with the direct answer so search and AI answer engines can quote them as-is.
export const FAQ_SECTIONS = [
  {
    category: "About Kamistor",
    questions: [
      {
        id: "where",
        question: "Where is Kamistor based?",
        answer: `Kamistor is an online clothing store based in ${SITE.address.locality}, California. We sell women's, men's and kids' clothing, traditional Afghan and Pakistani wear, and made-to-measure garments, and we ship across the United States and worldwide.`
      },
      {
        id: "afghan",
        question: "Does Kamistor sell traditional Afghan clothing in Sacramento?",
        answer: "Yes. Kamistor carries traditional Afghan and Pakistani clothing for Eid, Nowruz, weddings and everyday wear, and makes shalwar kameez to your measurements through our made-to-measure service."
      },
      {
        id: "custom",
        question: "Can I order a custom-made shalwar kameez?",
        answer: `Yes. On the Made to Measure page you choose the garment, fabric and colour, enter your measurements and place the order. A Kamistor tailor makes it for you — usually in 14–21 days plus shipping — and you can track every stage, from cutting and stitching to quality check and delivery, with your order number.`
      }
    ]
  },
  {
    category: "Shipping & Delivery",
    questions: [
      {
        id: "shipping-time",
        question: "How long does shipping take?",
        answer: `Standard delivery takes ${POLICIES.standardDelivery}. International orders usually arrive in ${POLICIES.internationalDelivery}. Made-to-measure garments need their production time first.`
      },
      {
        id: "free-shipping",
        question: "Do you offer free shipping?",
        answer: `Yes — standard shipping is free on orders of $${POLICIES.freeShippingThreshold} or more. Orders under $${POLICIES.freeShippingThreshold} have a flat $${POLICIES.flatShipping} shipping fee.`
      },
      {
        id: "international",
        question: "Do you ship internationally?",
        answer: "Yes, we ship worldwide. International shipping costs depend on the destination and are shown at checkout."
      },
      {
        id: "track",
        question: "How do I track my order?",
        answer: "Enter your tracking number (it starts with TRK) or your order number on the Track Order page. Made-to-measure orders use the order number that starts with MTM."
      }
    ]
  },
  {
    category: "Returns & Exchanges",
    questions: [
      {
        id: "returns",
        question: "What is your return policy?",
        answer: `You can return unworn items with their original tags within ${POLICIES.returnDays} days. Contact us and we'll send you a return label.`
      },
      {
        id: "custom-returns",
        question: "Can I return a made-to-measure garment?",
        answer: "Made-to-measure garments are cut to your measurements, so please contact us about any fit problem with your order number and we'll review it with you."
      },
      {
        id: "exchange",
        question: "How do I exchange an item?",
        answer: "Contact us with your order number and the size or colour you'd like, and we'll arrange the exchange."
      },
      {
        id: "refund-time",
        question: "How long does a refund take?",
        answer: `Refunds are processed within ${POLICIES.refundDays} of us receiving your return, back to your original payment method.`
      }
    ]
  },
  {
    category: "Sizing & Fit",
    questions: [
      {
        id: "size",
        question: "How do I find my size?",
        answer: "Use our size guide, which lists measurements for women's, men's and kids' clothing. If you're between sizes, size up — or choose made to measure for an exact fit."
      },
      {
        id: "true-to-size",
        question: "Do your clothes run true to size?",
        answer: "Most of our clothes run true to size, but cuts vary between styles, so check the size guide on each product page."
      }
    ]
  },
  {
    category: "Orders & Payment",
    questions: [
      {
        id: "cancel",
        question: "Can I cancel or change my order?",
        answer: `Yes, within ${POLICIES.cancelWindow} of placing it. After that your order is being prepared, so contact us as soon as possible and we'll do what we can.`
      },
      {
        id: "safe",
        question: "Is it safe to shop on your website?",
        answer: "Yes. Our site uses SSL encryption to protect your personal information."
      }
    ]
  },
  {
    category: "Products & Care",
    questions: [
      {
        id: "care",
        question: "How do I care for my Kamistor clothing?",
        answer: "Follow the care instructions on the product page and the garment label. Most pieces can be machine washed cold and hung to dry; embroidered and silk pieces should be hand washed or dry cleaned."
      },
      {
        id: "restock",
        question: "Do you restock sold-out items?",
        answer: "We restock popular pieces when we can, but availability varies. Follow us or subscribe to our newsletter to hear when pieces come back."
      }
    ]
  }
];

export const ALL_FAQS = FAQ_SECTIONS.flatMap(s => s.questions);

export const faqJsonLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(f => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer }
  }))
});
