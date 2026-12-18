import { Badge } from "@/components/ui/badge";
import type { TripStatus } from "@/lib/api/types";

const LABEL: Record<TripStatus, [string, "default" | "secondary" | "destructive" | "outline"]> = {
  draft: ["Draft", "outline"],
  generating: ["Generating…", "secondary"],
  ready: ["Ready", "default"],
  failed: ["Needs attention", "destructive"],
};

export function TripStatusBadge({ status }: { status: TripStatus }) {
  const [label, variant] = LABEL[status];
  return <Badge variant={variant}>{label}</Badge>;
}
