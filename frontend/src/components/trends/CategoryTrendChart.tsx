import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { categoryColor } from "@/components/trends/categoryColors";
import { DataTable } from "@/components/trends/DataTable";
import type { MonthBucket } from "@/components/trends/trendData";
import type { Category } from "@/types/events";

type CategoryTrendChartProps = {
  categories: Category[];
  allCategoryIds: string[];
  months: MonthBucket[];
  uniqueEventCount: number;
  periodLabel: string;
};

export function CategoryTrendChart({
  categories,
  allCategoryIds,
  months,
  uniqueEventCount,
  periodLabel,
}: CategoryTrendChartProps) {
  const chartData = months.map((bucket) => ({
    label: bucket.label,
    ...bucket.counts,
  }));
  const totals = categories.map((category) => ({
    label: category.label,
    total: months.reduce((sum, bucket) => sum + (bucket.counts[category.id] ?? 0), 0),
  }));
  const summary = `Monthly documented events by category, ${periodLabel}. ${uniqueEventCount} unique events. ${totals
    .map((t) => `${t.label}: ${t.total}`)
    .join("; ")}.`;

  return (
    <section className="panel" aria-labelledby="category-trend-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="category-trend-heading" className="display-heading text-lg">
          Documented events over time, by category
        </h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">
            {uniqueEventCount}
          </span>{" "}
          unique {uniqueEventCount === 1 ? "event" : "events"} in period
        </p>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Events are counted by start date. Multi-category events appear in each
        applicable category, so category totals should not be added together.
      </p>

      <figure className="mt-4" aria-label={summary}>
        <div className="h-64 sm:h-80" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
              <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickLine={false}
                axisLine={{ stroke: "hsl(var(--border))" }}
                interval="preserveStartEnd"
                minTickGap={24}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  borderColor: "hsl(var(--border))",
                  fontSize: 12,
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                iconType="plainline"
              />
              {categories.map((category) => (
                <Line
                  key={category.id}
                  type="linear"
                  dataKey={category.id}
                  name={category.label}
                  stroke={categoryColor(category.id, allCategoryIds)}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "#f7f5f0" }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="sr-only">{summary}</figcaption>
      </figure>

      <DataTable
        caption={`Monthly event counts by category, ${periodLabel}`}
        columns={["Month", ...categories.map((c) => c.label)]}
        rows={months.map((bucket) => [
          bucket.label,
          ...categories.map((c) => bucket.counts[c.id] ?? 0),
        ])}
      />
    </section>
  );
}
