"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { ChoiceChips, PACE_OPTIONS, STYLE_OPTIONS } from "@/components/choice-chips";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import type { Preferences } from "@/lib/api/types";
import { CURRENCIES, preferencesSchema, type PreferencesForm as Form } from "@/lib/schemas/trip";

export function toForm(p: Preferences = {}): Form {
  return {
    travel_style: p.travel_style ?? "balanced",
    pace: p.pace ?? "moderate",
    dietary: (p.dietary ?? []).join(", "),
    accessibility: p.accessibility ?? "",
    home_city: p.home_city ?? "",
    currency: (CURRENCIES as readonly string[]).includes(p.currency ?? "") ? (p.currency as Form["currency"]) : "USD",
  };
}

export function fromForm(f: Form): Preferences {
  return {
    ...f,
    dietary: (f.dietary ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    accessibility: f.accessibility || undefined,
    home_city: f.home_city || undefined,
  };
}

/** `essentials`: only the choices that shape itineraries (onboarding); the rest stays in Settings. */
export function PreferencesForm({
  initial, onSubmit, submitLabel, pending, essentials, onSkip,
}: {
  initial?: Preferences;
  onSubmit: (p: Preferences) => void;
  submitLabel: string;
  pending?: boolean;
  essentials?: boolean;
  onSkip?: () => void;
}) {
  const form = useForm<Form>({ resolver: zodResolver(preferencesSchema), defaultValues: toForm(initial) });
  const err = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit((f) => onSubmit(fromForm(f)))} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <FieldSet>
          <FieldLegend>Travel style</FieldLegend>
          <Controller control={form.control} name="travel_style" render={({ field }) => (
            <ChoiceChips label="Travel style" options={STYLE_OPTIONS} value={field.value} onChange={field.onChange} compact />
          )} />
        </FieldSet>
        <FieldSet>
          <FieldLegend>Pace</FieldLegend>
          <Controller control={form.control} name="pace" render={({ field }) => (
            <ChoiceChips label="Pace" options={PACE_OPTIONS} value={field.value} onChange={field.onChange} compact />
          )} />
        </FieldSet>
      </div>
      {!essentials && <FieldGroup className="grid gap-6 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="home_city">Home city</FieldLabel>
          <Input id="home_city" placeholder="e.g. Bengaluru" {...form.register("home_city")} />
          <FieldDescription>Used as the default departure city.</FieldDescription>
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
        <Field>
          <FieldLabel htmlFor="dietary">Dietary needs</FieldLabel>
          <Input id="dietary" placeholder="e.g. vegetarian, no shellfish" {...form.register("dietary")} />
          <FieldError errors={[err.dietary]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="accessibility">Accessibility</FieldLabel>
          <Input id="accessibility" placeholder="e.g. avoid long stair climbs" {...form.register("accessibility")} />
          <FieldError errors={[err.accessibility]} />
        </Field>
      </FieldGroup>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />} {submitLabel}
        </Button>
        {onSkip && (
          <Button type="button" size="lg" variant="ghost" onClick={onSkip} disabled={pending}>
            Skip for now
          </Button>
        )}
      </div>
    </form>
  );
}
