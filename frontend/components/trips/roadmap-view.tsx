"use client";

import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { IconArrowRight, IconBed, IconRefresh, IconRoute, IconSparkles } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { RoadmapLeg, Trip } from "@/lib/api/types";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

function Leg({ label, leg, currency }: { label: string; leg: RoadmapLeg; currency: string }) {
  return (
    <li className="relative pl-12">
      <span className="absolute top-0 left-0 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden>
        <IconRoute className="size-4" />
      </span>
      <p className="text-xs font-medium text-muted-foreground uppercase">{label}</p>
      <p className="font-medium">
        {leg.from_place} <IconArrowRight className="inline size-3.5" aria-label="to" /> {leg.to_place}
      </p>
      <p className="text-sm text-muted-foreground">
        {leg.mode} · {leg.duration}
        {leg.est_cost != null && ` · ≈ ${fmtMoney(leg.est_cost, currency)}`}
      </p>
      {leg.notes && <p className="mt-1 text-sm text-muted-foreground">{leg.notes}</p>}
    </li>
  );
}

type TimelineDay = { day_number: number; title: string; base?: string; highlights: string[] };

/** Vertical journey timeline: outbound leg, days, return leg. */
export function RoadmapTimeline({
  trip, days, className,
}: { trip: Trip; days: TimelineDay[]; className?: string }) {
  const r = trip.roadmap;
  return (
    <ol className={cn("relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-px before:bg-border", className)}>
      {r?.outbound && <Leg label="Getting there" leg={r.outbound} currency={trip.currency} />}
      {days.map((d) => {
        const body = (
          <>
            <span className="block text-xs font-medium text-muted-foreground uppercase">
              Day {d.day_number} · {format(addDays(parseISO(trip.start_date), d.day_number - 1), "EEE d MMM")}
            </span>
            <span className="block font-medium">{d.title}</span>
            {d.base && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <IconBed className="size-4" aria-hidden /> Stay in {d.base}
              </span>
            )}
            {!!d.highlights.length && (
              <span className="mt-2 flex flex-wrap gap-1.5">
                {d.highlights.map((h) => (
                  <span key={h} className="rounded-full bg-muted px-3 py-1 text-xs">{h}</span>
                ))}
              </span>
            )}
          </>
        );
        return (
          <li key={d.day_number} className="relative pl-12">
            <span className="absolute top-0 left-0 grid size-9 place-items-center rounded-full bg-muted text-sm font-medium ring-4 ring-card" aria-hidden>
              {d.day_number}
            </span>
            {body}
          </li>
        );
      })}
      {r?.return_leg && <Leg label="Getting back" leg={r.return_leg} currency={trip.currency} />}
    </ol>
  );
}

export function RoadmapView({
  trip, onApprove, approving, onRevise, revising,
}: {
  trip: Trip;
  onApprove: () => void;
  approving: boolean;
  onRevise: (instructions: string) => void;
  revising: boolean;
}) {
  const r = trip.roadmap!;
  const [change, setChange] = useState("");
  const busy = approving || revising;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-7">
        <p className="text-muted-foreground">{r.summary}</p>
        <RoadmapTimeline trip={trip} days={r.days} className="mt-6" />
      </div>

      <form
        className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-7"
        onSubmit={(e) => {
          e.preventDefault();
          if (change.trim()) onRevise(change.trim());
        }}
      >
        <Field>
          <FieldLabel htmlFor="roadmap-change">Want changes?</FieldLabel>
          <Textarea
            id="roadmap-change" rows={2} maxLength={500} value={change} onChange={(e) => setChange(e.target.value)}
            placeholder="e.g. add a night in Chandratal, skip the long drive on day 3"
          />
        </Field>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" size="lg" onClick={onApprove} disabled={busy}>
            {approving ? <Spinner /> : <IconSparkles data-icon="inline-start" />} Looks good, plan the details
          </Button>
          <Button type="submit" size="lg" variant="secondary" disabled={busy || !change.trim()}>
            {revising ? <Spinner /> : <IconRefresh data-icon="inline-start" />} Update roadmap
          </Button>
        </div>
      </form>
    </div>
  );
}
