import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveSpaces } from "@/lib/data/spaces";
import { slugify } from "@/lib/spaces";
import { SITE_URL } from "@/lib/seo/business";
import { absoluteUrl } from "@/lib/seo/metadata";
import { PUBLIC_PAGES } from "@/lib/seo/pages";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: page.updated,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  let spaceEntries: MetadataRoute.Sitemap = [];
  try {
    const spaces = await getActiveSpaces(createAdminClient());
    spaceEntries = spaces.map((space) => ({
      url: `${SITE_URL}/booking/${slugify(space.name)}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));
  } catch {
    // Sitemap generation must never fail the build over a DB hiccup;
    // static routes above are still valid without the per-space entries.
  }

  return [...staticEntries, ...spaceEntries];
}
