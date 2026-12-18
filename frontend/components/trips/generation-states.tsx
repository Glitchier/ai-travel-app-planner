"use client";

import { useEffect, useState } from "react";
import { IconAlertTriangle, IconSparkles } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

const STAGES = [
  "Reading your preferences…",
  "Choosing neighbourhoods and must-sees…",
  "Sequencing each day to cut travel time…",
  "Finding places to eat along the way…",
  "Estimating costs…",
  "Checking the plan for gaps…",
];

export function GeneratingState({ destination }: { destination: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, STAGES.length - 1)), 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <Empty className="rounded-2xl border-0 bg-muted py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Spinner /></EmptyMedia>
        <EmptyTitle>Planning your trip to {destination}</EmptyTitle>
        <EmptyDescription aria-live="polite">{STAGES[i]}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <p className="text-xs text-muted-foreground">This usually takes about a minute. You can leave this page; we&apos;ll keep working.</p>
      </EmptyContent>
    </Empty>
  );
}

const ERRORS: Record<string, string> = {
  ai_not_configured: "AI planning isn't configured on the server yet (missing API key).",
  ai_refused: "The AI couldn't plan this request. Try adjusting the special requirements.",
  ai_invalid_output: "The AI returned an incomplete plan. Trying again usually fixes it.",
  timeout: "Generation took too long and was stopped.",
};

export function DraftOrFailedState({
  failed, errorCode, onGenerate, pending,
}: { failed: boolean; errorCode: string | null; onGenerate: () => void; pending: boolean }) {
  return (
    <Empty className="rounded-2xl border-0 bg-muted py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">{failed ? <IconAlertTriangle /> : <IconSparkles />}</EmptyMedia>
        <EmptyTitle>{failed ? "We couldn't finish this itinerary" : "Ready to plan"}</EmptyTitle>
        <EmptyDescription>
          {failed
            ? ERRORS[errorCode ?? ""] ?? "Something went wrong while generating. Your trip details are saved."
            : "Your trip details are saved. Sketch a roadmap when you're ready, then plan the details."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onGenerate} disabled={pending}>
          {pending ? <Spinner /> : <IconSparkles data-icon="inline-start" />} {failed ? "Try again" : "Create roadmap"}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
