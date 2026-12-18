"use client";

import { useState } from "react";
import { IconClock } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1); // 1..12
const pad = (n: number) => String(n).padStart(2, "0");

/** "14:05" -> { h: 2, m: 5, pm: true } */
const parse = (v: string) => {
  const [H, M] = v.split(":").map(Number);
  return { h: H % 12 || 12, m: M, pm: H >= 12 };
};
const to24 = (h: number, m: number, pm: boolean) => `${pad((h % 12) + (pm ? 12 : 0))}:${pad(m)}`;
export const fmtTime12 = (v: string) => {
  const { h, m, pm } = parse(v);
  return `${h}:${pad(m)} ${pm ? "PM" : "AM"}`;
};

/** Time picker (popover with hour / minute / AM-PM columns). Value is "HH:MM" (24h) or "" for none. */
export function TimePicker({
  id, value, onChange, placeholder = "Pick a time", invalid,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cur = value ? parse(value) : null;
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
  if (cur && !minutes.includes(cur.m)) {
    minutes.push(cur.m); // keep an off-grid value (e.g. 10:07) selectable
    minutes.sort((a, b) => a - b);
  }

  const set = (p: Partial<{ h: number; m: number; pm: boolean }>) => {
    const next = { h: cur?.h ?? 9, m: cur?.m ?? 0, pm: cur?.pm ?? false, ...p };
    onChange(to24(next.h, next.m, next.pm));
  };
  // Centre the selected option when a column mounts (popover opens). Scrolls only the column, not the page.
  const centre = (el: HTMLButtonElement | null) => {
    const vp = el?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (el && vp) vp.scrollTop = el.offsetTop - vp.clientHeight / 2 + el.clientHeight / 2;
  };

  const option = (selected: boolean, label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      ref={selected ? centre : undefined}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "w-full rounded-lg px-3 py-1.5 text-sm tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected ? "bg-primary text-primary-foreground" : "hover:bg-accent",
      )}
    >
      {label}
    </button>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="secondary"
          aria-invalid={invalid}
          className={cn("w-full justify-start font-normal tabular-nums", !value && "text-muted-foreground")}
        >
          <IconClock data-icon="inline-start" />
          {value ? fmtTime12(value) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <div className="flex gap-1">
          {[
            { label: "Hour", items: HOURS.map((h) => option(cur?.h === h, String(h), () => set({ h }))) },
            { label: "Minute", items: minutes.map((m) => option(cur?.m === m, pad(m), () => set({ m }))) },
          ].map((col) => (
            <ScrollArea key={col.label} className="h-56 w-16">
              <div role="group" aria-label={col.label} className="space-y-0.5 p-0.5">{col.items}</div>
            </ScrollArea>
          ))}
          <div role="group" aria-label="AM or PM" className="w-16 space-y-0.5 p-0.5">
            {option(cur?.pm === false, "AM", () => set({ pm: false }))}
            {option(cur?.pm === true, "PM", () => set({ pm: true }))}
          </div>
        </div>
        <div className="mt-2 flex justify-between gap-2 border-t border-border pt-2">
          <Button type="button" variant="ghost" size="sm" disabled={!value} onClick={() => onChange("")}>Clear</Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>Done</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
