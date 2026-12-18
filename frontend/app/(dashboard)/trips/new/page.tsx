import type { Metadata } from "next";
import { TripWizard } from "@/components/trips/trip-wizard";
import type { TripForm } from "@/lib/schemas/trip";

export const metadata: Metadata = { title: "Plan a new trip" };

type Params = { destination?: string; start?: string; end?: string; travelers?: string };
const isoDate = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

// Prefill from the landing-page search pill. The wizard's schema still validates everything.
export default async function NewTripPage({ searchParams }: { searchParams: Promise<Params> }) {
  const q = await searchParams;
  const travelers = Number(q.travelers);
  const initial: Partial<TripForm> = {
    ...(q.destination ? { destination: q.destination.slice(0, 120) } : {}),
    ...(isoDate(q.start) ? { start_date: q.start } : {}),
    ...(isoDate(q.end) ? { end_date: q.end } : {}),
    ...(Number.isInteger(travelers) && travelers >= 1 && travelers <= 20 ? { travelers } : {}),
  };
  return <TripWizard initial={initial} />;
}
