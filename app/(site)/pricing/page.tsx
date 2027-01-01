import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getActiveSpaces } from "@/lib/data/spaces";
import { getActiveAddons } from "@/lib/data/addons";
import { DURATION_HOURS, DURATION_ORDER, durationLabel, slugify } from "@/lib/spaces";
import { BUSINESS, BUSINESS_ID, FALLBACK_FROM_PRICES, FROM_PRICES, SITE_URL, lkr } from "@/lib/seo/business";
import type { SpaceDTO } from "@/lib/types/domain";
import { FaqSection } from "@/components/seo/FaqSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqNode, pageMetadata, pageNodes } from "@/lib/seo/metadata";

// Every space's rates in one place. Tables read the live pricing table, so a
// price change in Zoho/Admin shows here without a deploy.

const TITLE = `Coworking & Meeting Room Prices | From ${lkr(FROM_PRICES.hotDesk)} | Cowork.lk`;
const DESCRIPTION = `Cowork.lk prices in Kottawa: hot desks from ${lkr(FROM_PRICES.hotDesk)}, workspace seats from ${lkr(FROM_PRICES.workspace)}, meeting rooms from ${lkr(FROM_PRICES.meetingRoom4)}. No membership needed.`;

const SEO = { path: "/pricing", title: TITLE, description: DESCRIPTION };

export const metadata = pageMetadata(SEO);

const FAQS = [
  {
    question: "How much does a coworking day cost at Cowork.lk?",
    answer: `Hot desks start from ${lkr(FROM_PRICES.hotDesk)} and workspace seats from ${lkr(FROM_PRICES.workspace)} for a half day. Full-day and unlimited prices are listed on the Cowork.lk pricing page.`,
  },
  {
    question: "How much is a meeting room in Kottawa?",
    answer: `Private 4-seater meeting rooms start from ${lkr(FROM_PRICES.meetingRoom4)} and the 5-seater from ${lkr(FROM_PRICES.meetingRoom5)} for a half day. The price is for the whole room, not per person.`,
  },
  {
    question: "Are there any extra charges?",
    answer: `Evening bookings (5–9 PM) add a ${lkr(FROM_PRICES.eveningFee)} convenience fee. Equipment and extra data are optional add-ons. WiFi, air conditioning, coffee and tea are included.`,
  },
  {
    question: "Do I need a membership to get these prices?",
    answer: "No. Anyone can book at these prices, with or without an account. Members who book again within 30 days get 10% off.",
  },
];

const INCLUDED = [
  `WiFi on ${BUSINESS.internet.long}`,
  "Backup power generator",
  "Air conditioning",
  "Unlimited coffee and tea",
  "Lounge access",
  "Limited on-site parking",
];

function people(count: number) {
  return count === 1 ? "1 person" : `Up to ${count} people`;
}

