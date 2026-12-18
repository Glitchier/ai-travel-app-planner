import Link from "next/link";
import { redirect } from "next/navigation";
import { IconAlertTriangle } from "@tabler/icons-react";
import { DemoLogin, EmailAuthForm } from "@/components/email-auth-form";
import { OAuthButtons } from "@/components/oauth-buttons";
import { Eyebrow } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { FieldSeparator } from "@/components/ui/field";
import { isAuthConfigured } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { getSessionUser } from "@/lib/supabase/server";

const COPY = {
  signin: {
    eyebrow: "Sign in",
    title: "Welcome back to",
    lead: "Sign in to plan and save trips.",
    switchText: "New here?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    eyebrow: "Create account",
    title: "Start planning with",
    lead: "Create a free account to plan and save trips.",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
  },
};

export async function AuthPage({
  mode,
  searchParams,
}: {
  mode: "signin" | "signup";
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  if (await getSessionUser()) redirect(next);
  const c = COPY[mode];
  const keepNext = rawNext ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Eyebrow>{c.eyebrow}</Eyebrow>
        <h1 className="text-4xl leading-[1.05] font-normal tracking-[-0.04em]">
          {c.title} <span className="font-display tracking-normal">Travelingo</span>
        </h1>
        <p className="text-muted-foreground">{c.lead}</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <IconAlertTriangle />
          <AlertTitle>Couldn&apos;t sign you in</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isAuthConfigured ? (
        <div className="flex flex-col gap-6">
          <DemoLogin next={next} />
          <EmailAuthForm mode={mode} next={next} />
          <FieldSeparator className="my-0">or continue with</FieldSeparator>
          <OAuthButtons next={next} />
        </div>
      ) : (
        <Alert>
          <IconAlertTriangle />
          <AlertTitle>Sign-in isn&apos;t configured</AlertTitle>
          <AlertDescription>
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in{" "}
            <code>frontend/.env.local</code> (see README), then restart the dev server.
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2 text-sm">
        <p>
          {c.switchText}{" "}
          <Link href={`${c.switchHref}${keepNext}`} className="font-medium text-primary underline-offset-2 hover:underline">
            {c.switchLink}
          </Link>
        </p>
        <p className="text-xs text-muted-foreground">
          Itineraries are AI-generated estimates.{" "}
          <Link href="/" className="underline underline-offset-2">Back to home</Link>
        </p>
      </div>
    </div>
  );
}
