import Link from "next/link";
import { IconBeach } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 rounded-full font-medium tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}>
      <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
        <IconBeach className="size-[1.1rem]" aria-hidden />
      </span>
      <span className="font-display text-2xl tracking-normal">Travelingo</span>
    </Link>
  );
}
