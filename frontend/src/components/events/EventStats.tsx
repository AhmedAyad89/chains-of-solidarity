import type { EventStats } from "@/types/events";

export type EventStatsProps = {
  stats: EventStats;
  className?: string;
};

const STATISTIC_ITEMS = [
  { key: "event_count", label: "Documented events" },
  { key: "country_count", label: "Countries with documented harms" },
  { key: "source_count", label: "Attached sources" },
] as const satisfies ReadonlyArray<{
  key: keyof EventStats;
  label: string;
}>;

export function EventStats({ stats, className }: EventStatsProps) {
  return (
    <section className={className} aria-label="Filtered record statistics">
      <dl className="grid gap-3 sm:grid-cols-3">
        {STATISTIC_ITEMS.map((item) => (
          <div key={item.key} className="panel p-4 sm:p-5">
            <dt className="text-sm font-medium leading-5 text-muted-foreground">
              {item.label}
            </dt>
            <dd className="display-heading mt-2 text-3xl tabular-nums">
              {stats[item.key].toLocaleString()}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
