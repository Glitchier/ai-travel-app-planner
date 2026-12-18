import type { Metadata } from "next";
import { IconAdjustmentsHorizontal, IconMessageChatbot, IconPencil, IconShieldCheck, IconSparkles, IconMapPin } from "@tabler/icons-react";
import { CtaLink } from "@/components/cta-link";
import { Eyebrow } from "@/components/page-header";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "From a short brief to a day-by-day itinerary: how Travelingo plans your trip with AI, maps every stop, and lets you edit, regenerate and share it.",
  alternates: { canonical: "/how-it-works" },
};

const SECTIONS = [
  { icon: IconAdjustmentsHorizontal, title: "Set your constraints", body: "A five-step form collects the things a good plan depends on: destination, dates, travellers, budget, travel style, pace, where you like to stay and how you like to get around. Your saved preferences fill most of it in." },
  { icon: IconSparkles, title: "Claude drafts the itinerary", body: "We send your brief to Claude, which returns a structured plan: a title and summary for each day, timed stops (sights, meals, activities, transfers), estimated costs, a budget breakdown, local tips and a packing list. We check the result before saving it: the right number of days, times in order, costs that add up." },
  { icon: IconMapPin, title: "See it on a map", body: "Stops with coordinates are pinned on a map next to the day's timeline, so you can spot a day that zig-zags across town. Coordinates are AI estimates. Check them against a maps app before you head out." },
  { icon: IconPencil, title: "Edit anything", body: "Change times, rename or delete a stop, add your own, or reorder a day. Regenerate a single day with an instruction like \"rainy-day options\" without touching the rest." },
  { icon: IconMessageChatbot, title: "Ask follow-up questions", body: "Each trip has an assistant that can see your plan. Ask what to pack, which neighbourhood to stay in, or for a vegetarian dinner near a stop." },
  { icon: IconShieldCheck, title: "What we don't do", body: "We don't book anything or show live prices, and costs are estimates. Check opening hours, prices and entry rules with official sources before you travel." },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-6 px-4 sm:px-8 lg:px-10">
        <div className="space-y-4">
          <Eyebrow>How it works</Eyebrow>
          <h1 className="max-w-2xl text-4xl leading-[1.05] font-normal tracking-[-0.04em] sm:text-6xl">
            A structured brief in, <span className="font-display tracking-normal">an editable plan</span> out
          </h1>
        </div>
        <CtaLink href="/trips/new">Plan your first trip</CtaLink>
      </div>
      <ol className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((s, i) => (
          <li key={s.title} className={`flex flex-col rounded-2xl p-6 sm:p-8 ${i === SECTIONS.length - 1 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            <div className="flex items-center justify-between">
              <span className={`grid size-11 place-items-center rounded-full ${i === SECTIONS.length - 1 ? "bg-primary-foreground/10" : "bg-card"}`} aria-hidden>
                <s.icon className="size-5" />
              </span>
              {i < SECTIONS.length - 1 && <span className="text-sm text-muted-foreground tabular-nums">0{i + 1}</span>}
            </div>
            <h2 className="mt-10 text-xl font-medium tracking-tight">{s.title}</h2>
            <p className={`mt-2 text-sm leading-relaxed ${i === SECTIONS.length - 1 ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{s.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
