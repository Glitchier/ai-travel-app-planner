"use client";

import { useEffect, useState } from "react";
import {
  IconArrowRight,
  IconBackpack,
  IconBed,
  IconBriefcase,
  IconBulb,
  IconCalendar,
  IconCloud,
  IconCloudFog,
  IconCloudRain,
  IconCloudStorm,
  IconDeviceMobile,
  IconDroplet,
  IconFirstAidKit,
  IconId,
  IconLuggage,
  IconMapPin,
  IconShirt,
  IconSnowflake,
  IconSparkles,
  IconSun,
  IconSunset2,
  IconWallet,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRefreshPacking, useTripWeather } from "@/hooks/use-trips";
import type { PackingBag, Trip } from "@/lib/api/types";
import { fmtDate, fmtMoney, tripLength } from "@/lib/format";
import { fmtQuantity, type PackItem, packingGroups } from "@/lib/packing";
import { cn } from "@/lib/utils";

// WMO weather codes (Open-Meteo) → label + icon.
const wmo = (c: number): [string, typeof IconSun] =>
  c === 0
    ? ["Clear", IconSun]
    : c <= 3
      ? ["Partly cloudy", IconSunset2]
      : c <= 48
        ? ["Fog", IconCloudFog]
        : c <= 67
          ? ["Rain", IconCloudRain]
          : c <= 77
            ? ["Snow", IconSnowflake]
            : c <= 82
              ? ["Showers", IconCloudRain]
              : ["Storms", IconCloudStorm];

function Section({
  icon: Icon,
  title,
  meta,
  children,
}: {
  icon: typeof IconCloud;
  title: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-card p-5 ring-1 ring-border sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-normal tracking-tight">
          <span
            className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary"
            aria-hidden
          >
            <Icon className="size-4" />
          </span>
          {title}
        </h3>
        {meta}
      </div>
      {children}
    </section>
  );
}

