import { z } from "zod";
import { differenceInCalendarDays, parseISO } from "date-fns";

// Mirrors backend TripCreate / ItemInput / Preferences validation.
export const MAX_TRIP_DAYS = 21;
export const STYLES = ["budget", "balanced", "comfort", "luxury"] as const;
export const PACES = ["relaxed", "moderate", "packed"] as const;
export const ITEM_KINDS = ["attraction", "restaurant", "activity", "transport", "lodging", "note"] as const;
export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD"] as const;

const optText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const time = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM").optional().or(z.literal(""));

export const tripSchema = z
  .object({
    destination: z.string().trim().min(2, "Where are you going?").max(120),
    origin: optText(120),
    start_date: z.string().min(1, "Pick a start date"),
    end_date: z.string().min(1, "Pick an end date"),
    travelers: z.number().int().min(1).max(20),
    budget_amount: z.number().min(0).max(10_000_000).optional(),
    currency: z.enum(CURRENCIES),
    travel_style: z.enum(STYLES),
    pace: z.enum(PACES),
    accommodation: optText(120),
    transport: optText(120),
    special_requirements: optText(1000),
    round_trip: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.start_date || !v.end_date) return;
    const days = differenceInCalendarDays(parseISO(v.end_date), parseISO(v.start_date)) + 1;
    if (days < 1) ctx.addIssue({ code: "custom", path: ["end_date"], message: "End date must be after the start date" });
    else if (days > MAX_TRIP_DAYS)
      ctx.addIssue({ code: "custom", path: ["end_date"], message: `Trips can be up to ${MAX_TRIP_DAYS} days` });
  });
export type TripForm = z.infer<typeof tripSchema>;

export const itemSchema = z.object({
  kind: z.enum(ITEM_KINDS),
  title: z.string().trim().min(1, "Give it a title").max(200),
  description: optText(2000),
  start_time: time,
  end_time: time,
  location_name: optText(200),
  est_cost: z.number().min(0).optional(),
  notes: optText(2000),
});
export type ItemForm = z.infer<typeof itemSchema>;

export const preferencesSchema = z.object({
  travel_style: z.enum(STYLES),
  pace: z.enum(PACES),
  dietary: optText(200),
  accessibility: optText(500),
  home_city: optText(120),
  currency: z.enum(CURRENCIES),
});
export type PreferencesForm = z.infer<typeof preferencesSchema>;

/** Empty optional text inputs are sent as null. */
export const orNull = (s?: string) => (s ? s : null);
