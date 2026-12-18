import Image from "next/image";
import Link from "next/link";
import { IconArrowUpRight } from "@tabler/icons-react";
import type { Destination } from "@/lib/api/types";
import { monthNames } from "@/lib/format";
import { cn } from "@/lib/utils";

export function DestinationCard({ d, className, priority }: { d: Destination; className?: string; priority?: boolean }) {
  return (
    <Link
      href={`/explore/${d.slug}`}
      className={cn(
        "group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <Image
        src={d.image}
        alt={d.image_credit.caption}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent" />
      <span className="glass absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-medium text-foreground">{d.region}</span>
      <span className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white text-black transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none" aria-hidden>
        <IconArrowUpRight className="size-4" />
      </span>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
        <div className="min-w-0">
          <h3 className="text-xl font-medium tracking-tight">{d.name}</h3>
          <p className="truncate text-sm text-white/80">{d.country}</p>
        </div>
        {d.best_months.length > 0 && (
          <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-black" title="Best months to visit">
            {monthNames(d.best_months.slice(0, 2))}
          </span>
        )}
      </div>
    </Link>
  );
}
