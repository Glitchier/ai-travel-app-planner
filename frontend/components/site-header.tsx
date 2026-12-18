import Link from "next/link";
import { IconMenu2 } from "@tabler/icons-react";
import { CtaLink } from "@/components/cta-link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getSessionUser } from "@/lib/supabase/server";

const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
];

export async function SiteHeader() {
  const user = await getSessionUser();
  const cta = user
    ? { href: "/dashboard", label: "Dashboard" }
    : { href: "/login", label: "Sign in" };

  return (
    <header className="sticky top-3 z-40 px-3">
      <div className="glass mx-auto flex h-16 max-w-7xl items-center gap-4 rounded-full py-2 pr-2 pl-3 shadow-[0_8px_30px_rgb(0_0_0/0.06)] ring-1 ring-foreground/5">
        <Logo />
        <nav
          aria-label="Main"
          className="mx-auto hidden items-center gap-1 md:flex"
        >
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <ThemeToggle />
          <CtaLink
            href={cta.href}
            size="default"
            className="hidden sm:inline-flex"
          >
            {cta.label}
          </CtaLink>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                className="md:hidden"
                aria-label="Open menu"
              >
                <IconMenu2 />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
                {[...NAV, cta].map((n) => (
                  <Button
                    key={n.href}
                    variant="ghost"
                    className="justify-start"
                    asChild
                  >
                    <Link href={n.href}>{n.label}</Link>
                  </Button>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
