import { ArrowDown, ArrowUp } from "lucide-react";

import type { CategoryChange } from "@/components/trends/trendData";

type LargestChangesProps = {
  changes: CategoryChange[];
  countryLabel: string;
  currentPeriod: string;
  previousPeriod: string;
};

function formatPercent(value: number) {
  const rounded = Math.round(Math.abs(value));
  return `${rounded}%`;
}

export function LargestChanges({
  changes,
  countryLabel,
  currentPeriod,
  previousPeriod,
}: LargestChangesProps) {
  return (
    <section className="panel" aria-labelledby="largest-changes-heading">
      <h2 id="largest-changes-heading" className="display-heading text-lg">
        Largest changes
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {countryLabel} · {currentPeriod} compared with {previousPeriod}
      </p>

      {changes.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No category count changed between these periods.
        </p>
      ) : (
        <ol className="mt-4 divide-y">
          {changes.map((change) => {
            const increase = change.absoluteChange > 0;
            const Icon = increase ? ArrowUp : ArrowDown;
            const direction = increase ? "increase" : "decrease";
            return (
              <li key={change.categoryId} className="py-3">
                <p className="text-sm font-medium">{change.label}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="tabular-nums text-muted-foreground">
                    {change.previousCount} → {change.currentCount}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {increase ? "+" : "−"}
                    {Math.abs(change.absoluteChange)}{" "}
                    {Math.abs(change.absoluteChange) === 1 ? "event" : "events"}
                    {change.percentageChange !== null
                      ? ` (${formatPercent(change.percentageChange)} ${direction})`
                      : ` ${direction}`}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
