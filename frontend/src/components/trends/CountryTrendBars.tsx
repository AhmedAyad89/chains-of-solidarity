import { DataTable } from "@/components/trends/DataTable";
import type { CountryCount } from "@/components/trends/trendData";

type CountryTrendBarsProps = {
  countries: CountryCount[];
  countryTotal: number;
  periodLabel: string;
};

export function CountryTrendBars({
  countries,
  countryTotal,
  periodLabel,
}: CountryTrendBarsProps) {
  const truncated = countryTotal > countries.length;
  const title = truncated
    ? "Top countries by documented events"
    : "Events by country";
  const max = Math.max(1, ...countries.map((country) => country.count));

  return (
    <section className="panel" aria-labelledby="country-bars-heading">
      <h2 id="country-bars-heading" className="display-heading text-lg">
        {title}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {periodLabel} · each event counted once for the country where it occurred
        {truncated ? ` · top ${countries.length} of ${countryTotal}` : ""}
      </p>

      {countries.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No events in this period.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {countries.map((country) => (
            <li
              key={country.countryCode}
              className="grid grid-cols-[minmax(6rem,12rem)_1fr_auto] items-center gap-3 text-sm"
            >
              <span className="truncate">{country.countryName}</span>
              <span className="h-3 rounded-full bg-muted" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${(country.count / max) * 100}%` }}
                />
              </span>
              <span className="font-semibold tabular-nums">{country.count}</span>
            </li>
          ))}
        </ul>
      )}

      {countries.length > 0 ? (
        <DataTable
          caption={`Events by country, ${periodLabel}`}
          columns={["Country", "Events"]}
          rows={countries.map((country) => [country.countryName, country.count])}
        />
      ) : null}
    </section>
  );
}
