import Link from "next/link";
import { Logo } from "@/components/logo";

const COLS = [
  { title: "Product", links: [["/explore", "Explore"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]] },
  { title: "Plan", links: [["/trips/new", "New trip"], ["/dashboard", "Dashboard"], ["/assistant", "AI assistant"]] },
];

export function SiteFooter() {
  return (
    <footer className="px-3 pb-3">
      <div className="mx-auto max-w-7xl rounded-4xl bg-card px-6 pt-12 pb-6 sm:px-10">
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-sm text-sm text-muted-foreground">
              AI-assisted trip planning. Itineraries, costs and opening hours are estimates. Confirm important details before you travel.
            </p>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <h2 className="mb-3 text-sm font-medium">{c.title}</h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="hover:text-foreground">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p aria-hidden className="mt-12 select-none font-display text-[clamp(3.5rem,14vw,11rem)] leading-[0.9] tracking-normal text-foreground/[0.07]">
          Travelingo
        </p>
        <p className="mt-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} Travelingo · Photos from Wikimedia Commons, credited where shown.
        </p>
      </div>
    </footer>
  );
}
