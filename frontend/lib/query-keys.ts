import type { TripFilters } from "@/lib/api/endpoints";

export const qk = {
  me: ["me"] as const,
  trips: (f: TripFilters = {}) => ["trips", f] as const,
  tripsAll: ["trips"] as const,
  trip: (id: string) => ["trip", id] as const,
  tripMessages: (id: string) => ["trip", id, "messages"] as const,
  tripWeather: (id: string) => ["trip", id, "weather"] as const,
  conversations: ["assistant", "conversations"] as const,
  conversation: (id?: string) => ["assistant", "conversation", id ?? "new"] as const,
  saved: ["saved-destinations"] as const,
};
