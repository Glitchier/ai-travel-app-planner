import Link from "next/link";
import { IconArrowUpRight } from "@tabler/icons-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Pill label + detached round arrow, the moodboard's primary call to action. */
export function CtaLink({
  href, children, variant = "default", size = "lg", className,
}: { href: string; children: React.ReactNode; variant?: "default" | "secondary" | "outline"; size?: "default" | "lg"; className?: string }) {
  return (
    <Link href={href} className={cn("group/cta inline-flex items-center gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}>
      <span className={buttonVariants({ variant, size })}>{children}</span>
      <span className={cn(buttonVariants({ variant, size: size === "lg" ? "icon-lg" : "icon" }))} aria-hidden>
        <IconArrowUpRight className="transition-transform duration-300 group-hover/cta:rotate-45 motion-reduce:transition-none" />
      </span>
    </Link>
  );
}
