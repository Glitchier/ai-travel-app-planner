"use client";

import { useState } from "react";
import { IconPlus, IconRefresh } from "@tabler/icons-react";
import { ItemCard } from "@/components/trips/item-card";
import { ItemDialog } from "@/components/trips/item-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAddItem, useRegenerateDay, useRemoveItem, useReorderItems, useUpdateItem } from "@/hooks/use-trips";
import type { Day, Item } from "@/lib/api/types";
import { fmtDate } from "@/lib/format";

export function DayTimeline({
  tripId, day, currency, readOnly, activeItem, onFocusItem,
}: {
  tripId: string;
  day: Day;
  currency: string;
  readOnly?: boolean;
  activeItem?: string;
  onFocusItem?: (id: string) => void;
}) {
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [instructions, setInstructions] = useState("");
  const add = useAddItem(tripId);
  const update = useUpdateItem(tripId);
  const remove = useRemoveItem(tripId);
  const reorder = useReorderItems(tripId);
  const regen = useRegenerateDay(tripId);
  const items = [...day.items].sort((a, b) => a.position - b.position);
  const n = day.day_number;
  let pin = 0;

  const move = (idx: number, dir: -1 | 1) => {
    const ids = items.map((i) => i.id);
    [ids[idx], ids[idx + dir]] = [ids[idx + dir]!, ids[idx]!];
    reorder.mutate({ day: n, ids });
  };

  return (
    <section aria-labelledby={`day-${n}-title`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Day {n} · {fmtDate(day.date, "EEEE d MMM")}</p>
          <h3 id={`day-${n}-title`} className="text-2xl font-normal tracking-[-0.03em]">{day.title}</h3>
          {day.summary && <p className="mt-1 max-w-prose text-sm text-muted-foreground">{day.summary}</p>}
        </div>
        {!readOnly && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" disabled={regen.isPending}>
                {regen.isPending ? <Spinner /> : <IconRefresh data-icon="inline-start" />} Regenerate day
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  regen.mutate({ day: n, instructions: instructions.trim() || undefined }, { onSuccess: () => setInstructions("") });
                }}
              >
                <label htmlFor={`regen-${n}`} className="text-sm font-medium">What should change?</label>
                <Textarea
                  id={`regen-${n}`} rows={3} maxLength={500} value={instructions}
                  placeholder="Optional, e.g. more food stops, less walking, indoor options for rain"
                  onChange={(e) => setInstructions(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">This replaces every stop on day {n}.</p>
                <Button type="submit" size="sm" className="w-full" disabled={regen.isPending}>Regenerate</Button>
              </form>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-muted p-8 text-center text-sm text-muted-foreground">No stops planned for this day.</p>
      ) : (
        <ol className="relative space-y-3 before:absolute before:inset-y-4 before:left-[5.25rem] before:w-px before:bg-border">
          {items.map((item, idx) => (
            <ItemCard
              key={item.id}
              item={item}
              index={item.lat != null ? pin++ : -1}
              currency={currency}
              active={activeItem === item.id}
              onFocus={() => onFocusItem?.(item.id)}
              actions={
                readOnly
                  ? undefined
                  : {
                      onEdit: () => setEditing(item),
                      onDelete: () => remove.mutate({ day: n, itemId: item.id }),
                      onMove: (dir) => move(idx, dir),
                      isFirst: idx === 0,
                      isLast: idx === items.length - 1,
                    }
              }
            />
          ))}
        </ol>
      )}

      {!readOnly && (
        <>
          <Button variant="ghost" className="mt-3 ml-[4.25rem]" onClick={() => setEditing("new")}>
            <IconPlus data-icon="inline-start" /> Add a stop
          </Button>
          <ItemDialog
            open={editing !== null}
            onOpenChange={(o) => !o && setEditing(null)}
            item={editing === "new" ? undefined : editing ?? undefined}
            currency={currency}
            pending={add.isPending || update.isPending}
            onSave={(v) => {
              const done = { onSuccess: () => setEditing(null) };
              if (editing === "new") add.mutate({ day: n, item: v }, done);
              else if (editing) update.mutate({ day: n, itemId: editing.id, item: v }, done);
            }}
          />
        </>
      )}
    </section>
  );
}
