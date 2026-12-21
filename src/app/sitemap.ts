import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { shop } from "@/config/shop";
import { categories, departments } from "@/config/categories";
import { policyPages } from "@/config/policies";
import { CATALOG_TAG, getProductSlugs } from "@/lib/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("days");
  cacheTag(CATALOG_TAG);
  const url = (path: string) => new URL(path, shop.siteUrl).toString();
  const slugs = await getProductSlugs();
  return [
    { url: url("/"), changeFrequency: "daily", priority: 1 },
    ...departments.map((d) => ({ url: url(`/d/${d.id}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...categories.map((c) => ({ url: url(`/c/${c.slug}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...slugs.map((s) => ({ url: url(`/p/${s}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: url("/stores"), changeFrequency: "monthly", priority: 0.6 },
    { url: url("/room-planner"), changeFrequency: "monthly", priority: 0.5 },
    ...policyPages.map((p) => ({ url: url(`/policies/${p.slug}`), changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
