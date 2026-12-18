import type { Metadata } from "next";
import { IconCheck } from "@tabler/icons-react";
import { CtaLink } from "@/components/cta-link";
import { Eyebrow } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Travelingo is free while we build it: plan, edit and share unlimited trips at no cost.",
  alternates: { canonical: "/pricing" },
};

const FREE = ["Unlimited saved trips", "10 itinerary generations per hour", "Day regeneration and full editing", "Trip assistant chat", "Share links"];
const PRO = ["Higher AI limits", "Collaborative editing", "PDF and calendar export", "Offline access"];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-7xl rounded-4xl bg-card px-3 pt-10 pb-3 sm:pt-14">
      <div className="flex flex-col items-center gap-4 px-4 text-center">
        <Eyebrow>Pricing</Eyebrow>
        <h1 className="text-4xl leading-[1.05] font-normal tracking-[-0.04em] sm:text-6xl">
          Simple, <span className="font-display tracking-normal">free</span> pricing
        </h1>
        <p className="text-muted-foreground">Travelingo is free while we build it.</p>
      </div>
      <div className="mx-auto mt-12 grid max-w-4xl gap-3 md:grid-cols-2">
        <div className="flex flex-col rounded-2xl bg-primary p-8 text-primary-foreground">
          <h2 className="text-lg font-medium">Free</h2>
          <p className="mt-6 text-6xl font-normal tracking-[-0.05em]">$0</p>
          <p className="mt-1 text-sm text-primary-foreground/70">Everything you need to plan a trip.</p>
          <ul className="mt-8 space-y-3 text-sm">
            {FREE.map((f) => (
              <li key={f} className="flex items-center gap-3">
                <span className="grid size-6 place-items-center rounded-full bg-primary-foreground/10" aria-hidden><IconCheck className="size-3.5" /></span>
                {f}
              </li>
            ))}
          </ul>
          <CtaLink href="/login" variant="secondary" className="mt-10">Get started</CtaLink>
        </div>
        <div className="flex flex-col rounded-2xl bg-muted p-8">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-medium">Pro</h2>
            <span className="rounded-full bg-card px-3 py-1 text-xs font-medium">Coming soon</span>
          </div>
          <p className="mt-6 text-6xl font-normal tracking-[-0.05em] text-muted-foreground/60">—</p>
          <p className="mt-1 text-sm text-muted-foreground">For frequent and group travellers.</p>
          <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
            {PRO.map((f) => (
              <li key={f} className="flex items-center gap-3">
                <span className="grid size-6 place-items-center rounded-full bg-card" aria-hidden><IconCheck className="size-3.5" /></span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
