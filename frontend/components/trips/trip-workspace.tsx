"use client";

import { Eyebrow } from "@/components/page-header";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconDots, IconRefresh, IconTrash } from "@tabler/icons-react";
import { ErrorState } from "@/components/states";
import { DraftOrFailedState, GeneratingState } from "@/components/trips/generation-states";
import { RoadmapView } from "@/components/trips/roadmap-view";
import { ShareDialog } from "@/components/trips/share-dialog";
import { TripView } from "@/components/trips/trip-view";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useDeleteTrip, useGenerateTrip, useRoadmap, useTrip } from "@/hooks/use-trips";
import { ApiError } from "@/lib/api/client";

export function TripWorkspace({ id }: { id: string }) {
  const router = useRouter();
  const trip = useTrip(id);
  const generate = useGenerateTrip(id);
  const roadmap = useRoadmap(id);
  const del = useDeleteTrip();
  const [confirm, setConfirm] = useState<"delete" | "regenerate" | null>(null);

  if (trip.isPending)
    return (
      <div className="mx-auto max-w-7xl" aria-busy="true" aria-label="Loading trip">
        {/* Mirrors TripView: cover, then day tabs (desktop) or section tabs (mobile), then overview + side panel. */}
        <Skeleton className="mb-6 h-56 rounded-3xl sm:h-72" />
        <Skeleton className="mb-4 h-11 rounded-full lg:hidden" />
        <div className="mb-6 hidden gap-2 lg:flex">
          {["w-24", "w-16", "w-16", "w-16", "w-24", "w-32"].map((w, i) => <Skeleton key={i} className={`h-9 rounded-full ${w}`} />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
            </div>
            <Skeleton className="h-48 rounded-3xl" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-44 rounded-3xl" />
              <Skeleton className="h-44 rounded-3xl" />
            </div>
          </div>
          <div className="hidden h-[34rem] flex-col gap-3 rounded-3xl p-3 ring-1 ring-border lg:flex">
            <Skeleton className="h-11 rounded-full" />
            <Skeleton className="flex-1 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  if (trip.isError)
    return trip.error instanceof ApiError && trip.error.status === 404 ? (
      <ErrorState title="Trip not found" error={new Error("It may have been deleted, or the link is wrong.")} />
    ) : (
      <ErrorState title="Couldn't load this trip" error={trip.error} onRetry={() => trip.refetch()} />
    );

  const t = trip.data;
  const actions = (
    <div className="flex gap-2">
      {t.status === "ready" && <ShareDialog trip={t} />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="More actions"><IconDots /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem disabled={t.status === "generating"} onSelect={() => setConfirm("regenerate")}>
            <IconRefresh /> Regenerate whole trip
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}><IconTrash /> Delete trip</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm === "delete" ? "Delete this trip?" : "Regenerate the whole trip?"}</DialogTitle>
            <DialogDescription>
              {confirm === "delete"
                ? "The itinerary, chat and share link will be permanently removed."
                : "Every day will be replaced with a new plan, and your edits will be lost."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button
              variant={confirm === "delete" ? "destructive" : "default"}
              disabled={del.isPending || generate.isPending}
              onClick={() => {
                if (confirm === "delete") del.mutate(id, { onSuccess: () => router.replace("/trips") });
                else generate.mutate(undefined, { onSettled: () => setConfirm(null) });
              }}
            >
              {(del.isPending || generate.isPending) && <Spinner />} {confirm === "delete" ? "Delete" : "Regenerate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  if (t.status === "generating" || t.status === "draft" || t.status === "failed")
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-start justify-between gap-4 pt-2">
          <div className="space-y-3">
            <Eyebrow>{t.status === "draft" && t.roadmap ? "Your roadmap" : t.destination}</Eyebrow>
            <h1 className="text-3xl font-normal tracking-[-0.03em] sm:text-4xl">{t.title}</h1>
          </div>
          {actions}
        </div>
        {t.status === "generating" ? (
          <GeneratingState destination={t.destination} />
        ) : t.status === "draft" && t.roadmap ? (
          <RoadmapView
            trip={t}
            onApprove={() => generate.mutate()}
            approving={generate.isPending}
            onRevise={(instructions) => roadmap.mutate(instructions)}
            revising={roadmap.isPending}
          />
        ) : t.status === "draft" ? (
          <DraftOrFailedState failed={false} errorCode={null} pending={roadmap.isPending} onGenerate={() => roadmap.mutate(undefined)} />
        ) : (
          <DraftOrFailedState failed errorCode={t.error_code} pending={generate.isPending} onGenerate={() => generate.mutate()} />
        )}
      </div>
    );

  return <TripView trip={t} actions={actions} />;
}
