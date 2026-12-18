"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconArrowUpRight, IconSparkles } from "@tabler/icons-react";
import { DestinationCard } from "@/components/destination-card";
import { TripGrid } from "@/components/trips/trip-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe, useSavedDestinations } from "@/hooks/use-me";
import { useTrips } from "@/hooks/use-trips";
import { destinationsApi } from "@/lib/api/endpoints";

function Stat({ label, value, href }: { label: string; value: number | undefined; href: string }) {
  return (
    <Link href={href} className="group flex flex-col justify-between rounded-2xl bg-muted p-5 outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <IconArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:rotate-45 motion-reduce:transition-none" aria-hidden />
      </div>
      {value === undefined ? <Skeleton className="mt-6 h-12 w-14 bg-card" /> : <p className="mt-6 text-5xl font-normal tracking-[-0.05em] tabular-nums">{value}</p>}
    </Link>
  );
}

function Section({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-2xl font-normal tracking-[-0.03em]">{title}</h2>
        {href && (
          <Link href={href} className="group inline-flex items-center gap-2 rounded-full text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            View all
            <span className="grid size-8 place-items-center rounded-full bg-muted transition-transform group-hover:rotate-45 motion-reduce:transition-none" aria-hidden>
              <IconArrowUpRight className="size-4" />
            </span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function DashboardContent() {
  const router = useRouter();
  const me = useMe();
  const all = useTrips({ limit: 1 });
  const upcoming = useTrips({ when: "upcoming", limit: 1 });
  const saved = useSavedDestinations();
  const suggestions = useQuery({ queryKey: ["destinations", "suggested"], queryFn: () => destinationsApi.list({ limit: 4 }) });

  // First-run: send new users through onboarding once.
  useEffect(() => {
    if (me.data && !me.data.onboarded) router.replace("/onboarding");
  }, [me.data, router]);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <Link
          href="/trips/new"
          className="group flex min-h-44 flex-col justify-between rounded-2xl bg-primary p-5 text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 sm:col-span-3 lg:col-span-1"
        >
          <div className="flex items-start justify-between">
            <span className="grid size-11 place-items-center rounded-full bg-primary-foreground/10" aria-hidden><IconSparkles className="size-5" /></span>
            <span className="grid size-11 place-items-center rounded-full bg-primary-foreground text-primary transition-transform group-hover:rotate-45 motion-reduce:transition-none" aria-hidden>
              <IconArrowUpRight className="size-5" />
            </span>
          </div>
          <span>
            <span className="block text-2xl font-normal tracking-[-0.03em]">Plan a new trip</span>
            <span className="block text-sm text-primary-foreground/70">Itinerary in a few minutes</span>
          </span>
        </Link>
        <Stat label="Trips planned" value={all.data?.total} href="/trips" />
        <Stat label="Upcoming" value={upcoming.data?.total} href="/trips" />
        <Stat label="Saved places" value={saved.data?.length} href="/saved" />
      </div>

      <Section title="Upcoming trips" href="/trips">
        <TripGrid
          filters={{ when: "upcoming", sort: "start_date", limit: 3 }}
          empty={{ title: "No upcoming trips", description: "Pick a destination and dates. We'll draft the rest." }}
        />
      </Section>

      <Section title="Recently created">
        <TripGrid filters={{ sort: "-created_at", limit: 3 }} empty={{ title: "Nothing here yet", description: "Your newest trips will show up here." }} />
      </Section>

      {suggestions.data && suggestions.data.items.length > 0 && (
        <Section title="Ideas for your next trip" href="/explore">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {suggestions.data.items.map((d) => <DestinationCard key={d.slug} d={d} />)}
          </div>
        </Section>
      )}
    </>
  );
}
