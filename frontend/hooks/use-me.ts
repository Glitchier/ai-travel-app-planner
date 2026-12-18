"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { destinationsApi, meApi } from "@/lib/api/endpoints";
import type { Destination } from "@/lib/api/types";
import { qk } from "@/lib/query-keys";

export const useMe = () => useQuery({ queryKey: qk.me, queryFn: meApi.get, staleTime: 5 * 60 * 1000 });

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: meApi.update,
    onSuccess: (me) => qc.setQueryData(qk.me, me),
    onError: (e) => toast.error(e.message),
  });
}

export const useSavedDestinations = (enabled = true) =>
  useQuery({ queryKey: qk.saved, queryFn: destinationsApi.saved, enabled });

export function useToggleSaved() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ dest, saved }: { dest: Destination; saved: boolean }) =>
      saved ? destinationsApi.unsave(dest.slug) : destinationsApi.save(dest.slug),
    onMutate: async ({ dest, saved }) => {
      await qc.cancelQueries({ queryKey: qk.saved });
      const prev = qc.getQueryData<Destination[]>(qk.saved);
      qc.setQueryData<Destination[]>(qk.saved, (list = []) =>
        saved ? list.filter((d) => d.slug !== dest.slug) : [...list, dest],
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(qk.saved, ctx?.prev);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.saved }),
  });
}
