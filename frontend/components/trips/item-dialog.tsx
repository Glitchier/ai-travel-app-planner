"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { KIND } from "@/components/trips/item-kind";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/time-picker";
import type { Item, ItemInput } from "@/lib/api/types";
import { fmtTime } from "@/lib/format";
import { ITEM_KINDS, itemSchema, orNull, type ItemForm } from "@/lib/schemas/trip";

const toForm = (i?: Item): ItemForm => ({
  kind: i?.kind ?? "attraction",
  title: i?.title ?? "",
  description: i?.description ?? "",
  start_time: fmtTime(i?.start_time ?? null),
  end_time: fmtTime(i?.end_time ?? null),
  location_name: i?.location_name ?? "",
  est_cost: i?.est_cost ?? undefined,
  notes: i?.notes ?? "",
});

export function ItemDialog({
  open, onOpenChange, item, currency, onSave, pending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  item?: Item;
  currency: string;
  onSave: (v: ItemInput) => void;
  pending?: boolean;
}) {
  const form = useForm<ItemForm>({ resolver: zodResolver(itemSchema), defaultValues: toForm(item) });
  const err = form.formState.errors;
  useEffect(() => {
    if (open) form.reset(toForm(item));
  }, [open, item, form]);

  const save = form.handleSubmit((v) =>
    onSave({
      kind: v.kind,
      title: v.title,
      description: orNull(v.description),
      start_time: orNull(v.start_time),
      end_time: orNull(v.end_time),
      location_name: orNull(v.location_name),
      est_cost: v.est_cost ?? null,
      notes: orNull(v.notes),
    }),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? "Edit stop" : "Add a stop"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} id="item-form" noValidate>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
              <Field>
                <FieldLabel htmlFor="kind">Type</FieldLabel>
                <Controller control={form.control} name="kind" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="kind" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{ITEM_KINDS.map((k) => <SelectItem key={k} value={k}>{KIND[k].label}</SelectItem>)}</SelectContent>
                  </Select>
                )} />
              </Field>
              <Field data-invalid={!!err.title}>
                <FieldLabel htmlFor="title">Title</FieldLabel>
                <Input id="title" aria-invalid={!!err.title} {...form.register("title")} />
                <FieldError errors={[err.title]} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field data-invalid={!!err.start_time}>
                <FieldLabel htmlFor="start_time">Start</FieldLabel>
                <Controller control={form.control} name="start_time" render={({ field }) => (
                  <TimePicker id="start_time" value={field.value ?? ""} onChange={field.onChange} placeholder="Any time" invalid={!!err.start_time} />
                )} />
              </Field>
              <Field data-invalid={!!err.end_time}>
                <FieldLabel htmlFor="end_time">End</FieldLabel>
                <Controller control={form.control} name="end_time" render={({ field }) => (
                  <TimePicker id="end_time" value={field.value ?? ""} onChange={field.onChange} placeholder="Any time" invalid={!!err.end_time} />
                )} />
              </Field>
              <Field data-invalid={!!err.est_cost}>
                <FieldLabel htmlFor="est_cost">Cost ({currency})</FieldLabel>
                <Input
                  id="est_cost" type="number" min={0} inputMode="decimal"
                  {...form.register("est_cost", { setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)) })}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="location_name">Location</FieldLabel>
              <Input id="location_name" {...form.register("location_name")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea id="description" rows={2} {...form.register("description")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="notes">Your notes</FieldLabel>
              <Textarea id="notes" rows={2} placeholder="Booking refs, reminders…" {...form.register("notes")} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="item-form" disabled={pending}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
