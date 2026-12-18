import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

// Session lives in cookies (not localStorage) so the server and proxy can read it.
let client: ReturnType<typeof createBrowserClient> | undefined;

export function getSupabaseBrowserClient() {
  client ??= createBrowserClient(env.supabaseUrl, env.supabaseKey);
  return client;
}