/** Key facts, all derived from the trip itself. */
function AtAGlance({ trip }: { trip: Trip }) {
  const stops = trip.days.reduce((n, d) => n + d.items.length, 0);
  const bases = new Set(trip.roadmap?.days.map((d) => d.base)).size;
  const facts = [
    {
      icon: IconCalendar,
      label: "Days",
      value: tripLength(trip.start_date, trip.end_date),
    },
    stops > 0 && { icon: IconMapPin, label: "Planned stops", value: stops },
    bases > 0 && { icon: IconBed, label: "Places to stay", value: bases },
    trip.budget_breakdown && {
      icon: IconWallet,
      label: "Estimated total",
      value: fmtMoney(
        trip.budget_breakdown.total,
        trip.budget_breakdown.currency,
      ),
    },
  ].filter(Boolean) as {
    icon: typeof IconSun;
    label: string;
    value: React.ReactNode;
  }[];
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-2xl bg-card p-4 ring-1 ring-border">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="size-3.5" aria-hidden />
            {label}
          </dt>
          <dd className="mt-1 text-xl tracking-tight tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Weather({ trip }: { trip: Trip }) {
  const w = useTripWeather(trip.id, true);
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2";
  if (w.isPending)
    return (
      <div className={grid} aria-busy="true" aria-label="Loading forecast">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  if (w.isError)
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t load the forecast right now.
      </p>
    );
  if (!w.data.available)
    return (
      <p className="text-sm text-muted-foreground">
        A forecast appears here within 16 days of departure.
      </p>
    );
  return (
    <ul className={grid}>
      {w.data.days!.map((d) => {
        const [label, Icon] = wmo(d.code);
        return (
          <li
            key={d.date}
            className="flex flex-col items-center gap-1 rounded-2xl bg-muted p-3 text-center"
          >
            <p className="text-xs text-muted-foreground">
              {fmtDate(d.date, "EEE d")}
            </p>
            <Icon className="my-1 size-6 text-primary" aria-hidden />
            <p className="text-sm tabular-nums">
              <span className="font-medium">{Math.round(d.t_max)}°</span>
              <span className="text-muted-foreground">
                {" "}
                / {Math.round(d.t_min)}°
              </span>
            </p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** Packing ticks, kept on this device per trip. */
function usePacked(tripId: string) {
  const key = `packing:${tripId}`;
  const [packed, setPacked] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
      setPacked(new Set(JSON.parse(localStorage.getItem(key) ?? "[]")));
    } catch {}
  }, [key]);
  const save = (next: Set<string>) => {
    setPacked(next);
    localStorage.setItem(key, JSON.stringify([...next]));
  };
  return [packed, save] as const;
}

const itemId = (category: string, item: PackItem) => `${category}:${item.name}`;

function TabHeading({
  icon: Icon,
  title,
  meta,
}: {
  icon: typeof IconSun;
  title: string;
  meta?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <h2 className="flex items-center gap-3 text-2xl font-normal tracking-[-0.02em]">
        <span
          className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        {title}
      </h2>
      {meta}
    </div>
  );
}

/** "Tips" tab: every local tip. */
export function TripTips({ tips }: { tips: string[] }) {
  return (
    <div>
      <TabHeading
        icon={IconBulb}
        title="Local tips"
        meta={
          <span className="text-sm text-muted-foreground">
            {tips.length} tips for this trip
          </span>
        }
      />
      <ol className="grid gap-3 sm:grid-cols-2">
        {tips.map((t, i) => (
          <li
            key={t}
            className="flex gap-3 rounded-3xl bg-card p-5 text-sm leading-relaxed ring-1 ring-border motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <span
              className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-medium text-primary-foreground tabular-nums"
              aria-hidden
            >
              {i + 1}
            </span>
            <span className="pt-1">{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const categoryIcon = (c: string) => {
  const k = c.toLowerCase();
  return /cloth|wear|apparel|foot/.test(k)
    ? IconShirt
    : /health|medic|first/.test(k)
      ? IconFirstAidKit
      : /toilet|hygiene|skin/.test(k)
        ? IconDroplet
        : /doc|money|paper/.test(k)
          ? IconId
          : /tech|electr|gadget/.test(k)
            ? IconDeviceMobile
            : IconBackpack;
};

const BAGS: Record<PackingBag, { label: string; icon: typeof IconSun }> = {
  carry_on: { label: "Carry-on", icon: IconBriefcase },
  checked: { label: "Checked bag", icon: IconLuggage },
  wear: { label: "Wear", icon: IconShirt },
};

/**
 * "Packing list" tab, modelled on dedicated packing apps: quantities sized to the trip, essential vs optional,
 * which bag each item goes in, and a one-line reason tied to this trip.
 */
export function TripPacking({
  trip,
  readOnly,
}: {
  trip: Trip;
  readOnly?: boolean;
}) {
  const groups = packingGroups(trip.packing_list);
  const [packed, save] = usePacked(trip.id);
  const refresh = useRefreshPacking(trip.id);
  const [bag, setBag] = useState<PackingBag | "all">("all");
  const [essentialsOnly, setEssentialsOnly] = useState(false);
  const [tab, setTab] = useState("all"); // "all" or a category name

  const all = groups.flatMap((g) =>
    g.items.map((i) => ({ ...i, id: itemId(g.category, i) })),
  );
  const done = all.filter((i) => packed.has(i.id)).length;
  const detailed = all.some((i) => i.bag != null); // lists from before bags/essentials only have names (and maybe quantities)
  const toggle = (id: string, on: boolean) => {
    const next = new Set(packed);
    if (on) next.add(id);
    else next.delete(id);
    save(next);
  };
  const visible = (i: PackItem) =>
    (bag === "all" || i.bag === bag) &&
    (!essentialsOnly || i.essential !== false);
  const current = groups.some((g) => g.category === tab) ? tab : "all"; // a rebuilt list may drop the open category
  const shown = groups
    .filter((g) => current === "all" || g.category === current)
    .map((g) => ({ ...g, items: g.items.filter(visible) }))
    .filter((g) => g.items.length);
  const packedIn = (g: (typeof groups)[number]) =>
    g.items.filter((i) => packed.has(itemId(g.category, i))).length;
  const qty = (i: PackItem) => {
    const q = fmtQuantity(i);
    return q && i.per_person && trip.travelers > 1 ? `${q} each` : q;
  };

  const actions = !readOnly && (
    <Button
      variant={detailed ? "ghost" : "default"}
      size="sm"
      disabled={refresh.isPending}
      onClick={() => refresh.mutate()}
    >
      {refresh.isPending ? (
        <Spinner />
      ) : (
        <IconSparkles data-icon="inline-start" />
      )}
      {!all.length
        ? "Create packing list"
        : detailed
          ? "Rebuild list"
          : "Upgrade list"}
    </Button>
  );

  if (!all.length)
    return (
      <div>
        <TabHeading icon={IconBackpack} title="Packing list" />
        <div className="rounded-3xl bg-card p-8 text-center ring-1 ring-border">
          <p className="text-muted-foreground">
            No packing list yet. Get one sized to your dates, forecast and
            planned days.
          </p>
          {actions && <div className="mt-4">{actions}</div>}
        </div>
      </div>
    );

  return (
    <div>
      <TabHeading
        icon={IconBackpack}
        title="Packing list"
        meta={
          <div className="flex items-center gap-2">
            {done > 0 && (
              <Button variant="ghost" size="sm" onClick={() => save(new Set())}>
                Clear ticks
              </Button>
            )}
            {actions}
          </div>
        }
      />

      <section className="overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        {/* Summary */}
        <div className="flex items-center gap-4 border-b border-border px-5 py-4 sm:px-6">
          <Progress
            value={(done / all.length) * 100}
            aria-label="Packing progress"
            className="flex-1"
          />
          <span className="shrink-0 text-sm tabular-nums">
            {done === all.length
              ? "All packed"
              : `${done} of ${all.length} packed`}
          </span>
        </div>
        {!detailed && !readOnly && (
          <p className="border-b border-border bg-muted/50 px-5 py-3 text-sm text-muted-foreground sm:px-6">
            This list was made by an older version.{" "}
            <span className="text-foreground">Upgrade list</span> adds
            quantities, essentials, which bag each item goes in, and why you
            need it.
          </p>
        )}

        {/* Categories as a side rail on desktop; a select on mobile. Filters sit under the categories. */}
        <Tabs
          value={current}
          onValueChange={setTab}
          orientation="vertical"
          className="flex-col gap-0 md:flex-row"
        >
          <aside className="flex flex-wrap items-center overflow-y-auto max-h-[60vh] gap-2 border-b border-border p-3 md:w-60 md:shrink-0 md:flex-col md:items-stretch md:border-r md:border-b-0">
            <Select value={current} onValueChange={setTab}>
              <SelectTrigger
                size="sm"
                aria-label="Category"
                className="md:hidden"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All items · {all.length}</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.category} value={g.category}>
                    {g.category} · {g.items.length}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <TabsList
              aria-label="Packing categories"
              className="hidden w-full gap-0.5 rounded-none bg-transparent p-0 md:flex"
            >
              {[
                {
                  category: "all",
                  label: "All items",
                  icon: IconBackpack,
                  n: done,
                  total: all.length,
                },
                ...groups.map((g) => ({
                  category: g.category,
                  label: g.category,
                  icon: categoryIcon(g.category),
                  n: packedIn(g),
                  total: g.items.length,
                })),
              ].map(({ category, label, icon: Icon, n, total }) => (
                <TabsTrigger
                  key={category}
                  value={category}
                  className="h-9 flex-none rounded-xl px-3 font-normal data-active:bg-muted data-active:shadow-none"
                >
                  <Icon aria-hidden /> <span className="truncate">{label}</span>
                  <span
                    className={cn(
                      "ml-auto text-xs tabular-nums",
                      n === total ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {n}/{total}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
            {detailed && (
              <div className="flex flex-wrap items-center gap-3 md:mt-2 md:flex-col md:items-stretch md:border-t md:border-border md:pt-4">
                <Select
                  value={bag}
                  onValueChange={(v) => setBag(v as PackingBag | "all")}
                >
                  <SelectTrigger
                    size="sm"
                    aria-label="Filter by bag"
                    className="md:w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any bag</SelectItem>
                    {(Object.keys(BAGS) as PackingBag[]).map((b) => {
                      const Icon = BAGS[b].icon;
                      return (
                        <SelectItem key={b} value={b}>
                          <Icon aria-hidden /> {BAGS[b].label} ·{" "}
                          {all.filter((i) => i.bag === b).length}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <label className="flex items-center justify-between gap-2 text-sm md:px-1">
                  Essentials only
                  <Switch
                    checked={essentialsOnly}
                    onCheckedChange={setEssentialsOnly}
                  />
                </label>
              </div>
            )}
          </aside>
          <TabsContent
            value={current}
            className="min-w-0 overflow-y-auto max-h-[60vh]"
          >
            <Table className={cn(refresh.isPending && "opacity-50")}>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 pl-5 sm:pl-6">
                    <span className="sr-only">Packed</span>
                  </TableHead>
                  <TableHead>Item</TableHead>
                  {detailed && (
                    <TableHead className="hidden w-36 sm:table-cell">
                      Bag
                    </TableHead>
                  )}
                  <TableHead className="w-36 pr-5 text-right sm:pr-6">
                    Quantity
                  </TableHead>
                </TableRow>
              </TableHeader>
              {shown.map((g) => {
                const Icon = categoryIcon(g.category);
                const n = packedIn(g);
                return (
                  <TableBody key={g.category}>
                    {/* Category header rows only in "All"; a category tab already names it. */}
                    {current === "all" && (
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableCell colSpan={4} className="px-5 py-2.5 sm:px-6">
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-2 font-medium">
                              <Icon
                                className="size-4 text-primary"
                                aria-hidden
                              />
                              {g.category}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {n}/{g.items.length}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                    {g.items.map((item) => {
                      const id = itemId(g.category, item);
                      const on = packed.has(id);
                      const cb = `pack-${id}`;
                      const B = item.bag ? BAGS[item.bag] : null;
                      return (
                        <TableRow
                          key={item.name}
                          data-state={on ? "selected" : undefined}
                          className="cursor-pointer"
                          onClick={() => toggle(id, !on)}
                        >
                          <TableCell className="pl-5 align-top sm:pl-6">
                            <Checkbox
                              id={cb}
                              checked={on}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(v) => toggle(id, v === true)}
                              className="mt-0.5 size-5"
                            />
                          </TableCell>
                          <TableCell className="py-3 whitespace-normal">
                            <label
                              htmlFor={cb}
                              onClick={(e) => e.stopPropagation()}
                              className="cursor-pointer"
                            >
                              <span
                                className={cn(
                                  "transition-colors",
                                  on && "text-muted-foreground line-through",
                                )}
                              >
                                {item.name}
                              </span>
                              {item.essential === false && (
                                <Badge
                                  variant="outline"
                                  className="ml-2 align-middle"
                                >
                                  Optional
                                </Badge>
                              )}
                            </label>
                            {item.note && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {item.note}
                              </p>
                            )}
                          </TableCell>
                          {detailed && (
                            <TableCell className="hidden align-top text-sm text-muted-foreground sm:table-cell">
                              {B && (
                                <span className="inline-flex items-center gap-1.5">
                                  <B.icon className="size-4" aria-hidden />
                                  {B.label}
                                </span>
                              )}
                            </TableCell>
                          )}
                          <TableCell
                            className={cn(
                              "pr-5 text-right align-top tabular-nums sm:pr-6",
                              on ? "text-muted-foreground" : "text-foreground",
                            )}
                          >
                            {qty(item) ?? (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                );
              })}
            </Table>
            {!shown.length && (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Nothing matches these filters.
              </p>
            )}
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}

/** Overview card that leads into a fuller tab. */
function Preview({
  icon: Icon,
  title,
  meta,
  onOpen,
  action,
  children,
}: {
  icon: typeof IconSun;
  title: string;
  meta: string;
  onOpen: () => void;
  action: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-3xl bg-card p-5 ring-1 ring-border sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-normal tracking-tight">
          <span
            className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary"
            aria-hidden
          >
            <Icon className="size-4" />
          </span>
          {title}
        </h3>
        <span className="text-sm text-muted-foreground tabular-nums">
          {meta}
        </span>
      </div>
      <div className="flex-1 text-sm text-muted-foreground">{children}</div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-4 self-start"
        onClick={onOpen}
      >
        {action} <IconArrowRight data-icon="inline-end" />
      </Button>
    </section>
  );
}

export function TripOverview({
  trip,
  readOnly,
  onOpen,
}: {
  trip: Trip;
  readOnly?: boolean;
  onOpen: (tab: "tips" | "packing") => void;
}) {
  const groups = packingGroups(trip.packing_list);
  const [packed] = usePacked(trip.id);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const done = groups.reduce(
    (n, g) =>
      n + g.items.filter((i) => packed.has(itemId(g.category, i))).length,
    0,
  );
  return (
    <div className="space-y-4">
      {trip.summary && (
        <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
          {trip.summary}
        </p>
      )}
      <AtAGlance trip={trip} />
      {!readOnly && (
        <Section icon={IconCloud} title="Weather">
          <Weather trip={trip} />
        </Section>
      )}
      {(!!trip.tips?.length || total > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!!trip.tips?.length && (
            <Preview
              icon={IconBulb}
              title="Local tips"
              meta={`${trip.tips.length} tips`}
              action="Read all tips"
              onOpen={() => onOpen("tips")}
            >
              <p className="line-clamp-3">{trip.tips[0]}</p>
            </Preview>
          )}
          {total > 0 && (
            <Preview
              icon={IconBackpack}
              title="Packing list"
              meta={`${done}/${total} packed`}
              action="Open packing list"
              onOpen={() => onOpen("packing")}
            >
              <Progress
                value={(done / total) * 100}
                aria-label="Packing progress"
                className="mb-3"
              />
              <ul className="flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <li
                    key={g.category}
                    className="rounded-full bg-muted px-3 py-1 text-xs text-foreground"
                  >
                    {g.category} · {g.items.length}
                  </li>
                ))}
              </ul>
            </Preview>
          )}
        </div>
      )}
    </div>
  );
}
