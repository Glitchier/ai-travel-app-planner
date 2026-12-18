import type { Metadata } from "next";
import { TripWorkspace } from "@/components/trips/trip-workspace";

export const metadata: Metadata = { title: "Trip" };

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TripWorkspace id={id} />;
}
