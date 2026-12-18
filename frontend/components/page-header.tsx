import { cn } from "@/lib/utils";

/** Small grey pill that labels a section ("About", "Why choose us"). */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground [&_svg]:size-3.5", className)}>
      {children}
    </span>
  );
}

export function PageHeader({
  eyebrow, title, description, action,
}: { eyebrow?: React.ReactNode; title: React.ReactNode; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-3">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="text-3xl font-normal tracking-[-0.03em] sm:text-4xl">{title}</h1>
        {description && <p className="max-w-xl text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
