"use client";

import { useState } from "react";
import { IconBrandGithub, IconBrandGoogle } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Provider = "google" | "github";

export function OAuthButtons({ next }: { next: string }) {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(provider: Provider) {
    setPending(provider);
    setError(null);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await getSupabaseBrowserClient().auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) {
      setError(error.message);
      setPending(null);
    } // on success the browser navigates to the provider
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="w-full" disabled={!!pending} onClick={() => signIn("google")}>
          {pending === "google" ? <Spinner /> : <IconBrandGoogle data-icon="inline-start" />} Google
        </Button>
        <Button variant="outline" className="w-full" disabled={!!pending} onClick={() => signIn("github")}>
          {pending === "github" ? <Spinner /> : <IconBrandGithub data-icon="inline-start" />} GitHub
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
