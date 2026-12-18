"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { IconCalendar, IconMapPin, IconUsers } from "@tabler/icons-react";
import { ChatThread } from "@/components/chat-thread";
import { BudgetPanel } from "@/components/trips/budget-panel";
import { DayTimeline } from "@/components/trips/day-timeline";
import { RouteDiagram } from "@/components/trips/route-diagram";
import {
  TripOverview,
  TripPacking,
  TripTips,
} from "@/components/trips/trip-overview";
import { TripStatusBadge } from "@/components/trips/trip-status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMediaQuery } from "@/hooks/use-mobile";
import type { Trip } from "@/lib/api/types";
import { fmtRange, tripLength } from "@/lib/format";
import { packingGroups } from "@/lib/packing";
import { cn } from "@/lib/utils";

// Plan tabs: day numbers are 1..n; the rest use these sentinels.
const OVERVIEW = 0;
const TIPS = -1;
const PACKING = -2;

const CHAT_SUGGESTIONS = [
  "What should I pack?",
  "Suggest a rainy-day alternative for day 2",
  "Where should we stay?",
  "Any local etiquette to know?",
];

export function TripView({
  trip,
  readOnly,
  actions,
}: {
  trip: Trip;
  readOnly?: boolean;
  actions?: React.ReactNode;
}) {
  const [day, setDay] = useState(OVERVIEW);
  const [tab, setTab] = useState("plan"); // mobile tabs
  const tabsRef = useRef<HTMLDivElement>(null);
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);
  const current = trip.days.find((d) => d.day_number === day);
  const length = tripLength(trip.start_date, trip.end_date);
  const packCount = packingGroups(trip.packing_list).reduce(
    (n, g) => n + g.items.length,
    0,
  );

  const plan = (
    <div className="min-w-0">
      {day === TIPS ? (
        <TripTips tips={trip.tips ?? []} />
      ) : day === PACKING ? (
        <TripPacking trip={trip} readOnly={readOnly} />
      ) : !current ? (
        <TripOverview
          trip={trip}
          readOnly={readOnly}
          onOpen={(t) => setDay(t === "tips" ? TIPS : PACKING)}
        />
      ) : (
        <DayTimeline
          key={current.id}
          tripId={trip.id}
          day={current}
          currency={trip.currency}
          readOnly={readOnly}
        />
      )}
    </div>
  );

  const openDay = (n: number) => {
    setDay(n);
    setTab("plan");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const route = (
    <RouteDiagram trip={trip} activeDay={day} onOpenDay={openDay} />
  );
  const budget = (
    <BudgetPanel
      budget={trip.budget_breakdown}
      target={trip.budget_amount ?? null}
      travelers={trip.travelers}
    />
  );
  const chat = (
    <ChatThread
      tripId={trip.id}
      suggestions={CHAT_SUGGESTIONS}
      className="h-full"
    />
  );

  return (
    <div className="mx-auto max-w-7xl">
      <header
        className={cn(
          "relative isolate mb-6 flex min-h-56 flex-col justify-end overflow-hidden rounded-3xl bg-muted p-5 sm:min-h-72 sm:p-8",
          trip.cover_image && "text-white",
        )}
      >
        {trip.cover_image && (
          <>
            <Image
              src={trip.cover_image}
              alt=""
              fill
              priority
              sizes="(min-width:1280px) 1200px, 100vw"
              className="-z-10 object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          </>
        )}
        <div className="absolute top-4 left-4">
          <TripStatusBadge status={trip.status} />
        </div>
        {actions && (
          <div className="absolute top-4 right-4 text-foreground">
            {actions}
          </div>
        )}
        <h1 className="max-w-3xl text-4xl leading-[1] font-normal tracking-[-0.04em] sm:text-6xl">
          {trip.title}
        </h1>
        <ul className="mt-5 flex flex-wrap gap-2 text-sm text-foreground">
          <li className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5">
            <IconMapPin className="size-4" aria-hidden />
            {trip.destination}
          </li>
          <li className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5">
            <IconCalendar className="size-4" aria-hidden />
            {fmtRange(trip.start_date, trip.end_date)} · {length} days
          </li>
          <li className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5">
            <IconUsers className="size-4" aria-hidden />
            {trip.travelers} {trip.travelers === 1 ? "traveller" : "travellers"}
          </li>
        </ul>
      </header>

      {isDesktop ? (
        <>
          <div
            ref={tabsRef}
            role="tablist"
            aria-label="Itinerary days"
            className="-mx-1 mb-6 scroll-mt-24 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {[
              { n: OVERVIEW, label: "Overview" },
              ...trip.days.map((d) => ({
                n: d.day_number,
                label: `Day ${d.day_number}`,
              })),
              ...(trip.tips?.length
                ? [{ n: TIPS, label: `Tips · ${trip.tips.length}` }]
                : []),
              ...(packCount || (!readOnly && trip.days.length)
                ? [
                    {
                      n: PACKING,
                      label: packCount
                        ? `Packing list · ${packCount}`
                        : "Packing list",
                    },
                  ]
                : []),
            ].map((t) => (
              <button
                key={t.n}
                role="tab"
                aria-selected={day === t.n}
                onClick={() => setDay(t.n)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  day === t.n
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-accent",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_420px] gap-6">
            {plan}
            {/* contain:size keeps the panel's content from sizing the row, so the row (and this column) takes the
              left column's height; the panel then fills it, capped at the viewport and sticky while scrolling. */}
            <div className="min-h-[34rem] [contain:size]">
              <aside className="sticky top-20 flex h-full max-h-[calc(100svh-7rem)] flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border">
                <Tabs
                  defaultValue="route"
                  className="flex min-h-0 flex-1 flex-col gap-0"
                >
                  <TabsList className="m-3 w-[calc(100%-1.5rem)]">
                    <TabsTrigger value="route">Route</TabsTrigger>
                    <TabsTrigger value="budget">Budget</TabsTrigger>
                    {!readOnly && (
                      <TabsTrigger value="chat">Assistant</TabsTrigger>
                    )}
                  </TabsList>
                  <TabsContent
                    value="route"
                    className="min-h-0 flex-1 overflow-y-auto"
                  >
                    {route}
                  </TabsContent>
                  <TabsContent
                    value="budget"
                    className="min-h-0 flex-1 overflow-y-auto"
                  >
                    {budget}
                  </TabsContent>
                  {!readOnly && (
                    <TabsContent value="chat" className="min-h-0 flex-1">
                      {chat}
                    </TabsContent>
                  )}
                </Tabs>
              </aside>
            </div>
          </div>
        </>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="sticky top-16 z-20 mb-4 w-full">
            <TabsTrigger value="plan">Plan</TabsTrigger>
            <TabsTrigger value="route">Route</TabsTrigger>
            <TabsTrigger value="budget">Budget</TabsTrigger>
            {!readOnly && <TabsTrigger value="chat">Chat</TabsTrigger>}
          </TabsList>
          <TabsContent value="plan">{plan}</TabsContent>
          <TabsContent
            value="route"
            className="rounded-3xl bg-card ring-1 ring-border"
          >
            {route}
          </TabsContent>
          <TabsContent
            value="budget"
            className="rounded-3xl bg-card ring-1 ring-border"
          >
            {budget}
          </TabsContent>
          {!readOnly && (
            <TabsContent
              value="chat"
              className="h-[70dvh] rounded-3xl bg-muted"
            >
              {chat}
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
}
