"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; hint?: string };
// Active chips: solid primary with white text, also on hover (the toggle's own hover would darken the text).
const activeCls =
  "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary data-[state=on]:hover:text-primary-foreground [&[data-state=on]_*]:text-primary-foreground";
const itemCls = cn(
  "h-auto min-h-9 flex-col items-start gap-0.5 rounded-xl border-transparent bg-muted px-5 py-3 text-left hover:bg-accent",
  activeCls,
);

/** Single-choice chips (radio semantics). Ignores deselection so a value is always set. */
export function ChoiceChips({
  options,
  value,
  onChange,
  label,
  compact,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label={label}
      className="flex-wrap justify-start"
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          title={compact ? o.hint : undefined}
          className={
            compact ? cn(itemCls, "min-h-0 rounded-full px-4 py-2") : itemCls
          }
        >
          <span className="font-medium">{o.label}</span>
          {o.hint && !compact && (
            <span className="text-xs font-normal text-muted-foreground">
              {o.hint}
            </span>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export const STYLE_OPTIONS: Option[] = [
  { value: "budget", label: "Budget", hint: "Hostels, street food" },
  { value: "balanced", label: "Balanced", hint: "Good value" },
  { value: "comfort", label: "Comfort", hint: "Nice hotels" },
  { value: "luxury", label: "Luxury", hint: "The best" },
];
export const PACE_OPTIONS: Option[] = [
  { value: "relaxed", label: "Relaxed", hint: "2–3 things a day" },
  { value: "moderate", label: "Moderate", hint: "A full day" },
  { value: "packed", label: "Packed", hint: "See it all" },
];
