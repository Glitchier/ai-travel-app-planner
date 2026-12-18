"use client";

import { useState } from "react";
import { toast } from "sonner";
import { initials } from "@/components/app-sidebar";
import { PageHeader } from "@/components/page-header";
import { ErrorState } from "@/components/states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useMe, useUpdateMe } from "@/hooks/use-me";
import type { Profile } from "@/lib/api/types";

export default function ProfilePage() {
  const me = useMe();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Settings" title="Profile" description="How you appear in Travelingo." />
      {me.isPending ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      ) : (
        <ProfileForm key={me.data.id} me={me.data} />
      )}
    </div>
  );
}

function ProfileForm({ me }: { me: Profile }) {
  const update = useUpdateMe();
  const [name, setName] = useState(me.display_name ?? "");
  return (
    <form
      className="space-y-6 rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate({ display_name: name.trim() || null }, { onSuccess: () => toast.success("Profile updated") });
      }}
    >
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {me.avatar_url && <AvatarImage src={me.avatar_url} alt="" />}
          <AvatarFallback className="text-lg">{initials(me.display_name ?? me.email ?? undefined)}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium">{me.display_name ?? "Traveller"}</p>
          <p className="text-sm text-muted-foreground">{me.email}</p>
        </div>
      </div>
      <Field>
        <FieldLabel htmlFor="display_name">Display name</FieldLabel>
        <Input id="display_name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <FieldDescription>Your avatar and email come from your Google or GitHub account.</FieldDescription>
      </Field>
      <Button type="submit" disabled={update.isPending}>{update.isPending && <Spinner />} Save</Button>
    </form>
  );
}
