import type { Metadata } from "next";
import { BUSINESS_ID, SITE_URL } from "@/lib/seo/business";
import { pageUpdated } from "@/lib/seo/pages";

export interface PageSeo {
  /** Site-relative, starting with "/". */
  path: string;
  title: string;
  description: string;
}

// Every public page must go through this: Next merges metadata shallowly, so
// a page that skips `twitter` or `openGraph` is shared with the home page's.
export function pageMetadata({ path, title, description, image }: PageSeo & { image?: string | null }): Metadata {
  const images = [image || "/opengraph-image"];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "en_LK", siteName: "Cowork.lk", title, description, url: path, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export function absoluteUrl(path: string) {
  return path === "/" ? SITE_URL : new URL(path, SITE_URL).toString();
}

// WebPage + BreadcrumbList nodes, tied to the business entity in the root
// layout. `name` is the breadcrumb label; the home page has no breadcrumb.
export function pageNodes({
  path,
  title,
  description,
  name,
  type = "WebPage",
  parent,
}: PageSeo & {
  name: string;
  type?: "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";
  parent?: { name: string; path: string };
}): object[] {
  const url = absoluteUrl(path);
  const updated = pageUpdated(path);
  const page = {
    "@type": type,
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    ...(updated ? { dateModified: updated } : {}),
    inLanguage: "en-LK",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": BUSINESS_ID },
  };
  if (path === "/") return [page];

  const trail = [{ name: "Home", path: "/" }, ...(parent ? [parent] : []), { name, path }];
  return [
    { ...page, breadcrumb: { "@id": `${url}#breadcrumb` } },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: trail.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: absoluteUrl(item.path),
      })),
    },
  ];
}

export interface Faq {
  question: string;
  answer: string;
}

export function faqNode(faqs: Faq[]): object {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}
