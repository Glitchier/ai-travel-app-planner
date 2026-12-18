"use client";

import { startOfToday } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { useMediaQuery } from "@/hooks/use-mobile";

/** shadcn range Calendar with the trip defaults: no past dates, two months on wide screens. */
export function TripRangeCalendar({ value, onChange }: { value?: DateRange; onChange: (range: DateRange | undefined) => void }) {
  const wide = useMediaQuery("(min-width: 768px)", true);
  return (
    <Calendar
      mode="range"
      numberOfMonths={wide ? 2 : 1}
      selected={value}
      onSelect={onChange}
      defaultMonth={value?.from}
      disabled={{ before: startOfToday() }}
      autoFocus
    />
  );
}
