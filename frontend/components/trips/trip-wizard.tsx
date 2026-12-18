"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { format, isSameDay, parseISO } from "date-fns";
import { IconAdjustmentsHorizontal, IconCalendarEvent, IconChevronDown, IconMinus, IconPlus, IconRoute } from "@tabler/icons-react";
import { TripRangeCalendar } from "@/components/trip-range-calendar";
import { ChoiceChips, PACE_OPTIONS, STYLE_OPTIONS } from "@/components/choice-chips";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-me";
import { useCreateTrip } from "@/hooks/use-trips";
import { fmtDate, fmtRange, tripLength } from "@/lib/format";
import { cn } from "@/lib/utils";
import { orNull, CURRENCIES, MAX_TRIP_DAYS, tripSchema, type TripForm } from "@/lib/schemas/trip";

const STORAGE_KEY = "travelingo:new-trip";
const STAYS = ["Hotel", "Boutique hotel", "Hostel", "Apartment", "Resort", "Any"];
const TRANSPORT = ["Public transport", "Walking", "Rental car", "Taxis / ride-hailing", "Mixed"];

const blank: TripForm = {
  destination: "", origin: "", start_date: "", end_date: "", travelers: 2, budget_amount: undefined, currency: "USD",
  travel_style: "balanced", pace: "moderate", accommodation: "", transport: "", special_requirements: "",
  round_trip: false,
};

function loadDraft(): Partial<TripForm> | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function TripWizard({ initial }: { initial?: Partial<TripForm> }) {
  const me = useMe();
  if (me.isPending) return <Skeleton className="mx-auto h-[28rem] max-w-2xl rounded-3xl" />;
  const p = me.data?.preferences ?? {}; // if /me failed, fall back to blank defaults
  const defaults: TripForm = {
    ...blank,
    origin: p.home_city ?? "",
    currency: (CURRENCIES as readonly string[]).includes(p.currency ?? "") ? (p.currency as TripForm["currency"]) : "USD",
    travel_style: p.travel_style ?? "balanced",
    pace: p.pace ?? "moderate",
    ...loadDraft(),
    ...initial,
  };
  return <PlannerForm defaults={defaults} />;
}

