"use client";

import Image from "next/image";
import Link from "next/link";
import { IconCalendar, IconHeart, IconHeartFilled, IconSparkles } from "@tabler/icons-react";
import { PageHeader } from "@/components/page-header";
import { ErrorState } from "@/components/states";
import { TripCardSkeleton } from "@/components/trips/trip-card";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useSavedDestinations, useToggleSaved } from "@/hooks/use-me";
import type { Destination } from "@/lib/api/types";
import { monthNames } from "@/lib/format";

const GRID = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"; // same grid as the trips list

export default function SavedPage() {
  const saved = useSavedDestinations();
  const toggle = useToggleSaved();

  return (
    <>
      <PageHeader eyebrow="Saved" title={<>Saved <span className="font-display tracking-normal">places</span></>} description="Destinations you've bookmarked for later." />
      {saved.isPending ? (
        <div className={GRID}>
          {Array.from({ length: 3 }, (_, i) => <TripCardSkeleton key={i} />)}
        </div>
      ) : saved.isError ? (
        <ErrorState error={saved.error} onRetry={() => saved.refetch()} />
      ) : saved.data.length === 0 ? (
        <Empty className="rounded-2xl border-0 bg-muted">
          <EmptyHeader>
            <EmptyMedia variant="icon"><IconHeart /></EmptyMedia>
            <EmptyTitle>Nothing saved yet</EmptyTitle>
            <EmptyDescription>Tap “Save” on any destination to keep it here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button asChild><Link href="/explore">Explore destinations</Link></Button></EmptyContent>
        </Empty>
      ) : (
        <ul className={GRID}>
          {saved.data.map((d) => (
            <SavedCard key={d.slug} d={d} onRemove={() => toggle.mutate({ dest: d, saved: true })} />
          ))}
        </ul>
      )}
    </>
  );
}

// Same shape as TripCard: grey tile, photo inset 8px (rounded-2xl → rounded-xl), details below.
// The title link is stretched over the whole tile; the heart and Plan sit above it (z-10).
function SavedCard({ d, onRemove }: { d: Destination; onRemove: () => void }) {
  return (
    <li className="group relative flex flex-col rounded-2xl bg-muted p-2 transition-colors hover:bg-accent has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-card">
        <Image
          src={d.image}
          alt={d.image_credit.caption}
          fill
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
        />
        <span className="glass absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-medium text-foreground">{d.region}</span>
        <Button
          size="icon"
          variant="outline"
          className="absolute top-3 right-3 z-10 rounded-full border-transparent"
          aria-label={`Remove ${d.name} from saved`}
          title="Remove from saved"
          onClick={onRemove}
        >
          <IconHeartFilled className="text-primary" />
        </Button>
      </div>
      <div className="flex items-end justify-between gap-3 px-2 pt-3 pb-2">
        <div className="min-w-0 space-y-2">
          <h3 className="line-clamp-1 text-lg font-medium tracking-tight">
            <Link href={`/explore/${d.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
              {d.name}
            </Link>
          </h3>
          <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
            <span className="rounded-full bg-card px-2.5 py-1">{d.country}</span>
            {d.best_months.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1" title="Best months to visit">
                <IconCalendar className="size-3.5" aria-hidden /> {monthNames(d.best_months.slice(0, 2))}
              </span>
            )}
          </div>
        </div>
        <Button size="sm" className="relative z-10 shrink-0" asChild>
          <Link href={`/trips/new?destination=${encodeURIComponent(d.name)}`}>
            <IconSparkles data-icon="inline-start" /> Plan
          </Link>
        </Button>
      </div>
    </li>
  );
}
