import Link from "next/link";
import { FaqSection } from "@/components/seo/FaqSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { TourViewer } from "@/components/tour/TourViewer";
import { BUSINESS, FROM_PRICES, lkr } from "@/lib/seo/business";
import { faqNode, pageMetadata, pageNodes } from "@/lib/seo/metadata";

const SEO = {
  path: "/tour",
  title: "360° Virtual Tour of Our Kottawa Coworking Space | Cowork.lk",
  description:
    "Look around Cowork.lk in Kottawa, Pannipitiya before you visit. This 360° virtual tour shows the coworking space in full-circle photos.",
};

export const metadata = pageMetadata(SEO);

const FAQS = [
  {
    question: "What can I book at Cowork.lk?",
    answer: `Hot desks from ${lkr(FROM_PRICES.hotDesk)}, workspace seats from ${lkr(FROM_PRICES.workspace)}, private meeting rooms from ${lkr(FROM_PRICES.meetingRoom4)}, and the Lobby Area for up to 10 people from ${lkr(FROM_PRICES.lobbyHour)} an hour.`,
  },
  {
    question: "What is included with a booking?",
    answer: `WiFi on ${BUSINESS.internet.long}, air conditioning, a backup generator, unlimited coffee and tea, and lounge access.`,
  },
];

export default function TourPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 md:py-20">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-brand-dark sm:text-4xl">
            360° Tour of Cowork.lk, Kottawa
          </h1>
          <p className="mt-2 text-lg text-muted-foreground">
            See the coworking space in Kottawa, Pannipitiya before you visit. Drag to look around — every photo is a full 360° view. Tap a location below the photo to jump there.
          </p>
        </div>
        <TourViewer />
      </div>
      <FaqSection faqs={FAQS} />
      <p className="mt-8 text-sm text-brand-dark/70">
        Like what you see?{" "}
        <Link href="/booking" className="font-bold text-brand hover:underline">Book a space</Link> or{" "}
        <Link href="/pricing" className="font-bold text-brand hover:underline">see all prices</Link>.
      </p>
      <JsonLd nodes={[...pageNodes({ ...SEO, name: "360° Tour" }), faqNode(FAQS)]} />
    </main>
  );
}
