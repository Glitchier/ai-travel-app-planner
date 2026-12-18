import type { Budget } from "@/lib/api/types";
import { fmtMoney } from "@/lib/format";

const ROWS: [keyof Budget, string][] = [
  ["accommodation", "Accommodation"],
  ["transport", "Transport"],
  ["food", "Food & drink"],
  ["activities", "Activities"],
  ["other", "Other"],
];

export function BudgetPanel({ budget, target, travelers }: { budget: Budget | null; target: number | null; travelers: number }) {
  if (!budget) return <p className="p-6 text-sm text-muted-foreground">The budget estimate appears once the itinerary is generated.</p>;
  const c = budget.currency;
  const max = Math.max(...ROWS.map(([k]) => Number(budget[k]) || 0), 1);
  const over = target != null && budget.total > target;

  return (
    <div className="space-y-6 p-6">
      <div>
        <p className="text-sm text-muted-foreground">Estimated total</p>
        <p className="mt-1 text-5xl font-normal tracking-[-0.05em] tabular-nums">{fmtMoney(budget.total, c)}</p>
        <p className="text-sm text-muted-foreground">≈ {fmtMoney(budget.total / Math.max(travelers, 1), c)} per person · excludes flights</p>
        {target != null && (
          <p className={over ? "mt-2 text-sm text-destructive" : "mt-2 text-sm text-emerald-600 dark:text-emerald-400"}>
            {over ? `${fmtMoney(budget.total - target, c)} over` : `${fmtMoney(target - budget.total, c)} under`} your {fmtMoney(target, c)} budget
          </p>
        )}
      </div>
      <dl className="space-y-3">
        {ROWS.map(([k, label]) => {
          const v = Number(budget[k]) || 0;
          return (
            <div key={k}>
              <div className="flex justify-between text-sm">
                <dt>{label}</dt>
                <dd className="tabular-nums">{fmtMoney(v, c)}</dd>
              </div>
              <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
                <div className="h-2 rounded-full bg-primary" style={{ width: `${(v / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </dl>
      {budget.notes && <p className="text-sm text-muted-foreground">{budget.notes}</p>}
      <p className="text-xs text-muted-foreground">AI estimate based on your style and the planned stops. Real prices vary.</p>
    </div>
  );
}
