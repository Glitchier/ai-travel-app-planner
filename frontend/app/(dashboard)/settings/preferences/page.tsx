"use client";

import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { PreferencesForm } from "@/components/preferences-form";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe, useUpdateMe } from "@/hooks/use-me";

export default function PreferencesPage() {
  const me = useMe();
  const update = useUpdateMe();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Settings" title="Travel preferences" description="Defaults for every new trip you plan." />
      {me.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      ) : (
        <div className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-7">
          <PreferencesForm
            initial={me.data.preferences}
            submitLabel="Save preferences"
            pending={update.isPending}
            onSubmit={(preferences) => update.mutate({ preferences }, { onSuccess: () => toast.success("Preferences saved") })}
          />
        </div>
      )}
    </div>
  );
}
