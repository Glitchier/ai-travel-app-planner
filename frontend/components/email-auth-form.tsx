"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconEye, IconEyeOff, IconMailCheck, IconPlayerPlay } from "@tabler/icons-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { env } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function EmailAuthForm({ mode, next }: { mode: "signin" | "signup"; next: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setPending(true);
    setError(null);
    const auth = getSupabaseBrowserClient().auth;
    const { data, error } =
      mode === "signin"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
          });
    if (error) {
      setError(error.message);
      setPending(false);
    } else if (data.session) {
      router.replace(next);
      router.refresh();
    } else {
      setSentTo(email); // sign-up with email confirmation on: no session until the link is clicked
      setPending(false);
    }
  }

  if (sentTo)
    return (
      <Alert>
        <IconMailCheck />
        <AlertTitle>Check your email</AlertTitle>
        <AlertDescription>We sent a confirmation link to {sentTo}. Open it to finish creating your account.</AlertDescription>
      </Alert>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={mode === "signup" ? 8 : undefined}
            placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
            required
            className="pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full text-muted-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            aria-controls="password"
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? <IconEyeOff /> : <IconEye />}
          </Button>
        </div>
      </Field>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Spinner />} {mode === "signin" ? "Sign in" : "Create account"}
      </Button>
    </form>
  );
}

/** One-click sign-in to the shared demo account (seeded by backend/scripts/seed_demo.py). */
export function DemoLogin({ next }: { next: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!env.demoEmail || !env.demoPassword) return null;

  async function signIn() {
    setPending(true);
    setError(null);
    const { error } = await getSupabaseBrowserClient().auth.signInWithPassword({
      email: env.demoEmail,
      password: env.demoPassword,
    });
    if (error) {
      setError("The demo account isn't available right now. Try again later.");
      setPending(false);
    } else {
      router.replace(next);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted p-4">
      <div className="text-sm">
        <p className="font-medium">Just looking around?</p>
        <p className="text-muted-foreground">Explore sample trips with the demo account. No sign-up needed.</p>
      </div>
      <Button variant="secondary" onClick={signIn} disabled={pending}>
        {pending ? <Spinner /> : <IconPlayerPlay data-icon="inline-start" />} Try the demo
      </Button>
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
    </div>
  );
}
