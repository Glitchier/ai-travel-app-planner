import Image from "next/image";
import Link from "next/link";
import { IconArrowUpRight, IconCalendar, IconMap2, IconUsers } from "@tabler/icons-react";
import { TripStatusBadge } from "@/components/trips/trip-status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { TripSummary } from "@/lib/api/types";
import { fmtRange, tripLength } from "@/lib/format";

// Grey tile with the cover inset 8px: rounded-2xl outer → rounded-xl photo (concentric).
export function TripCard({ trip }: { trip: TripSummary }) {
  const days = tripLength(trip.start_date, trip.end_date);
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group flex flex-col rounded-2xl bg-muted p-2 outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-card">
        {trip.cover_image ? (
          <Image src={trip.cover_image} alt="" fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none" />
        ) : (
          <IconMap2 className="absolute inset-0 m-auto size-10 text-muted-foreground/40" aria-hidden />
        )}
        <div className="absolute top-3 left-3"><TripStatusBadge status={trip.status} /></div>
        <span className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white text-black transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none" aria-hidden>
          <IconArrowUpRight className="size-4" />
        </span>
      </div>
      <div className="space-y-2 px-2 pt-3 pb-2">
        <h3 className="line-clamp-1 text-lg font-medium tracking-tight">{trip.title}</h3>
        <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1">
            <IconCalendar className="size-3.5" aria-hidden /> {fmtRange(trip.start_date, trip.end_date)} · {days} {days === 1 ? "day" : "days"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1">
            <IconUsers className="size-3.5" aria-hidden /> {trip.travelers}
            <span className="sr-only">{trip.travelers === 1 ? "traveller" : "travellers"}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

export function TripCardSkeleton() {
  return (
    <div className="rounded-2xl bg-muted p-2">
      <Skeleton className="aspect-[4/3] rounded-xl bg-card" />
      <div className="space-y-2 px-2 pt-3 pb-2">
        <Skeleton className="h-5 w-3/4 bg-card" />
        <Skeleton className="h-6 w-1/2 rounded-full bg-card" />
      </div>
    </div>
  );
}
