import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconBulb, IconCalendar, IconCoins } from "@tabler/icons-react";
import { CtaLink } from "@/components/cta-link";
import { Eyebrow } from "@/components/page-header";
import { SaveDestinationButton } from "@/components/save-destination-button";
import { ApiError } from "@/lib/api/client";
import { destinationsApi } from "@/lib/api/endpoints";
import { fmtMoney, monthNames } from "@/lib/format";
import { OG_BASE, jsonLd } from "@/lib/site";
import { getSessionUser } from "@/lib/supabase/server";

async function load(slug: string) {
  try {
    return await destinationsApi.get(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e; // surfaces the route error boundary
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const d = await destinationsApi.get(slug);
    const title = `${d.name}, ${d.country}: travel guide`;
    return {
      title,
      description: `${d.tagline} Best months to visit, typical daily costs, highlights and local tips for ${d.name}.`,
      alternates: { canonical: `/explore/${d.slug}` },
      openGraph: { ...OG_BASE, type: "article", url: `/explore/${d.slug}`, images: [{ url: d.image, alt: d.image_credit.caption }] },
    };
  } catch {
    return { title: "Destination" };
  }
}

export default async function DestinationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [d, user] = await Promise.all([load(slug), getSessionUser()]);
  const cost = d.typical_daily_cost;

  return (
    <article className="mx-auto flex max-w-7xl flex-col gap-3">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: d.name,
          description: d.description,
          image: d.image,
          geo: { "@type": "GeoCoordinates", latitude: d.lat, longitude: d.lng },
          containedInPlace: { "@type": "Country", name: d.country },
          touristType: d.tags,
        })}
      />
      <header className="rounded-4xl bg-card p-3">
        {/* Photo inset 12px in a rounded-4xl panel → rounded-2xl (concentric) */}
        <div className="relative isolate flex min-h-[60svh] flex-col justify-end overflow-hidden rounded-2xl p-6 text-white sm:p-10">
          <Image
            src={d.image}
            alt={d.image_credit.caption}
            fill
            priority
            sizes="100vw"
            className="-z-10 object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />
          <nav
            aria-label="Breadcrumb"
            className="glass absolute top-4 left-4 rounded-full px-3 py-1.5 text-xs text-foreground"
          >
            <Link
              href="/explore"
              className="text-muted-foreground hover:text-foreground"
            >
              Explore
            </Link>{" "}
            <span aria-hidden className="text-muted-foreground">
              /
            </span>{" "}
            {d.name}
          </nav>
          <p className="text-sm text-white/80">
            {d.country} · {d.region}
          </p>
          <h1 className="mt-1 text-5xl leading-[0.95] font-normal tracking-[-0.045em] sm:text-8xl">
            {d.name}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/85">{d.tagline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <CtaLink
              href={`/trips/new?destination=${encodeURIComponent(d.name)}`}
            >
              Plan a trip here
            </CtaLink>
            <SaveDestinationButton
              d={d}
              signedIn={!!user}
              className="glass border-transparent text-foreground hover:bg-card"
            />
          </div>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[1fr_22rem]">
        <div className="rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-12">
          <section className="px-4 sm:px-8">
            <Eyebrow>About {d.name}</Eyebrow>
            <h2 className="sr-only">About</h2>
            <p className="mt-6 text-2xl leading-snug font-normal tracking-[-0.02em] sm:text-3xl">
              {d.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {d.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-muted px-3 py-1 text-sm capitalize"
                >
                  {t}
                </span>
              ))}
            </div>
          </section>

          <section className="mt-12">
            <h2 className="px-4 text-2xl font-normal tracking-tight sm:px-8">
              Highlights
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {d.highlights.map((h) => (
                <li key={h.name} className="rounded-2xl bg-muted p-6">
                  <span className="rounded-full bg-card px-2.5 py-1 text-xs text-muted-foreground capitalize">
                    {h.kind}
                  </span>
                  <h3 className="mt-6 text-lg font-medium tracking-tight">
                    {h.name}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {h.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-3 rounded-2xl bg-muted p-6 sm:p-8">
            <h2 className="flex items-center gap-3 text-2xl font-normal tracking-tight">
              <span
                className="grid size-10 place-items-center rounded-full bg-card"
                aria-hidden
              >
                <IconBulb className="size-5" />
              </span>
              Local tips
            </h2>
            <ul className="mt-6 space-y-3">
              {d.tips.map((t) => (
                <li key={t} className="flex gap-3 text-muted-foreground">
                  <span
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                  {t}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-4xl bg-card p-7">
            <h2 className="flex items-center gap-2 text-sm text-muted-foreground">
              <IconCalendar className="size-4" aria-hidden /> Best time to go
            </h2>
            <p className="mt-3 text-2xl tracking-tight">
              {monthNames(d.best_months)}
            </p>
          </div>
          <div className="rounded-4xl bg-card p-7">
            <h2 className="flex items-center gap-2 text-sm text-muted-foreground">
              <IconCoins className="size-4" aria-hidden /> Typical daily spend
            </h2>
            <dl className="mt-4 space-y-3">
              {(
                [
                  ["Budget", cost.budget],
                  ["Mid-range", cost.mid],
                  ["Luxury", cost.luxury],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between">
                  <dt className="text-sm text-muted-foreground">{k}</dt>
                  <dd className="text-xl tracking-tight tabular-nums">
                    {fmtMoney(v, cost.currency)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Per person per day, excluding flights. Rough guide only.
            </p>
          </div>
          <p className="px-4 text-xs text-muted-foreground">
            Photo: {d.image_credit.caption}, {d.image_credit.author},{" "}
            <a
              href={d.image_credit.source}
              className="underline underline-offset-2"
              target="_blank"
              rel="noreferrer"
            >
              {d.image_credit.license}
            </a>
          </p>
        </aside>
      </div>
    </article>
  );
}
