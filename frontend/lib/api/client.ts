import { env } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

type Options = Omit<RequestInit, "body"> & { body?: unknown; auth?: boolean; token?: string };

async function browserToken(): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;
  const { data } = await getSupabaseBrowserClient().auth.getSession();
  return data.session?.access_token;
}

async function send(path: string, opts: Options, token?: string) {
  const headers = new Headers(opts.headers);
  if (opts.body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${env.apiUrl}/api/v1${path}`, {
    ...opts,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

/**
 * Single entry point for backend calls. Attaches the Supabase access token,
 * retries once after a refresh on 401, and normalises errors to ApiError.
 */
export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const { auth = true } = opts;
  let res: Response;
  try {
    res = await send(path, opts, opts.token ?? (auth ? await browserToken() : undefined));
    if (res.status === 401 && auth && typeof window !== "undefined") {
      const { data } = await getSupabaseBrowserClient().auth.refreshSession();
      if (data.session) res = await send(path, opts, data.session.access_token);
    }
  } catch {
    throw new ApiError(0, "network_error", "Can't reach the server. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body?.error;
    throw new ApiError(res.status, err?.code ?? "http_error", err?.message ?? `Request failed (${res.status})`, err?.details);
  }
  return body as T;
}
