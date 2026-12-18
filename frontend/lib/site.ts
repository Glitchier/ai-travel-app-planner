// Site-wide SEO constants. NEXT_PUBLIC_SITE_URL must be the public origin in production
// (absolute URLs in Open Graph tags, canonicals, sitemap and robots.txt all derive from it).
export const SITE = {
  name: "Travelingo",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  description:
    // Keep under ~125 characters: social previews truncate longer descriptions.
    "Plan a day-by-day trip in minutes: an itinerary built around your dates, budget and travel style, with every stop editable.",
};

/** Base Open Graph fields. A page that sets `openGraph` replaces the parent's, so spread this in. */
export const OG_BASE = { type: "website", siteName: SITE.name, locale: "en_US" } as const;

/** Serialises JSON-LD for a <script> tag; escapes `<` so data can't close the tag. */
export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
