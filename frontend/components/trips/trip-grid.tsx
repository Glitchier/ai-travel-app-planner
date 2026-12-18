"use client";

import Link from "next/link";
import { IconMap2 } from "@tabler/icons-react";
import { ErrorState } from "@/components/states";
import { TripCard, TripCardSkeleton } from "@/components/trips/trip-card";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useTrips } from "@/hooks/use-trips";
import type { TripFilters } from "@/lib/api/endpoints";

export function TripGrid({ filters, empty }: { filters: TripFilters; empty: { title: string; description: string } }) {
  const trips = useTrips(filters);

  if (trips.isPending)
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <TripCardSkeleton key={i} />)}
      </div>
    );
  if (trips.isError) return <ErrorState title="Couldn't load trips" error={trips.error} onRetry={() => trips.refetch()} />;
  if (trips.data.items.length === 0)
    return (
      <Empty className="rounded-2xl border-0 bg-muted">
        <EmptyHeader>
          <EmptyMedia variant="icon"><IconMap2 /></EmptyMedia>
          <EmptyTitle>{empty.title}</EmptyTitle>
          <EmptyDescription>{empty.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild><Link href="/trips/new">Plan a trip</Link></Button>
        </EmptyContent>
      </Empty>
    );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {trips.data.items.map((t) => <TripCard key={t.id} trip={t} />)}
    </div>
  );
}
