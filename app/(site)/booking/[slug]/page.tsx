import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { BUSINESS_ID, FROM_PRICES, lkr } from "@/lib/seo/business";
import { absoluteUrl, pageMetadata, pageNodes } from "@/lib/seo/metadata";
import { createClient } from "@/lib/supabase/server";
import { getActiveSpaceById, getActiveSpaceBySlug } from "@/lib/data/spaces";
import { DURATION_HOURS, DURATION_ORDER, durationLabel, slugify } from "@/lib/spaces";
import { BookingWidget } from "@/components/booking/BookingWidget";
import { Badge } from "@/components/ui/badge";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import type { SpaceDTO } from "@/lib/types/domain";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Old space URLs were raw UUIDs (/booking/<uuid>) before slugs existed.
// Resolve by slug first; if that misses and the param looks like one of
// those old IDs, resolve by ID and 308-redirect to the real slug so any
// bookmarked/shared old links keep working and carry link equity forward.
async function resolveSpace(
  supabase: SupabaseClient<Database>,
  slug: string
): Promise<{ space: SpaceDTO; redirectTo: string | null } | null> {
  const bySlug = await getActiveSpaceBySlug(supabase, slug);
  if (bySlug) return { space: bySlug, redirectTo: null };

  if (UUID_RE.test(slug)) {
    const byId = await getActiveSpaceById(supabase, slug);
    if (byId) return { space: byId, redirectTo: `/booking/${slugify(byId.name)}` };
  }

  return null;
}

function people(capacity: number) {
  return capacity === 1 ? "1 person" : `up to ${capacity} people`;
}

function spaceSeo(space: SpaceDTO) {
  const prices = space.pricing.map((p) => p.price);
  const from = prices.length > 0 ? lkr(Math.min(...prices)) : null;
  return {
    path: `/booking/${slugify(space.name)}`,
    title: `${space.name} in Kottawa${from ? ` from ${from}` : ""} | Cowork.lk`,
    description: `Book the ${space.name} at Cowork.lk in Kottawa, Pannipitiya, for ${people(space.capacity)}${from ? `, from ${from}` : ""}. Live availability and instant online booking.`,
  };
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const supabase = createClient();
  const resolved = await resolveSpace(supabase, params.slug);
  if (!resolved) return {};
  const { space, redirectTo } = resolved;
  if (redirectTo) return {};

  return pageMetadata({ ...spaceSeo(space), image: space.image_url });
}

export default async function SpaceDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const supabase = createClient();
  const resolved = await resolveSpace(supabase, params.slug);

  if (!resolved) notFound();
  const { space, redirectTo } = resolved;
  if (redirectTo) permanentRedirect(redirectTo);

  const seo = spaceSeo(space);
  const url = absoluteUrl(seo.path);
  const prices = DURATION_ORDER.flatMap((d) => space.pricing.filter((p) => p.duration === d));
  const productNode = {
    "@type": "Product",
    "@id": `${url}#product`,
    name: space.name,
    description: space.description ?? seo.description,
    image: absoluteUrl(space.image_url ?? "/opengraph-image"),
    url,
    brand: { "@id": BUSINESS_ID },
    offers: prices.map((p) => ({
      "@type": "Offer",
      name: `${space.name} – ${durationLabel(p.duration)}`,
      priceCurrency: "LKR",
      price: p.price,
      availability: "https://schema.org/InStock",
      url,
    })),
  };

  return (
    <>
    <JsonLd
      nodes={[
        ...pageNodes({ ...seo, name: space.name, parent: { name: "Book a Space", path: "/booking" } }),
        ...(prices.length > 0 ? [productNode] : []),
      ]}
    />
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3">
          <div className="relative h-64 w-full overflow-hidden rounded-xl bg-brand-dark/5">
            <Image
              src={space.image_url ?? "/images/spaces/placeholder.svg"}
              alt={space.name}
              fill
              unoptimized={!space.image_url}
              className="object-cover"
            />
          </div>
          <h1 className="mt-6 text-3xl font-bold text-brand-dark">{space.name}</h1>
          <Badge variant="secondary" className="mt-2">
            Up to {space.capacity} pax
          </Badge>
          {space.description ? (
            <p className="mt-4 text-muted-foreground">{space.description}</p>
          ) : null}
          {space.amenities.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {space.amenities.map((amenity) => (
                <Badge key={amenity} variant="outline">
                  {amenity}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>

        <div className="min-w-0 lg:col-span-2 lg:row-span-2">
          <BookingWidget space={space} />
        </div>

        {prices.length > 0 ? (
          <section className="min-w-0 lg:col-span-3">
            <h2 className="text-xl font-bold text-brand-dark">{space.name} prices</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              For {people(space.capacity)} at Cowork.lk in Kottawa, Pannipitiya. WiFi, air conditioning, coffee and tea
              are included.
            </p>
            <table className="mt-4 w-full rounded-xl border bg-white text-sm">
              <thead className="sr-only">
                <tr>
                  <th>Duration</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {prices.map((p) => (
                  <tr key={p.id} className="border-t first:border-t-0">
                    <th scope="row" className="px-4 py-3 text-left font-medium">
                      {durationLabel(p.duration)}
                      {DURATION_HOURS[p.duration] ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {DURATION_HOURS[p.duration]}
                        </span>
                      ) : null}
                    </th>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold">{lkr(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {prices.some((p) => p.duration === "evening") ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Evening bookings add a {lkr(FROM_PRICES.eveningFee)} convenience fee.
              </p>
            ) : null}
            <p className="mt-3 text-sm">
              <Link href="/pricing" className="font-bold text-brand hover:underline">Compare all prices</Link>
            </p>
          </section>
        ) : null}
      </div>
    </main>
    </>
  );
}
