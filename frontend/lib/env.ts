// Public (browser-safe) configuration. Server-only secrets never live here.
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  // Shared demo login, shown on the sign-in page on purpose. Leave unset to hide the "Try the demo" button.
  demoEmail: process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "",
  demoPassword: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "",
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, ""),
};

export const isAuthConfigured = Boolean(env.supabaseUrl && env.supabaseKey);
