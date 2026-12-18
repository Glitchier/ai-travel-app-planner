import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  IconArrowUpRight,
  IconBuildingMonument,
  IconCoins,
  IconMap2,
  IconMessageChatbot,
  IconPencil,
  IconRefresh,
  IconShare,
  IconSparkles,
  IconToolsKitchen2,
  IconWalk,
} from "@tabler/icons-react";
import { CtaLink } from "@/components/cta-link";
import { DestinationCard } from "@/components/destination-card";
import { HeroSearch } from "@/components/hero-search";
import { Eyebrow } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { destinationsApi } from "@/lib/api/endpoints";
import type { Destination } from "@/lib/api/types";
import { PHOTOS } from "@/lib/photos";
import { MAX_TRIP_DAYS, PACES, STYLES } from "@/lib/schemas/trip";

export const metadata: Metadata = { alternates: { canonical: "/" } };

async function loadDestinations(): Promise<Destination[]> {
  try {
    return (await destinationsApi.list({ limit: 8 })).items;
  } catch {
    return []; // backend down: hide the section rather than break the page
  }
}

// Product facts only, derived from the real limits. No invented user counts or ratings.
const STATS = [
  { value: String(MAX_TRIP_DAYS), label: "days per trip, planned day by day" },
  { value: String(PACES.length), label: "pace settings, relaxed to packed" },
  { value: String(STYLES.length), label: "travel styles, budget to luxury" },
  { value: "$0", label: "to plan, edit and share" },
];

const STEPS = [
  { title: "Tell us the basics", body: "Destination, dates, who's coming, budget and what you love." },
  { title: "Get a day-by-day plan", body: "Timed stops, places to eat, rough costs and a map, matched to your pace." },
  { title: "Make it yours", body: "Edit or reorder any stop, regenerate a day, or ask the assistant." },
];

const FEATURES = [
  { icon: IconMap2, title: "Map and timeline together", body: "Every stop is pinned, so you can see when a day zig-zags across town." },
  { icon: IconCoins, title: "Budget at a glance", body: "Estimated costs for stays, food, transport and activities in your currency." },
  { icon: IconRefresh, title: "Regenerate one day", body: 'Not feeling day 3? Redo just that day with a note like "more food, less walking".' },
  { icon: IconMessageChatbot, title: "An assistant that knows your trip", body: "Ask what to pack, where to eat near a stop, or what to do if it rains." },
  { icon: IconShare, title: "Share a read-only link", body: "Send the plan to travel companions. Revoke the link at any time." },
  { icon: IconPencil, title: "Saved preferences", body: "Your style and pace pre-fill every new trip." },
];

const SAMPLE = [
  { time: "08:00", icon: IconBuildingMonument, title: "Fushimi Inari Taisha", cost: "Free" },
  { time: "11:30", icon: IconToolsKitchen2, title: "Nishiki Market lunch", cost: "≈ $20" },
  { time: "14:00", icon: IconWalk, title: "Higashiyama lanes", cost: "$4" },
];

