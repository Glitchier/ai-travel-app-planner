import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { TripView } from "@/components/trips/trip-view";
import { CtaLink } from "@/components/cta-link";
import { ApiError } from "@/lib/api/client";
import { tripsApi } from "@/lib/api/endpoints";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const robots = { index: false, follow: false };
  try {
    const trip = await tripsApi.shared((await params).token); // memoised: the page reuses this fetch
    return { title: trip.title, description: `A ${trip.destination} itinerary shared from Travelingo.`, robots };
  } catch {
    return { title: "Shared trip", robots };
  }
}

export default async function SharedTripPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let trip;
  try {
    trip = await tripsApi.shared(token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return (
    <>
      <header className="sticky top-3 z-40 px-3">
        <div className="glass mx-auto flex h-16 max-w-7xl items-center justify-between rounded-full py-2 pr-2 pl-3 ring-1 ring-foreground/5">
          <Logo />
          <CtaLink href="/trips/new" size="default">Plan your own trip</CtaLink>
        </div>
      </header>
      <main className="flex-1 p-3">
        <div className="mx-auto max-w-7xl rounded-4xl bg-card p-4 sm:p-6 lg:p-8">
          <TripView trip={trip} readOnly />
        </div>
      </main>
    </>
  );
}
