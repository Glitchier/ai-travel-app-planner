"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function useSignOut() {
  const router = useRouter();
  const qc = useQueryClient();
  return async () => {
    await getSupabaseBrowserClient().auth.signOut();
    qc.clear(); // drop every cached user resource
    router.replace("/login");
    router.refresh();
  };
}
