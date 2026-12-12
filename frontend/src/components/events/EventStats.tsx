import type { EventStats } from "@/types/events";

export type EventStatsProps = {
  stats: EventStats;
  className?: string;
};

const STATISTIC_ITEMS = [
  { key: "event_count", label: "documented events" },
  { key: "country_count", label: "countries with documented harms" },
  { key: "source_count", label: "attached sources" },
] as const satisfies ReadonlyArray<{
  key: keyof EventStats;
  label: string;
}>;

export function EventStats({ stats, className }: EventStatsProps) {
  return (
    <section className={className} aria-label="Filtered record statistics">
      <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {STATISTIC_ITEMS.map((item) => (
          <div key={item.key} className="flex items-baseline gap-1.5">
            <dt className="order-2 text-sm text-muted-foreground">
              {item.label}
            </dt>
            <dd className="display-heading order-1 text-lg tabular-nums">
              {stats[item.key].toLocaleString()}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
