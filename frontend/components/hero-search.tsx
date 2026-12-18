"use client";

import { useState } from "react";
import { format, isSameDay } from "date-fns";
import type { DateRange } from "react-day-picker";
import { IconCalendarEvent, IconMapPin, IconMinus, IconPlus, IconSearch, IconUsers } from "@tabler/icons-react";
import { TripRangeCalendar } from "@/components/trip-range-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const iso = (d?: Date) => (d ? format(d, "yyyy-MM-dd") : "");
const segment =
  "flex min-w-0 flex-1 items-center gap-3 rounded-full px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted";

function Icon({ icon: I }: { icon: typeof IconMapPin }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden>
      <I className="size-[1.1rem]" />
    </span>
  );
}

function Text({ label, value, placeholder }: { label: string; value?: string; placeholder: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium">{label}</span>
      <span className={cn("block truncate text-sm", value ? "text-foreground" : "text-muted-foreground")}>{value || placeholder}</span>
    </span>
  );
}

const Divider = () => <span className="hidden h-8 w-px bg-border md:block" aria-hidden />;

/** Landing-page search pill. Submits a plain GET to /trips/new, which prefills the trip planner. */
export function HeroSearch() {
  const [range, setRange] = useState<DateRange>();
  const [datesOpen, setDatesOpen] = useState(false);
  const [travelers, setTravelers] = useState(2);

  function pick(r: DateRange | undefined) {
    setRange(r);
    if (r?.from && r.to && !isSameDay(r.from, r.to)) setDatesOpen(false);
  }

  return (
    <form
      action="/trips/new"
      method="get"
      role="search"
      aria-label="Start a trip"
      className="relative z-10 mx-auto mt-3 flex max-w-5xl flex-col gap-1 rounded-3xl bg-card p-2 shadow-[0_12px_40px_rgb(0_0_0/0.08)] ring-1 ring-foreground/5 md:-mt-14 md:flex-row md:items-center md:rounded-full"
    >
      <input type="hidden" name="start" value={iso(range?.from)} />
      <input type="hidden" name="end" value={iso(range?.to)} />
      <input type="hidden" name="travelers" value={travelers} />

      {/* Whole segment is the label, so clicking anywhere focuses the input. */}
      <label htmlFor="q-destination" className={cn(segment, "cursor-text focus-within:bg-muted")}>
        <Icon icon={IconMapPin} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Where to?</span>
          <Input
            id="q-destination"
            name="destination"
            required
            maxLength={120}
            placeholder="Kyoto, Lisbon…"
            // Sits inside the segment, which carries the field styling.
            className="h-auto rounded-none border-0 bg-transparent p-0 text-sm focus-visible:bg-transparent focus-visible:ring-0 md:text-sm"
          />
        </span>
      </label>
      <Divider />

      {/* One calendar for both date segments, anchored under them. */}
      <Popover open={datesOpen} onOpenChange={setDatesOpen}>
        <PopoverAnchor asChild>
          <div className="flex min-w-0 flex-[2] flex-col gap-1 md:flex-row md:items-center">
            <button type="button" className={segment} aria-expanded={datesOpen} aria-haspopup="dialog" onClick={() => setDatesOpen(true)}>
              <Icon icon={IconCalendarEvent} />
              <Text label="Start" value={range?.from && format(range.from, "d MMM yyyy")} placeholder="Add date" />
            </button>
            <Divider />
            <button type="button" className={segment} aria-expanded={datesOpen} aria-haspopup="dialog" onClick={() => setDatesOpen(true)}>
              <Icon icon={IconCalendarEvent} />
              <Text label="End" value={range?.to && format(range.to, "d MMM yyyy")} placeholder="Add date" />
            </button>
          </div>
        </PopoverAnchor>
        <PopoverContent align="center" className="w-auto p-2">
          <TripRangeCalendar value={range} onChange={pick} />
        </PopoverContent>
      </Popover>
      <Divider />

      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={segment}>
            <Icon icon={IconUsers} />
            <Text label="Travellers" value={`${travelers} ${travelers === 1 ? "traveller" : "travellers"}`} placeholder="" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64">
          <div className="flex items-center justify-between gap-3" role="group" aria-label="Travellers">
            <span className="text-sm font-medium">Travellers</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon-sm" aria-label="Fewer travellers" disabled={travelers <= 1} onClick={() => setTravelers((n) => n - 1)}>
                <IconMinus />
              </Button>
              <span className="w-6 text-center font-medium tabular-nums" aria-live="polite">{travelers}</span>
              <Button type="button" variant="outline" size="icon-sm" aria-label="More travellers" disabled={travelers >= 20} onClick={() => setTravelers((n) => n + 1)}>
                <IconPlus />
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <Button type="submit" size="icon-lg" className="hidden size-14 md:inline-flex" aria-label="Plan my trip">
        <IconSearch className="size-5" />
      </Button>
      <Button type="submit" size="lg" className="md:hidden">
        <IconSearch data-icon="inline-start" /> Plan my trip
      </Button>
    </form>
  );
}
