import type { Metadata } from "next";
import Link from "next/link";
import { IconSearch } from "@tabler/icons-react";
import { DestinationCard } from "@/components/destination-card";
import { Eyebrow } from "@/components/page-header";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { destinationsApi } from "@/lib/api/endpoints";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Explore destinations",
  description:
    "Browse destinations across Europe, Asia, Africa, the Americas and Oceania, with the best months to go, typical daily costs and local tips.",
  alternates: { canonical: "/explore" }, // search/region filters collapse onto one URL
};

const REGIONS = ["Europe", "Asia", "Africa", "North America", "South America", "Oceania"];

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ q?: string; region?: string }> }) {
  const { q = "", region = "" } = await searchParams;
  let result: Awaited<ReturnType<typeof destinationsApi.list>> | null = null;
  let error: unknown = null;
  try {
    result = await destinationsApi.list({ q, region, limit: 100 });
  } catch (e) {
    error = e;
  }

  const href = (r: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (r) p.set("region", r);
    return `/explore${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-7xl rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-6 px-4 sm:px-8 lg:px-10">
        <div className="space-y-4">
          <Eyebrow>Explore</Eyebrow>
          <h1 className="text-4xl leading-[1.05] font-normal tracking-[-0.04em] sm:text-6xl">
            Find your next <span className="font-display tracking-normal">escape</span>
          </h1>
          <p className="max-w-md text-muted-foreground">Browse hand-picked places, then plan a trip in one click.</p>
        </div>
        <form action="/explore" className="flex w-full max-w-md items-center gap-1 rounded-full bg-muted p-1.5" role="search">
          {region && <input type="hidden" name="region" value={region} />}
          <label htmlFor="q" className="sr-only">Search destinations</label>
          <Input id="q" name="q" defaultValue={q} placeholder="Search by city, country or vibe…" className="h-10 bg-transparent focus-visible:bg-card" />
          <Button type="submit" size="icon" aria-label="Search">
            <IconSearch />
          </Button>
        </form>
      </div>

      <nav aria-label="Regions" className="mt-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:px-8 lg:px-10">
        {["", ...REGIONS].map((r) => (
          <Link
            key={r || "all"}
            href={href(r)}
            aria-current={r === region ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full bg-muted px-4 py-2 text-sm transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
              r === region && "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {r || "All"}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        {error ? (
          <ErrorState title="Couldn't load destinations" error={error} />
        ) : result!.items.length === 0 ? (
          <p className="rounded-2xl bg-muted p-12 text-center text-muted-foreground">
            No destinations match. <Link href="/explore" className="font-medium text-foreground underline-offset-4 hover:underline">Clear filters</Link>
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {result!.items.map((d, i) => (
              <DestinationCard key={d.slug} d={d} priority={i < 4} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
