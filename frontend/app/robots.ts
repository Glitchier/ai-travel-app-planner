import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { PROTECTED } from "@/proxy";

export default function robots(): MetadataRoute.Robots {
  return {
    // Signed-in app routes redirect to /login for crawlers anyway. /share stays crawlable so bots see its noindex.
    rules: { userAgent: "*", allow: "/", disallow: [...PROTECTED, "/auth/"] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
