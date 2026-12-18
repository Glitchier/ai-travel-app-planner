"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { ChoiceChips } from "@/components/choice-chips";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/hooks/use-me";
import { useSignOut } from "@/hooks/use-sign-out";
import { meApi } from "@/lib/api/endpoints";

export default function AccountPage() {
  const { theme, setTheme } = useTheme();
  const signOut = useSignOut();
  const me = useMe();
  const [confirm, setConfirm] = useState("");
  const del = useMutation({
    mutationFn: meApi.remove,
    onSuccess: async () => {
      toast.success("Your account and data were deleted");
      await signOut();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Settings" title="Account" />
      <section className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8">
        <h2 className="font-medium">Appearance</h2>
        <div className="mt-4">
          <ChoiceChips
            label="Theme"
            value={theme ?? "system"}
            onChange={setTheme}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]}
          />
        </div>
      </section>
      <section className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8">
        <h2 className="font-medium">Session</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sign out of Travelingo on this device.</p>
        <Button variant="outline" className="mt-4" onClick={signOut}>Sign out</Button>
      </section>
      {me.data?.is_demo ? (
        <section className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8">
          <h2 className="font-medium">Demo account</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This login is shared, so it can&apos;t be deleted. Create your own account to keep your trips private.
          </p>
        </section>
      ) : (
      <section className="rounded-3xl bg-card p-6 ring-1 ring-destructive/30 sm:p-8">
        <h2 className="font-medium text-destructive">Delete account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Permanently deletes your profile, trips, chats and saved places. This can&apos;t be undone.
        </p>
        <Dialog onOpenChange={() => setConfirm("")}>
          <DialogTrigger asChild>
            <Button variant="destructive" className="mt-4">Delete my account</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription>Type <strong>delete</strong> to confirm. All your data will be removed.</DialogDescription>
            </DialogHeader>
            <Input aria-label="Type delete to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
              <Button variant="destructive" disabled={confirm !== "delete" || del.isPending} onClick={() => del.mutate()}>
                {del.isPending && <Spinner />} Delete forever
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
      )}
    </div>
  );
}
