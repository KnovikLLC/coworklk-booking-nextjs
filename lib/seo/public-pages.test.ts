import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Metadata } from "next";
import { createSupabaseMock } from "@/test/helpers/supabase-mock";
import { PUBLIC_PAGES } from "@/lib/seo/pages";
import { absoluteUrl, pageNodes } from "@/lib/seo/metadata";

let db = createSupabaseMock();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => db.client }));

const SITE = `${process.cwd()}/app/(site)`;
const load = async (path: string): Promise<Metadata> =>
  (await import(/* @vite-ignore */ `${SITE}${path === "/" ? "" : path}/page.tsx`)).metadata;

function check(meta: Metadata, path: string) {
  expect(meta.alternates?.canonical).toBe(path);
  expect(meta.openGraph).toMatchObject({ url: path, title: meta.title, description: meta.description });
  expect(meta.twitter).toMatchObject({ title: meta.title, description: meta.description });
  expect((meta.description as string).length).toBeGreaterThan(70);
  expect((meta.description as string).length).toBeLessThanOrEqual(200);
}

describe("public page metadata", () => {
  it.each(PUBLIC_PAGES.map((p) => p.path))("%s describes itself", async (path) => {
    check(await load(path), path);
  });

  it("gives every page its own title and description", async () => {
    const all = await Promise.all(PUBLIC_PAGES.map((p) => load(p.path)));
    expect(new Set(all.map((m) => m.title)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.description)).size).toBe(all.length);
  });

  it("lists every indexable page in the sitemap", async () => {
    const folders = readdirSync(SITE, { withFileTypes: true }).filter(
      (d) => d.isDirectory() && existsSync(`${SITE}/${d.name}/page.tsx`)
    );
    for (const { name } of folders) {
      const meta = await load(`/${name}`);
      const noindex = typeof meta.robots === "object" && meta.robots?.index === false;
      expect([name, PUBLIC_PAGES.some((p) => p.path === `/${name}`)]).toEqual([name, !noindex]);
    }
  });

  it("describes an individual space with its own price", async () => {
    db = createSupabaseMock();
    db.queue("spaces", {
      data: [
        {
          id: "1", name: "Hot Desk", type: "hot_desk", capacity: 1, image_url: null, amenities: [],
          pricing: [{ id: "p", duration: "half_day", price: 599, is_active: true }],
        },
      ],
      error: null,
    });
    const { generateMetadata } = await import("@/app/(site)/booking/[slug]/page");
    const meta = await generateMetadata({ params: { slug: "hot-desk" } });
    check(meta, "/booking/hot-desk");
    expect(meta.title).toContain("LKR 599");
  });
});

describe("pageNodes", () => {
  it("builds a breadcrumb through the parent page", () => {
    const [page, crumb] = pageNodes({
      path: "/booking/hot-desk", title: "t", description: "d", name: "Hot Desk",
      parent: { name: "Book a Space", path: "/booking" },
    }) as Record<string, unknown>[];
    expect(page).not.toHaveProperty("dateModified");
    expect((crumb.itemListElement as { item: string }[]).map((i) => i.item)).toEqual([
      absoluteUrl("/"), absoluteUrl("/booking"), absoluteUrl("/booking/hot-desk"),
    ]);
  });
});
