import { useEffect, useMemo, useState } from "react";

import { ErrorPanel } from "@/components/feedback/ErrorPanel";
import { LoadingPanel } from "@/components/feedback/LoadingPanel";
import { CategoryTrendChart } from "@/components/trends/CategoryTrendChart";
import { CountryTrendBars } from "@/components/trends/CountryTrendBars";
import { LargestChanges } from "@/components/trends/LargestChanges";
import { TrendsFilters } from "@/components/trends/TrendsFilters";
import {
  DEFAULT_TREND_FILTERS,
  formatPeriod,
  summarizeTrends,
  type TrendFilterState,
} from "@/components/trends/trendData";
import { getEvents, getMetadata } from "@/lib/api";
import type { EventSummary, MetadataResponse } from "@/types/events";

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred. Please try again.";
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; metadata: MetadataResponse; events: EventSummary[] };

export default function TrendsPage() {
  const [asOf] = useState(() => new Date());
  const [draft, setDraft] = useState<TrendFilterState>(DEFAULT_TREND_FILTERS);
  const [applied, setApplied] = useState<TrendFilterState>(DEFAULT_TREND_FILTERS);
  const [attempt, setAttempt] = useState(0);
  const [hasAnyEvents, setHasAnyEvents] = useState<boolean | null>(null);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  // Kept across reloads/errors so the filter toolbar never disappears.
  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);

  // Refetch only when the facets change; the time window is applied locally.
  const { categoryIds, countryCode } = applied;
  const categoryKey = categoryIds.join(",");

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });

    Promise.all([
      getMetadata(),
      getEvents({ categoryIds, countryCode, query: "" }),
    ])
      .then(([metadata, response]) => {
        if (!active) {
          return;
        }
        if (categoryIds.length === 0 && countryCode === null) {
          setHasAnyEvents(response.items.length > 0);
        }
        setMetadata(metadata);
        setState({ status: "ready", metadata, events: response.items });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ status: "error", message: errorMessage(error) });
        }
      });

    return () => {
      active = false;
    };
    // categoryKey stands in for categoryIds by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryKey, countryCode, attempt]);

  const summary = useMemo(
    () =>
      state.status === "ready"
        ? summarizeTrends(state.events, state.metadata.categories, applied, asOf)
        : null,
    [state, applied, asOf],
  );

  const countryLabel =
    applied.countryCode === null
      ? "All event countries"
      : (metadata?.countries.find((c) => c.code === applied.countryCode)?.name ??
        applied.countryCode);

  return (
    <main id="main-content" className="page-shell page-section space-y-6">
      <header className="max-w-3xl space-y-2">
        <p className="eyebrow">Trends</p>
        <h1 className="display-heading text-3xl sm:text-4xl">Trends</h1>
        <p className="text-muted-foreground">
          These charts show trends in records published in this atlas, not
          estimates of real-world incidence. Counts reflect documentation and
          reporting coverage as well as changes in events.
        </p>
      </header>

      {metadata ? (
        <TrendsFilters
          draft={draft}
          onDraftChange={setDraft}
          onApply={() => setApplied({ ...draft, categoryIds: [...draft.categoryIds] })}
          onClear={() => {
            setDraft({ ...DEFAULT_TREND_FILTERS, categoryIds: [] });
            setApplied({ ...DEFAULT_TREND_FILTERS, categoryIds: [] });
          }}
          categories={metadata.categories}
          countries={metadata.countries}
        />
      ) : null}

      {state.status === "loading" ? (
        <LoadingPanel message="Loading trends…" />
      ) : state.status === "error" ? (
        <ErrorPanel
          title="Trends could not be loaded"
          message={state.message}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : hasAnyEvents === false ? (
        <div className="panel text-sm text-muted-foreground">
          No published records exist yet, so there are no trends to show.
        </div>
      ) : summary ? (
        <>
          <p className="text-sm text-muted-foreground">
            {formatPeriod(summary.window.currentStart, summary.window.currentEndExclusive)}{" "}
            · Compared with{" "}
            {formatPeriod(summary.window.previousStart, summary.window.currentStart)} ·
            The current incomplete month is excluded.
          </p>

          {summary.uniqueEventCount === 0 ? (
            <div className="panel text-sm text-muted-foreground">
              No atlas records match these filters in this period. Zero records
              in the atlas does not mean zero harms occurred.
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <CategoryTrendChart
              categories={summary.categories}
              allCategoryIds={state.metadata.categories.map((c) => c.id)}
              months={summary.months}
              uniqueEventCount={summary.uniqueEventCount}
              periodLabel={formatPeriod(
                summary.window.currentStart,
                summary.window.currentEndExclusive,
              )}
            />
            <LargestChanges
              changes={summary.changes}
              countryLabel={countryLabel}
              currentPeriod={formatPeriod(
                summary.window.currentStart,
                summary.window.currentEndExclusive,
              )}
              previousPeriod={formatPeriod(
                summary.window.previousStart,
                summary.window.currentStart,
              )}
            />
          </div>

          <CountryTrendBars
            countries={summary.countries}
            countryTotal={summary.countryTotal}
            periodLabel={formatPeriod(
              summary.window.currentStart,
              summary.window.currentEndExclusive,
            )}
          />
        </>
      ) : null}

      <aside className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Methodology</p>
        <p className="mt-1">
          Each event is counted once, in the month of its start date. Periods
          use complete calendar months, and the comparison period has the same
          number of months immediately before. Events with several categories
          count in each, so category totals are not additive. All published
          records are included across every trust rating.
        </p>
      </aside>
    </main>
  );
}
