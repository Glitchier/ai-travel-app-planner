import type { MetadataRoute } from "next";
import { destinationsApi } from "@/lib/api/endpoints";
import { SITE } from "@/lib/site";

export const revalidate = 3600; // pick up catalogue changes without a redeploy

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: SITE.url, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/explore`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE.url}/how-it-works`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE.url}/pricing`, changeFrequency: "monthly", priority: 0.5 },
  ];
  try {
    // ponytail: first 100 destinations (API max); page through if the catalogue outgrows that.
    const { items } = await destinationsApi.list({ limit: 100 });
    return [
      ...pages,
      ...items.map((d) => ({ url: `${SITE.url}/explore/${d.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ];
  } catch {
    return pages; // backend down: still serve the static pages
  }
}
