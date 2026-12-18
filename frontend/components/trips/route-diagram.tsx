"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { IconFlag, IconMapPin } from "@tabler/icons-react";
import type { Trip } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type Stop = { key: string; day?: number; eyebrow: string; title: string; sub?: string; icon?: typeof IconFlag };

const ROW = 112; // vertical distance between stops (px)
const PAD = 56; // space above the first and below the last stop
const STEP_S = 0.35; // seconds of drawing per stop

/**
 * Animated trip route: a winding path (start → days → finish) that draws itself,
 * stops popping in as the line reaches them. Same idea as a learning path: one node
 * per step, current step emphasised, all text in the DOM so nothing depends on motion.
 */
export function RouteDiagram({ trip, activeDay, onOpenDay }: { trip: Trip; activeDay: number; onOpenDay: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0); // px width: the path is drawn in real pixels so the dash animation stays one stroke
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const r = trip.roadmap;
  const base = (n: number) => r?.days.find((d) => d.day_number === n)?.base;
  const days = trip.days.length ? trip.days : (r?.days ?? []);
  const stops: Stop[] = [
    ...(r?.outbound
      ? [{ key: "out", eyebrow: "Start", title: `${r.outbound.from_place} → ${r.outbound.to_place}`, sub: `${r.outbound.mode} · ${r.outbound.duration}`, icon: IconMapPin }]
      : []),
    ...days.map((d) => ({
      key: `d${d.day_number}`,
      day: d.day_number,
      eyebrow: `Day ${d.day_number} · ${format(addDays(parseISO(trip.start_date), d.day_number - 1), "EEE d MMM")}`,
      title: d.title,
      sub: base(d.day_number) && `Stay in ${base(d.day_number)}`,
    })),
    ...(r?.return_leg
      ? [{ key: "back", eyebrow: "Finish", title: `${r.return_leg.from_place} → ${r.return_leg.to_place}`, sub: `${r.return_leg.mode} · ${r.return_leg.duration}`, icon: IconFlag }]
      : []),
  ];
  if (!stops.length) return <p className="p-6 text-sm text-muted-foreground">The route appears once the roadmap is ready.</p>;

  // Alternate stops between two columns; vertical bezier tangents keep each stop's row clear for its label.
  const pts = stops.map((_, i) => ({ x: i % 2 ? 76 : 24, y: PAD + i * ROW }));
  const px = (x: number) => (x * w) / 100;
  const d = pts
    .map((p, i) =>
      i ? `C ${px(pts[i - 1].x)} ${pts[i - 1].y + ROW / 2} ${px(p.x)} ${p.y - ROW / 2} ${px(p.x)} ${p.y}` : `M ${px(p.x)} ${p.y}`,
    )
    .join(" ");
  const height = PAD * 2 + (stops.length - 1) * ROW;
  const total = Math.max(stops.length - 1, 1) * STEP_S;

  return (
    <div ref={box} className="relative" style={{ height }}>
      {w > 0 && (
        <svg className="absolute inset-0 size-full" viewBox={`0 0 ${w} ${height}`} aria-hidden>
          <defs>
            <linearGradient id="route-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={height}>
              <stop offset="0" stopColor="var(--chart-4)" />
              <stop offset="1" stopColor="var(--chart-2)" />
            </linearGradient>
          </defs>
          <path d={d} fill="none" className="stroke-border" strokeWidth={10} strokeLinecap="round" />
          <path
            d={d}
            fill="none"
            stroke="url(#route-grad)"
            strokeWidth={4}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            className="motion-safe:animate-draw"
            style={{ "--draw-duration": `${total}s` } as React.CSSProperties}
          />
        </svg>
      )}

      <ol>
        {stops.map((s, i) => {
          const { x, y } = pts[i];
          const left = x < 50;
          const active = s.day === activeDay;
          const Icon = s.icon;
          const delay = { animationDelay: `${i * STEP_S}s` };
          const body = (
            <>
              <span
                className={cn(
                  "absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-sm font-medium tabular-nums ring-4 ring-card transition-transform motion-safe:animate-in motion-safe:fill-mode-both motion-safe:zoom-in-50 motion-safe:fade-in",
                  Icon || active ? "bg-primary text-primary-foreground" : "bg-card shadow-sm ring-offset-0 outline-2 outline-primary",
                  s.day && "group-hover:scale-110",
                )}
                style={{ left: `${x}%`, ...delay }}
              >
                {active && <span className="absolute inset-0 rounded-full bg-primary/40 motion-safe:animate-ping" aria-hidden />}
                {Icon ? <Icon className="size-5" aria-hidden /> : s.day}
              </span>
              <span
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 motion-safe:animate-in motion-safe:fill-mode-both motion-safe:fade-in motion-safe:slide-in-from-bottom-1",
                  left ? "right-3 left-[calc(24%+2rem)] text-left" : "right-[calc(24%+2rem)] left-3 text-right",
                )}
                style={delay}
              >
                <span className="block text-xs font-medium text-muted-foreground uppercase">{s.eyebrow}</span>
                <span className={cn("line-clamp-2 font-medium transition-colors", active ? "text-primary" : s.day && "group-hover:text-primary")}>
                  {s.title}
                </span>
                {s.sub && <span className="block truncate text-sm text-muted-foreground">{s.sub}</span>}
              </span>
            </>
          );
          return (
            <li key={s.key} className="absolute inset-x-0" style={{ top: y - ROW / 2, height: ROW }}>
              {s.day ? (
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => onOpenDay(s.day!)}
                  className="group absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {body}
                </button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
