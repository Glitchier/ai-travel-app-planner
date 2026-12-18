"use client";

import Link from "next/link";
import { IconHeart, IconHeartFilled } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useSavedDestinations, useToggleSaved } from "@/hooks/use-me";
import type { Destination } from "@/lib/api/types";

export function SaveDestinationButton({ d, signedIn, className }: { d: Destination; signedIn: boolean; className?: string }) {
  const saved = useSavedDestinations(signedIn);
  const toggle = useToggleSaved();

  if (!signedIn)
    return (
      <Button variant="outline" size="lg" className={className} asChild>
        <Link href={`/login?next=/explore/${d.slug}`}><IconHeart data-icon="inline-start" /> Save</Link>
      </Button>
    );

  const isSaved = saved.data?.some((s) => s.slug === d.slug) ?? false;
  return (
    <Button
      variant="outline"
      size="lg"
      className={className}
      aria-pressed={isSaved}
      disabled={saved.isPending}
      onClick={() => toggle.mutate({ dest: d, saved: isSaved })}
    >
      {isSaved ? <IconHeartFilled data-icon="inline-start" className="text-red-500" /> : <IconHeart data-icon="inline-start" />}
      {isSaved ? "Saved" : "Save"}
    </Button>
  );
}