function PriceTable({ title, intro, spaces }: { title: string; intro: string; spaces: SpaceDTO[] }) {
  if (spaces.length === 0) return null;
  const columns = DURATION_ORDER.filter((d) => spaces.some((s) => s.pricing.some((p) => p.duration === d)));

  return (
    <section className="mt-14">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
      <p className="mt-2 text-sm text-brand-dark/60">{intro}</p>

      {/* Phones: one card per space, so no price hides behind a sideways scroll. */}
      <div className="mt-6 space-y-4 md:hidden">
        {spaces.map((space) => (
          <div key={space.id} className="rounded-2xl border border-brand-dark/10 bg-white p-5">
            <h3 className="font-bold">{space.name}</h3>
            <p className="text-xs text-brand-dark/50">{people(space.capacity)}</p>
            <dl className="mt-3 divide-y divide-brand-dark/5 text-sm">
              {columns.map((d) => {
                const p = space.pricing.find((x) => x.duration === d);
                return p ? (
                  <div key={d} className="flex items-center justify-between gap-4 py-2.5">
                    <dt>
                      {durationLabel(d)}
                      {DURATION_HOURS[d] ? <span className="block text-xs text-brand-dark/50">{DURATION_HOURS[d]}</span> : null}
                    </dt>
                    <dd className="whitespace-nowrap font-bold">{lkr(p.price)}</dd>
                  </div>
                ) : null;
              })}
            </dl>
            <Link
              href={`/booking/${slugify(space.name)}`}
              className="mt-3 block rounded-xl bg-brand px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-brand/95"
            >
              Book {space.name}
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-brand-dark/10 bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-brand-dark/[0.03] text-left align-top">
            <tr>
              <th className="p-4 font-bold">Space</th>
              {columns.map((d) => (
                <th key={d} className="p-4 font-bold">
                  {durationLabel(d)}
                  {DURATION_HOURS[d] ? (
                    <span className="block text-[11px] font-normal text-brand-dark/50">{DURATION_HOURS[d]}</span>
                  ) : null}
                </th>
              ))}
              <th className="p-4">
                <span className="sr-only">Book</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {spaces.map((space) => (
              <tr key={space.id} className="border-t border-brand-dark/5">
                <th scope="row" className="p-4 text-left font-semibold">
                  {space.name}
                  <span className="block text-xs font-normal text-brand-dark/50">{people(space.capacity)}</span>
                </th>
                {columns.map((d) => {
                  const p = space.pricing.find((x) => x.duration === d);
                  return (
                    <td key={d} className="whitespace-nowrap p-4 font-bold">
                      {p ? lkr(p.price) : <span className="font-normal text-brand-dark/40">—</span>}
                    </td>
                  );
                })}
                <td className="p-4 text-right">
                  <Link
                    href={`/booking/${slugify(space.name)}`}
                    aria-label={`Book ${space.name}`}
                    className="font-bold text-brand hover:underline"
                  >
                    Book
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function PricingPage() {
  const supabase = createClient();
  const [allSpaces, addons] = await Promise.all([getActiveSpaces(supabase), getActiveAddons(supabase)]);
  const spaces = allSpaces
    .filter((s) => s.pricing.length > 0)
    .sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name));

  const isDesk = (s: SpaceDTO) => s.type === "hot_desk" || s.type === "workspace";
  const isRoom = (s: SpaceDTO) => s.type.startsWith("meeting_room");
  const desks = spaces.filter(isDesk);
  const rooms = spaces.filter(isRoom);
  const lobby = spaces.filter((s) => s.type === "lobby");
  const others = spaces.filter((s) => !isDesk(s) && !isRoom(s) && s.type !== "lobby");
  const sortedAddons = [...addons].sort((a, b) => a.price - b.price);

  const nodes = [
    ...pageNodes({ ...SEO, name: "Pricing" }),
    faqNode(FAQS),
    {
      "@type": "OfferCatalog",
      name: "Cowork.lk space prices",
      provider: { "@id": BUSINESS_ID },
      itemListElement: spaces.flatMap((space) =>
        space.pricing.map((p) => ({
          "@type": "Offer",
          name: `${space.name} – ${durationLabel(p.duration)}`,
          price: p.price,
          priceCurrency: "LKR",
          url: `${SITE_URL}/booking/${slugify(space.name)}`,
          itemOffered: { "@type": "Service", name: space.name },
        }))
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-background pb-24 text-brand-dark">
      <JsonLd nodes={nodes} />
      <main className="mx-auto max-w-6xl px-4 pt-12">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-brand-dark/50">
          <Link href="/" className="hover:text-brand">Home</Link>
          <span className="mx-2">/</span>
          <span>Pricing</span>
        </nav>

        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
          Coworking and meeting room prices
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-dark/75">
          At Cowork.lk in Kottawa, hot desks start from {lkr(FROM_PRICES.hotDesk)}, workspace seats from{" "}
          {lkr(FROM_PRICES.workspace)} and private meeting rooms from {lkr(FROM_PRICES.meetingRoom4)}. There is no
          membership or lease, and returning members who book again within 30 days get 10% off.
        </p>

        {spaces.length === 0 ? (
          <section className="mt-14">
            <ul className="divide-y divide-brand-dark/5 rounded-2xl border border-brand-dark/10 bg-white text-sm">
              {FALLBACK_FROM_PRICES.map((p) => (
                <li key={p.label} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span>{p.label}</span>
                  <span className="whitespace-nowrap font-bold">From {lkr(p.from)}</span>
                </li>
              ))}
            </ul>
            <Link href="/booking" className="mt-4 inline-block text-sm font-bold text-brand hover:underline">
              See all options and availability
            </Link>
          </section>
        ) : (
          <>
            <PriceTable title="Desks and seats" intro="Prices are per person." spaces={desks} />
            <PriceTable title="Meeting rooms" intro="Prices are for the whole room." spaces={rooms} />
            <PriceTable title="Lobby Area" intro="Prices are for the whole area, booked by the hour or day." spaces={lobby} />
            <PriceTable title="Other spaces" intro="Prices are per booking." spaces={others} />
          </>
        )}

        <p className="mt-6 text-sm text-brand-dark/60">
          Evening bookings (5–9 PM) add a {lkr(FROM_PRICES.eveningFee)} convenience fee.
        </p>

        <section className="mt-14 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Included with every booking</h2>
            <ul className="mt-6 space-y-3 text-sm leading-relaxed text-brand-dark/75">
              {INCLUDED.map((line) => (
                <li key={line} className="flex gap-3">
                  <span aria-hidden className="font-bold text-brand">✓</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Add-ons</h2>
            {sortedAddons.length === 0 ? (
              <p className="mt-6 text-sm text-brand-dark/60">
                Projectors, screens, monitors and extra data can be added at checkout.
              </p>
            ) : (
              <ul className="mt-6 divide-y divide-brand-dark/5 rounded-2xl border border-brand-dark/10 bg-white text-sm">
                {sortedAddons.map((addon) => (
                  <li key={addon.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <span>{addon.name.replace(/^Rent - /, "").replace(/\s+/g, " ")}</span>
                    <span className="whitespace-nowrap font-bold">{lkr(addon.price)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Cancellations</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-dark/75">
            You get 80% back if you cancel more than 24 hours before the booking, 50% back with 4–24 hours&apos; notice,
            and no refund inside 4 hours.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/booking"
              className="rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-brand/95"
            >
              Check availability
            </Link>
            <a
              href={BUSINESS.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-brand-dark/20 px-6 py-3 text-sm font-bold hover:bg-brand-dark/5"
            >
              Ask on WhatsApp
            </a>
          </div>
        </section>
        <FaqSection faqs={FAQS} />
      </main>
    </div>
  );
}