export default async function LandingPage() {
  const destinations = await loadDestinations();

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-3">
      {/* Hero */}
      <section className="relative rounded-4xl bg-card p-3">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col justify-center px-4 pt-10 pb-6 sm:px-8 lg:py-20 lg:pl-10">
            <Eyebrow><IconSparkles aria-hidden /> AI trip planner</Eyebrow>
            <h1 className="mt-6 text-[clamp(2.25rem,9vw,4rem)] leading-[1] font-normal tracking-[-0.045em]">
              Your whole trip,{" "}<span className="block font-display tracking-normal text-primary">planned in minutes.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Tell Travelingo where and when. Get a day-by-day itinerary with places, times, costs and a map, then edit every stop.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <CtaLink href="/trips/new">Start planning</CtaLink>
              <Button variant="ghost" size="lg" asChild>
                <Link href="/explore">Browse destinations</Link>
              </Button>
            </div>
          </div>

          {/* Photo: inset 12px in a rounded-4xl panel → rounded-2xl (concentric) */}
          <div className="relative min-h-80 overflow-hidden rounded-2xl sm:min-h-[28rem] lg:min-h-[36rem]">
            <Image src={PHOTOS.santorini.src} alt={PHOTOS.santorini.alt} fill priority sizes="(min-width:1024px) 55vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
            <figure className="glass absolute top-4 right-4 hidden w-64 rounded-2xl p-3 shadow-lg sm:block" aria-label="Sample itinerary">
              <figcaption className="mb-2 flex items-center justify-between px-1 text-xs">
                <span className="font-medium">Day 2 · Kyoto</span>
                <span className="text-muted-foreground">Sample</span>
              </figcaption>
              <ol className="space-y-1.5">
                {SAMPLE.map((s) => (
                  <li key={s.title} className="flex items-center gap-2.5 rounded-lg bg-card/80 p-2 text-xs">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted" aria-hidden><s.icon className="size-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{s.title}</span>
                      <time className="text-muted-foreground tabular-nums">{s.time}</time>
                    </span>
                    <span className="text-muted-foreground">{s.cost}</span>
                  </li>
                ))}
              </ol>
            </figure>
            <p className="glass absolute top-4 left-4 max-w-[60%] rounded-full px-2.5 py-1 text-[11px] text-foreground/80">Photo: {PHOTOS.santorini.credit}</p>
          </div>
        </div>

        <HeroSearch />

        <dl className="grid grid-cols-2 gap-6 px-4 pt-12 pb-8 sm:px-8 lg:grid-cols-4 lg:px-10">
          {STATS.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-4xl font-normal tracking-[-0.04em] sm:text-5xl">{s.value}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">{s.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* How it works: statement + bento */}
      <section className="rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
        <div className="grid gap-6 px-4 sm:px-8 lg:grid-cols-[auto_1fr] lg:gap-16 lg:px-10">
          <Eyebrow className="h-fit">How it works</Eyebrow>
          <h2 className="max-w-4xl text-3xl leading-tight font-normal tracking-[-0.035em] sm:text-[2.75rem]">
            Tell us where and when.{" "}
            <span className="text-muted-foreground">Travelingo drafts a day-by-day plan with places, times and costs,</span> then
            you make it yours.
          </h2>
        </div>

        <div className="mt-10 grid gap-3 lg:grid-cols-3">
          <div className="flex flex-col rounded-2xl bg-muted p-6 sm:p-8">
            <IconSparkles className="size-6" aria-hidden />
            <ol className="mt-6 space-y-5">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-xs font-medium tabular-nums">{i + 1}</span>
                  <div>
                    <h3 className="font-medium">{s.title}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <CtaLink href="/trips/new" size="default" className="mt-8 lg:mt-auto lg:pt-8">Plan a trip</CtaLink>
          </div>

          <div className="relative min-h-96 overflow-hidden rounded-2xl">
            <Image src={PHOTOS.kyoto.src} alt={PHOTOS.kyoto.alt} fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/50" />
            <p className="absolute top-6 left-6 text-3xl font-normal tracking-tight text-white">Kyoto, day 2</p>
            <p className="absolute bottom-4 left-6 text-[11px] text-white/75">Photo: {PHOTOS.kyoto.credit}</p>
          </div>

          <div className="flex flex-col rounded-2xl bg-muted p-6 sm:p-8">
            <p className="text-sm text-muted-foreground">Every day comes as a timeline</p>
            <ol className="mt-4 space-y-2">
              {SAMPLE.map((s) => (
                <li key={s.title} className="flex items-center gap-3 rounded-xl bg-card p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted" aria-hidden><s.icon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{s.title}</span>
                    <time className="text-xs text-muted-foreground tabular-nums">{s.time}</time>
                  </span>
                  <span className="text-sm text-muted-foreground">{s.cost}</span>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm text-muted-foreground lg:mt-auto lg:pt-6">
              Realistic timings, a place to eat when you&apos;ll be hungry, and an estimated cost per stop. Nothing is locked.
            </p>
          </div>
        </div>
      </section>

      {/* Destinations */}
      {destinations.length > 0 && (
        <section className="rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 px-4 sm:px-8 lg:px-10">
            <div className="space-y-4">
              <Eyebrow>Destinations</Eyebrow>
              <h2 className="text-3xl font-normal tracking-[-0.035em] sm:text-[2.75rem]">
                Need <span className="font-display tracking-normal">inspiration?</span>
              </h2>
            </div>
            <Link href="/explore" className="group inline-flex items-center gap-2 rounded-full text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              View all
              <span className="grid size-9 place-items-center rounded-full bg-muted transition-transform group-hover:rotate-45 motion-reduce:transition-none" aria-hidden>
                <IconArrowUpRight className="size-4" />
              </span>
            </Link>
          </div>
          <div className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {destinations.slice(0, 8).map((d) => (
              <DestinationCard key={d.slug} d={d} className="w-[70vw] shrink-0 snap-start sm:w-auto" />
            ))}
          </div>
        </section>
      )}

      {/* Features */}
      <section className="rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 px-4 sm:px-8 lg:px-10">
          <div className="space-y-4">
            <Eyebrow>Why Travelingo</Eyebrow>
            <h2 className="max-w-lg text-4xl leading-[1.05] font-normal tracking-[-0.04em] sm:text-6xl">
              Built for how trips <span className="font-display tracking-normal">really</span> get planned
            </h2>
          </div>
          <p className="max-w-xs text-muted-foreground">One plan that stays editable, from the first idea to the last dinner.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <li key={f.title} className={`flex flex-col rounded-2xl bg-muted p-6 ${i === 0 || i === 5 ? "lg:col-span-2" : ""}`}>
              <span className="grid size-11 place-items-center rounded-full bg-card" aria-hidden>
                <f.icon className="size-5" />
              </span>
              <h3 className="mt-10 text-lg font-medium tracking-tight">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-4xl bg-primary px-6 py-16 text-primary-foreground sm:px-12 sm:py-24">
        <div className="relative max-w-2xl">
          <h2 className="text-4xl leading-[1.05] font-normal tracking-[-0.04em] sm:text-6xl">
            Where are you <span className="font-display tracking-normal">going next?</span>
          </h2>
          <p className="mt-5 max-w-md text-primary-foreground/70">
            It&apos;s free to plan. Sign in with Google or GitHub and have your first itinerary in a few minutes.
          </p>
          <CtaLink href="/trips/new" variant="secondary" className="mt-10">Plan a trip</CtaLink>
        </div>
      </section>
    </div>
  );
}
