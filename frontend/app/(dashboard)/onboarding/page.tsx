"use client";

import { Eyebrow } from "@/components/page-header";
import { useRouter } from "next/navigation";
import { PreferencesForm } from "@/components/preferences-form";
import { useUpdateMe } from "@/hooks/use-me";

export default function OnboardingPage() {
  const router = useRouter();
  const update = useUpdateMe();
  const finish = (preferences?: Parameters<typeof update.mutate>[0]["preferences"]) =>
    update.mutate({ preferences, onboarded: true }, { onSuccess: () => router.replace("/dashboard") });

  return (
    <div className="mx-auto max-w-3xl">
      <Eyebrow>Welcome aboard</Eyebrow>
      <h1 className="mt-3 text-3xl leading-[1.05] sm:text-4xl font-normal tracking-[-0.04em]">How do you like to <span className="font-display tracking-normal">travel?</span></h1>
      <p className="mt-2 text-muted-foreground">
        Three quick picks to tailor your trips. Change them any time in Settings.
      </p>
      <div className="mt-6 rounded-3xl bg-card p-6 ring-1 ring-border sm:p-7">
        <PreferencesForm
          essentials
          submitLabel="Continue"
          pending={update.isPending}
          onSubmit={(p) => finish(p)}
          onSkip={() => finish()}
        />
      </div>
    </div>
  );
}
