"use client";

import { IconArrowDown, IconArrowUp, IconDots, IconMapPin, IconPencil, IconTrash } from "@tabler/icons-react";
import { KIND } from "@/components/trips/item-kind";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Item } from "@/lib/api/types";
import { fmtMoney, fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Actions = { onEdit: () => void; onDelete: () => void; onMove: (dir: -1 | 1) => void; isFirst: boolean; isLast: boolean };

export function ItemCard({
  item, index, currency, actions, active, onFocus,
}: { item: Item; index: number; currency: string; actions?: Actions; active?: boolean; onFocus?: () => void }) {
  const kind = KIND[item.kind];
  const time = [fmtTime(item.start_time), fmtTime(item.end_time)].filter(Boolean).join("–");

  return (
    <li className="relative flex gap-3" onMouseEnter={onFocus}>
      <div className="flex w-14 shrink-0 flex-col items-end pt-3 text-xs tabular-nums text-muted-foreground">{time || "—"}</div>
      <div className="relative z-10 mt-2 grid size-8 shrink-0 place-items-center rounded-full bg-card text-foreground ring-1 ring-border">
        <kind.icon className="size-4" aria-hidden />
        {item.lat != null && (
          <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
            {index + 1}
          </span>
        )}
      </div>
      <article className={cn("min-w-0 flex-1 rounded-2xl bg-muted p-4 transition-shadow", active && "ring-2 ring-primary/50")}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{kind.label}</p>
            <h4 className="font-medium leading-snug">{item.title}</h4>
          </div>
          {item.est_cost != null && (
            <span className="shrink-0 rounded-full bg-card px-2.5 py-1 text-xs tabular-nums">
              {item.est_cost === 0 ? "Free" : fmtMoney(item.est_cost, currency)}
            </span>
          )}
          {actions && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${item.title}`}><IconDots /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuItem onSelect={actions.onEdit}><IconPencil /> Edit</DropdownMenuItem>
                <DropdownMenuItem disabled={actions.isFirst} onSelect={() => actions.onMove(-1)}><IconArrowUp /> Move up</DropdownMenuItem>
                <DropdownMenuItem disabled={actions.isLast} onSelect={() => actions.onMove(1)}><IconArrowDown /> Move down</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={actions.onDelete}><IconTrash /> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
        {item.location_name && (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <IconMapPin className="size-3.5" aria-hidden /> {item.location_name}
          </p>
        )}
        {item.notes && <p className="mt-3 rounded-xl bg-card px-3 py-2 text-xs">{item.notes}</p>}
      </article>
    </li>
  );
}
