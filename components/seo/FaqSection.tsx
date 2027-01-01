import type { Faq } from "@/lib/seo/metadata";

// The visible half of faqNode(): Google requires FAQ structured data to match
// text people can read on the page.
export function FaqSection({ faqs }: { faqs: Faq[] }) {
  return (
    <section className="mt-16">
      <h2 className="text-2xl font-bold tracking-tight text-brand-dark">Common questions</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {faqs.map((faq) => (
          <div key={faq.question} className="rounded-2xl border border-brand-dark/10 bg-white p-5">
            <h3 className="text-base font-bold text-brand-dark">{faq.question}</h3>
            <p className="mt-2 text-sm leading-relaxed text-brand-dark/70">{faq.answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