function PlannerForm({ defaults }: { defaults: TripForm }) {
  const router = useRouter();
  const create = useCreateTrip();
  const [datesOpen, setDatesOpen] = useState(false);
  const [more, setMore] = useState(false);
  const form = useForm<TripForm>({ resolver: zodResolver(tripSchema), defaultValues: defaults, mode: "onTouched" });
  const values = useWatch({ control: form.control });
  const err = form.formState.errors;

  // Persist progress so a refresh or sign-in redirect doesn't lose it.
  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(values));
  }, [values]);

  const hasOrigin = !!values.origin?.trim();
  const submit = form.handleSubmit(
    (v) =>
      create.mutate(
        {
          ...v,
          origin: orNull(v.origin),
          round_trip: !!orNull(v.origin) && v.round_trip,
          accommodation: orNull(v.accommodation),
          transport: orNull(v.transport),
          special_requirements: orNull(v.special_requirements),
          budget_amount: v.budget_amount ?? null,
        },
        {
          onSuccess: (trip) => {
            sessionStorage.removeItem(STORAGE_KEY);
            router.push(`/trips/${trip.id}`);
          },
        },
      ),
    // Errors inside the collapsed section would be invisible: open it.
    (e) => (e.budget_amount || e.special_requirements) && setMore(true),
  );

  const days = values.start_date && values.end_date ? tripLength(values.start_date, values.end_date) : 0;
  const prefs = [
    values.travel_style,
    values.pace,
    values.budget_amount ? `${values.budget_amount} ${values.currency}` : "flexible budget",
  ].join(" · ");

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl" noValidate>
      <h1 className="mb-2 text-3xl font-normal tracking-[-0.03em] sm:text-4xl">
        Where to <span className="font-display tracking-normal text-primary">next?</span>
      </h1>
      <p className="mb-6 text-muted-foreground">
        We&apos;ll sketch a roadmap first. You approve it, then we plan every day in detail.
      </p>

      <div className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-7">
        <FieldGroup>
          <Field data-invalid={!!err.destination}>
            <FieldLabel htmlFor="destination">Destination</FieldLabel>
            <Input id="destination" autoFocus placeholder="City, region or country" aria-invalid={!!err.destination} {...form.register("destination")} />
            <FieldError errors={[err.destination]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="origin">Travelling from <span className="text-muted-foreground">(optional)</span></FieldLabel>
            <Input id="origin" placeholder="e.g. Delhi" {...form.register("origin")} />
          </Field>
          <Controller control={form.control} name="round_trip" render={({ field }) => (
            <Field orientation="horizontal" data-disabled={!hasOrigin} className="-mt-2">
              <Switch id="round_trip" checked={hasOrigin && field.value} onCheckedChange={field.onChange} disabled={!hasOrigin} />
              <FieldLabel htmlFor="round_trip" className="font-normal">
                Plan my journey back{!hasOrigin && <span className="text-muted-foreground"> (add where you&apos;re travelling from)</span>}
              </FieldLabel>
            </Field>
          )} />

          <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
            <Field data-invalid={!!(err.start_date || err.end_date)}>
              <FieldLabel htmlFor="trip_dates">Dates</FieldLabel>
              <Popover open={datesOpen} onOpenChange={setDatesOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="trip_dates"
                    type="button"
                    variant="secondary"
                    size="lg"
                    aria-invalid={!!(err.start_date || err.end_date)}
                    className={cn("w-full justify-start font-normal", !values.start_date && "text-muted-foreground")}
                  >
                    <IconCalendarEvent data-icon="inline-start" />
                    {values.start_date && values.end_date
                      ? `${fmtRange(values.start_date, values.end_date)} · ${days} ${days === 1 ? "day" : "days"}`
                      : values.start_date
                        ? `${fmtDate(values.start_date)} – pick an end date`
                        : "Pick your dates"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto p-2">
                  <TripRangeCalendar
                    value={values.start_date ? { from: parseISO(values.start_date), to: values.end_date ? parseISO(values.end_date) : undefined } : undefined}
                    onChange={(r) => {
                      const opts = { shouldDirty: true, shouldValidate: !!(r?.from && r.to) };
                      form.setValue("start_date", r?.from ? format(r.from, "yyyy-MM-dd") : "", opts);
                      form.setValue("end_date", r?.to ? format(r.to, "yyyy-MM-dd") : "", opts);
                      if (r?.from && r.to && !isSameDay(r.from, r.to)) setDatesOpen(false);
                    }}
                  />
                </PopoverContent>
              </Popover>
              <FieldError errors={[err.start_date, err.end_date]} />
              {!err.start_date && !err.end_date && <FieldDescription>Up to {MAX_TRIP_DAYS} days.</FieldDescription>}
            </Field>
            <Controller control={form.control} name="travelers" render={({ field }) => (
              <Field>
                <FieldLabel id="travelers-label">Travellers</FieldLabel>
                <div className="flex h-12 items-center gap-2" role="group" aria-labelledby="travelers-label">
                  <Button type="button" variant="secondary" size="icon" aria-label="Fewer travellers" disabled={field.value <= 1} onClick={() => field.onChange(field.value - 1)}>
                    <IconMinus />
                  </Button>
                  <span className="w-8 text-center text-lg font-medium tabular-nums" aria-live="polite">{field.value}</span>
                  <Button type="button" variant="secondary" size="icon" aria-label="More travellers" disabled={field.value >= 20} onClick={() => field.onChange(field.value + 1)}>
                    <IconPlus />
                  </Button>
                </div>
              </Field>
            )} />
          </div>
        </FieldGroup>

        <div className="mt-6 border-t pt-4">
          <button
            type="button"
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            aria-controls="more-options"
            className="flex w-full items-center gap-3 rounded-xl py-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <IconAdjustmentsHorizontal className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">More options</span>
              <span className="block truncate text-xs text-muted-foreground capitalize">{prefs}</span>
            </span>
            <IconChevronDown className={cn("size-4 shrink-0 transition-transform", more && "rotate-180")} aria-hidden />
          </button>

          {more && (
            <FieldGroup id="more-options" className="mt-6">
              <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                <Field data-invalid={!!err.budget_amount}>
                  <FieldLabel htmlFor="budget_amount">Total budget <span className="text-muted-foreground">(optional)</span></FieldLabel>
                  <Input
                    id="budget_amount" type="number" inputMode="numeric" min={0} placeholder="e.g. 3000"
                    {...form.register("budget_amount", { setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)) })}
                  />
                  <FieldError errors={[err.budget_amount]} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="currency">Currency</FieldLabel>
                  <Controller control={form.control} name="currency" render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="currency" className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  )} />
                </Field>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <FieldSet>
                  <FieldLegend variant="label">Travel style</FieldLegend>
                  <Controller control={form.control} name="travel_style" render={({ field }) => (
                    <ChoiceChips label="Travel style" options={STYLE_OPTIONS} value={field.value} onChange={field.onChange} compact />
                  )} />
                </FieldSet>
                <FieldSet>
                  <FieldLegend variant="label">Pace</FieldLegend>
                  <Controller control={form.control} name="pace" render={({ field }) => (
                    <ChoiceChips label="Pace" options={PACE_OPTIONS} value={field.value} onChange={field.onChange} compact />
                  )} />
                </FieldSet>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="accommodation">Where you like to stay</FieldLabel>
                  <Controller control={form.control} name="accommodation" render={({ field }) => (
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <SelectTrigger id="accommodation" className="w-full"><SelectValue placeholder="No preference" /></SelectTrigger>
                      <SelectContent>{STAYS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  )} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="transport">Getting around</FieldLabel>
                  <Controller control={form.control} name="transport" render={({ field }) => (
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <SelectTrigger id="transport" className="w-full"><SelectValue placeholder="No preference" /></SelectTrigger>
                      <SelectContent>{TRANSPORT.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  )} />
                </Field>
              </div>
              <Field data-invalid={!!err.special_requirements}>
                <FieldLabel htmlFor="special_requirements">Anything else? <span className="text-muted-foreground">(optional)</span></FieldLabel>
                <Textarea
                  id="special_requirements" rows={3} maxLength={1000}
                  placeholder="e.g. travelling with a toddler, vegetarian, want one beach day"
                  {...form.register("special_requirements")}
                />
                <FieldError errors={[err.special_requirements]} />
              </Field>
            </FieldGroup>
          )}
        </div>
      </div>

      {create.isError && <p role="alert" className="mt-4 text-sm text-destructive">{create.error.message}</p>}

      <div className="sticky bottom-0 -mx-4 mt-6 border-t bg-card/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={create.isPending}>
          {create.isPending ? <Spinner /> : <IconRoute data-icon="inline-start" />}
          {create.isPending ? "Sketching your roadmap…" : "Create roadmap"}
        </Button>
      </div>
    </form>
  );
}
