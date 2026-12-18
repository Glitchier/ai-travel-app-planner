"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { TripGrid } from "@/components/trips/trip-grid";
import { CtaLink } from "@/components/cta-link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TripFilters } from "@/lib/api/endpoints";

const TABS: Record<string, { filters: TripFilters; empty: { title: string; description: string } }> = {
  upcoming: { filters: { when: "upcoming", sort: "start_date" }, empty: { title: "No upcoming trips", description: "Plan your next adventure in a few minutes." } },
  past: { filters: { when: "past", sort: "-start_date" }, empty: { title: "No past trips yet", description: "Trips move here once their dates have passed." } },
  all: { filters: { sort: "-created_at" }, empty: { title: "No trips yet", description: "Create your first AI-planned itinerary." } },
};

export default function TripsPage() {
  const [tab, setTab] = useState("upcoming");
  return (
    <>
      <PageHeader
        eyebrow="Trips"
        title={<>My <span className="font-display tracking-normal">trips</span></>}
        description="Everything you've planned, in one place."
        action={<CtaLink href="/trips/new" size="default">New trip</CtaLink>}
      />
      <Tabs value={tab} onValueChange={setTab} className="mb-6">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      <TripGrid key={tab} {...TABS[tab]!} />
    </>
  );
}
