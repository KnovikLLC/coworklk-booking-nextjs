import type { MetadataRoute } from "next";
import { LOCATION_PAGES } from "@/lib/seo/locations";

// Every indexable page except the per-space /booking/<slug> ones. Drives the
// sitemap and dateModified in structured data. `updated` is when the page's
// content last really changed — bump it with the content, not on every deploy,
// or search engines learn to ignore it.
export interface PublicPage {
  path: string;
  updated: string;
  priority: number;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
}

export const PUBLIC_PAGES: PublicPage[] = [
  { path: "/", updated: "2027-01-01", priority: 1, changeFrequency: "weekly" },
  { path: "/booking", updated: "2027-01-01", priority: 0.9, changeFrequency: "daily" },
  ...LOCATION_PAGES.map((p) => ({
    path: `/${p.slug}`,
    updated: p.updated,
    priority: 0.9,
    changeFrequency: "weekly" as const,
  })),
  { path: "/pricing", updated: "2027-01-01", priority: 0.8, changeFrequency: "weekly" },
  { path: "/meeting-rooms", updated: "2027-01-01", priority: 0.8, changeFrequency: "weekly" },
  { path: "/faq", updated: "2027-01-01", priority: 0.7, changeFrequency: "monthly" },
  { path: "/about", updated: "2026-11-24", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tour", updated: "2027-01-01", priority: 0.6, changeFrequency: "monthly" },
  { path: "/community", updated: "2027-01-01", priority: 0.6, changeFrequency: "weekly" },
  { path: "/events", updated: "2027-01-01", priority: 0.6, changeFrequency: "weekly" },
  { path: "/contact", updated: "2027-01-01", priority: 0.5, changeFrequency: "monthly" },
  { path: "/terms", updated: "2026-07-13", priority: 0.2, changeFrequency: "yearly" },
  { path: "/privacy", updated: "2026-07-13", priority: 0.2, changeFrequency: "yearly" },
];

export function pageUpdated(path: string): string | undefined {
  return PUBLIC_PAGES.find((p) => p.path === path)?.updated;
}
