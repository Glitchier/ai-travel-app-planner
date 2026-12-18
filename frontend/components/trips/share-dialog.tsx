"use client";

import { useState } from "react";
import { IconCheck, IconCopy, IconShare } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useShareTrip } from "@/hooks/use-trips";
import type { Trip } from "@/lib/api/types";

export function ShareDialog({ trip }: { trip: Trip }) {
  const { share, unshare } = useShareTrip(trip.id);
  const [copied, setCopied] = useState(false);
  const url = trip.share_token && typeof window !== "undefined" ? `${window.location.origin}/share/${trip.share_token}` : "";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline"><IconShare data-icon="inline-start" /> Share</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share this trip</DialogTitle>
          <DialogDescription>Anyone with the link can view the itinerary. They can&apos;t edit it or see your account.</DialogDescription>
        </DialogHeader>
        {trip.share_token ? (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input readOnly value={url} aria-label="Share link" onFocus={(e) => e.target.select()} />
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy link"
                onClick={async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <IconCheck /> : <IconCopy />}
              </Button>
            </div>
            <Button variant="destructive" size="sm" disabled={unshare.isPending} onClick={() => unshare.mutate()}>
              {unshare.isPending && <Spinner />} Revoke link
            </Button>
          </div>
        ) : (
          <Button disabled={share.isPending} onClick={() => share.mutate()}>
            {share.isPending && <Spinner />} Create share link
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
