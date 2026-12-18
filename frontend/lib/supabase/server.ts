import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env, isAuthConfigured } from "@/lib/env";

export async function getSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        // Server Components cannot set cookies; proxy.ts refreshes them instead.
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {}
      },
    },
  });
}

export type SessionUser = { id: string; email?: string; name?: string; avatarUrl?: string };

/** Verified user from the session cookie, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isAuthConfigured) return null;
  const supabase = await getSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: claims.sub,
    email: claims.email as string | undefined,
    name: (meta.full_name ?? meta.name ?? meta.user_name) as string | undefined,
    avatarUrl: meta.avatar_url as string | undefined,
  };
}
