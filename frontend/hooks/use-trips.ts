"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { tripsApi, type TripFilters } from "@/lib/api/endpoints";
import type { Day, ItemInput, Trip, TripCreate } from "@/lib/api/types";
import { qk } from "@/lib/query-keys";

export const useTrips = (filters: TripFilters = {}) =>
  useQuery({ queryKey: qk.trips(filters), queryFn: () => tripsApi.list(filters) });

export const useTrip = (id: string) =>
  useQuery({
    queryKey: qk.trip(id),
    queryFn: () => tripsApi.get(id),
    // Poll while the backend is generating the itinerary.
    refetchInterval: (q) => (q.state.data?.status === "generating" ? 2000 : false),
  });

export const useTripWeather = (id: string, enabled: boolean) =>
  useQuery({ queryKey: qk.tripWeather(id), queryFn: () => tripsApi.weather(id), enabled, staleTime: 60 * 60 * 1000 });

export function useCreateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: TripCreate) => {
      const trip = await tripsApi.create(body);
      // Sketch the roadmap straight away; a failure here leaves a draft the user can retry.
      try {
        return await tripsApi.roadmap(trip.id);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't create the roadmap");
        return trip;
      }
    },
    onSuccess: (trip) => {
      qc.setQueryData(qk.trip(trip.id), trip);
      qc.invalidateQueries({ queryKey: qk.tripsAll });
    },
  });
}

export function useUpdateTrip(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<TripCreate> & { title?: string }) => tripsApi.update(id, body),
    onSuccess: (trip) => {
      qc.setQueryData(qk.trip(id), trip);
      qc.invalidateQueries({ queryKey: qk.tripsAll });
    },
  });
}

export function useDeleteTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => tripsApi.remove(id),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: qk.trip(id) });
      qc.invalidateQueries({ queryKey: qk.tripsAll });
      toast.success("Trip deleted");
    },
    onError: (e) => toast.error(e.message),
  });
}

export function useGenerateTrip(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => tripsApi.generate(id),
    onSuccess: (trip) => qc.setQueryData(qk.trip(id), trip),
    onError: (e) => toast.error(e.message),
  });
}

export function useRoadmap(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (instructions?: string) => tripsApi.roadmap(id, instructions),
    onSuccess: (trip) => qc.setQueryData(qk.trip(id), trip),
    onError: (e) => toast.error(e.message),
  });
}

/** Ask the AI for a fresh packing list (categories, quantities, units); the itinerary is untouched. */
export function useRefreshPacking(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => tripsApi.refreshPacking(id),
    onSuccess: (trip) => qc.setQueryData(qk.trip(id), trip),
    onError: (e) => toast.error(e.message),
  });
}

/** Replace one day inside the cached trip. */
const putDay = (trip: Trip | undefined, day: Day): Trip | undefined =>
  trip && { ...trip, days: trip.days.map((d) => (d.day_number === day.day_number ? day : d)) };

export function useRegenerateDay(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ day, instructions }: { day: number; instructions?: string }) =>
      tripsApi.regenerateDay(id, day, instructions),
    onSuccess: (day) => {
      qc.setQueryData<Trip>(qk.trip(id), (t) => putDay(t, day));
      // Budget is recomputed server-side.
      qc.invalidateQueries({ queryKey: qk.trip(id) });
      toast.success(`Day ${day.day_number} regenerated`);
    },
    onError: (e) => toast.error(e.message),
  });
}

/**
 * Item edits: optimistic update on the cached trip, rollback on error,
 * then refetch so budget totals stay authoritative.
 */
function useItemMutation<V>(id: string, fn: (v: V) => Promise<unknown>, apply: (t: Trip, v: V) => Trip, done?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: qk.trip(id) });
      const prev = qc.getQueryData<Trip>(qk.trip(id));
      if (prev) qc.setQueryData(qk.trip(id), apply(prev, v));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.trip(id), ctx.prev);
      toast.error(e.message);
    },
    onSuccess: () => done && toast.success(done),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.trip(id) }),
  });
}

const mapItems = (t: Trip, day: number, f: (items: Day["items"]) => Day["items"]): Trip => ({
  ...t,
  days: t.days.map((d) => (d.day_number === day ? { ...d, items: f(d.items) } : d)),
});

export const useAddItem = (id: string) =>
  useItemMutation(
    id,
    ({ day, item }: { day: number; item: ItemInput }) => tripsApi.addItem(id, day, item),
    (t) => t, // server assigns id/position; refetch fills it in
    "Item added",
  );

export const useUpdateItem = (id: string) =>
  useItemMutation(
    id,
    ({ itemId, item }: { day: number; itemId: string; item: Partial<ItemInput> }) => tripsApi.updateItem(id, itemId, item),
    (t, { day, itemId, item }) => mapItems(t, day, (items) => items.map((i) => (i.id === itemId ? { ...i, ...item } : i))),
    "Item updated",
  );

export const useRemoveItem = (id: string) =>
  useItemMutation(
    id,
    ({ itemId }: { day: number; itemId: string }) => tripsApi.removeItem(id, itemId),
    (t, { day, itemId }) => mapItems(t, day, (items) => items.filter((i) => i.id !== itemId)),
    "Item removed",
  );

export const useReorderItems = (id: string) =>
  useItemMutation(
    id,
    ({ day, ids }: { day: number; ids: string[] }) => tripsApi.reorder(id, day, ids),
    (t, { day, ids }) =>
      mapItems(t, day, (items) => ids.map((iid, position) => ({ ...items.find((i) => i.id === iid)!, position }))),
  );

export function useShareTrip(id: string) {
  const qc = useQueryClient();
  const set = (share_token: string | null) =>
    qc.setQueryData<Trip>(qk.trip(id), (t) => t && { ...t, share_token });
  const share = useMutation({
    mutationFn: () => tripsApi.share(id),
    onSuccess: (r) => set(r.share_token),
    onError: (e) => toast.error(e.message),
  });
  const unshare = useMutation({
    mutationFn: () => tripsApi.unshare(id),
    onSuccess: () => {
      set(null);
      toast.success("Share link revoked");
    },
    onError: (e) => toast.error(e.message),
  });
  return { share, unshare };
}
