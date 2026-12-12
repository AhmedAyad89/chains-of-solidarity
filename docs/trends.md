# Trends screen refinement and implementation plan

## Status and scope

This is a follow-on slice to `plan.md`; it does not change the frozen contracts for the map and submission workstreams. Add one route, `/trends`, using the existing metadata and event-list APIs. No database migration, actor model, or new backend endpoint is needed for the initial small, unpaginated dataset.

The screen shows trends in **records published in this atlas**, not estimates of real-world incidence. Counts can reflect reporting and documentation coverage as well as changes in events.

## 1. Refine the mockup to match the data model

| Mockup element | Refined decision |
| --- | --- |
| `All categories` | Keep as a multi-select using the six metadata categories, including **Forced displacement**. Multiple selected categories use the existing OR filter semantics. |
| `All countries` | Keep as a single-select using `country_code` / `country_name`. This is the country where the documented event is located. |
| `All actors` | **Remove.** There are no actor fields or relationships in the current schema. Do not infer actors from titles or summaries. |
| `Last 3 years` | Keep, with a precise definition: the most recent 36 complete calendar months. Also offer `Last 12 months`. |
| `Apply` | Keep. Category, country, and time-range controls are drafts until Apply; all three panels use the same applied filters. |
| `Documented events over time, by category` | Keep as monthly category series. Display all six categories when none are selected, otherwise only the selected categories. |
| `Biggest changes` | Rename to **Largest changes** and compare the selected period with the immediately preceding period of the same number of complete months. Show counts as well as percentages. |
| `Corporate complicity — global` | Replace with the canonical label **Corporate/institutional complicity** and the explicit filter context, such as `All event countries`. Event country data cannot establish an actor's country or a separate `global` dimension. |
| `Compare any two actors, countries or categories` and comparison button | **Remove for this slice.** Category lines already provide a category comparison; two-country and actor comparison views are later enhancements. No placeholder button. |
| `Events by country` | Keep as a horizontal bar chart of distinct filtered events per event country. Show the top five, with counts and deterministic tie ordering. |
| Header actor search, Actors, and Methodology | **Do not add** until those features exist. Add only working Map and Trends navigation alongside Submit an event. |
| `[count]` and `[+/- %]` placeholders | Never ship placeholder or illustrative numbers. Every displayed value must be derived from the API response. |

Use the existing Chains of Solidarity branding and visual tokens. The PNG is a layout reference, not a source of data or feature requirements.

## 2. Filter and date contracts

```ts
type TrendRangeMonths = 12 | 36;

type TrendFilterState = {
  categoryIds: string[];       // Empty means all categories.
  countryCode: string | null;  // Null means all event countries.
  rangeMonths: TrendRangeMonths;
};
```

Defaults:

```ts
{
  categoryIds: [],
  countryCode: null,
  rangeMonths: 36,
}
```

Data loading:

- Fetch category/country options with `getMetadata()`.
- Fetch events with `getEvents({ categoryIds, countryCode, query: "" })` whenever applied category/country facets change. This preserves the API's existing OR-category and AND-country behavior.
- Apply the time window locally because `/api/events` intentionally has no date parameters. Both the current and comparison periods therefore come from one consistent response.
- Use only `items`; the response's `stats` include no date filter and must not be presented as time-filtered totals.
- Keep draft and applied filters separate. Apply commits all three controls; Clear resets drafts to the defaults without fetching until Apply.
- Use a request sequence guard or cancellation so an older response cannot replace a newer filtered result.

### Complete-month windows

Use date-only UTC arithmetic on `occurred_start`; do not parse ISO date strings as local timestamps.

For an `asOf` date and `N` equal to 12 or 36:

- `currentEndExclusive`: first day of the `asOf` calendar month.
- `currentStart`: `currentEndExclusive - N months`.
- `previousStart`: `currentEndExclusive - 2N months`.
- Current period: `currentStart <= occurred_start < currentEndExclusive`.
- Previous period: `previousStart <= occurred_start < currentStart`.

For example, any `asOf` in December 2026 with a 36-month range uses December 2023 through November 2026. December 2026 is excluded because it is incomplete. The previous period is December 2020 through November 2023.

Show the resolved period in the UI, for example:

> Dec 2023–Nov 2026 · Compared with Dec 2020–Nov 2023 · The current incomplete month is excluded.

This convention avoids a misleading month-to-date drop and gives both comparison periods the same number of months. Use an injectable `asOf` value in aggregation tests rather than reading the clock throughout components.

### Event dates and trust treatment

- Bucket each event once by `occurred_start`.
- Do not expand an event across its `occurred_end` range. The start date is the single, documented time-series convention for this slice.
- Include every published event returned by the API, across all existing trust ratings. Do not imply that a category total is a total of Verified events.
- `created_at`, `updated_at`, and source `publication_date` are not event occurrence dates and are not used for bucketing.

## 3. Aggregation rules

Keep aggregation in a pure module such as `components/trends/trendData.ts`, separate from rendering.

### Monthly category series

- Produce every calendar-month bucket in the current period, including zero-count months; do not connect only the months that happen to contain records.
- For each displayed category, count distinct event IDs having that category in that month.
- An event with several categories contributes once to each applicable category series, but never more than once to the same series.
- Category totals are therefore **not additive**: adding the six lines can exceed the number of unique events.
- Preserve metadata category order and labels. Use a stable color per category, with text labels and accessible numeric values rather than relying on color alone.

Suggested display note:

> Events are counted by start date. Multi-category events appear in each applicable category, so category totals should not be added together.

Include a visible unique-event total for the current filtered period so the non-additive category counts have a clear reference.

### Largest changes

Calculate one change per displayed category under the same country and category filters:

```ts
type CategoryChange = {
  categoryId: string;
  label: string;
  currentCount: number;
  previousCount: number;
  absoluteChange: number;       // currentCount - previousCount
  percentageChange: number | null;
};
```

- `percentageChange` is `(currentCount - previousCount) / previousCount * 100` when `previousCount > 0`; otherwise it is `null`.
- Rank by `abs(absoluteChange)` descending, then metadata category order. Show at most five rows with nonzero absolute changes.
- Display `previous → current`, a signed event-count change, and the percentage only when it is defined. Never render `Infinity%`, treat `0 → N` as an ordinary percentage, or call it a newly occurring harm.
- Use text such as `increase` / `decrease` in addition to arrows or color. Do not encode an increase in documented harms as a positive/green outcome.
- Label the country context explicitly: the selected canonical country name or `All event countries`.
- If all categories remain at zero change, show `No category count changed between these periods.`

### Events by country

- Count each distinct event once for its `country_code`, regardless of how many categories it has.
- Use canonical `country_name` values from the event response/metadata.
- Sort by count descending, then country name ascending; show the top five and label the panel `Top countries by documented events` when the list is truncated.
- Bars cover the current period only, not the previous comparison period.
- When a country filter is applied, showing only that country is correct; do not silently remove the country filter to make the chart look fuller.

## 4. Page composition and states

Suggested files:

```text
frontend/src/pages/TrendsPage.tsx
frontend/src/components/trends/TrendsFilters.tsx
frontend/src/components/trends/CategoryTrendChart.tsx
frontend/src/components/trends/LargestChanges.tsx
frontend/src/components/trends/CountryTrendBars.tsx
frontend/src/components/trends/trendData.ts
frontend/src/components/trends/trendData.test.ts
```

`TrendsPage` owns metadata, applied/draft filters, event loading, and derived aggregation. Child components receive typed data and no API fixtures.

Layout:

1. `Trends` heading and the documentation-coverage caveat.
2. Applied-filter toolbar: category multi-select, country select, range select, Clear, and Apply.
3. Two-column desktop area: monthly category chart and Largest changes; stack on mobile.
4. Full-width country bar chart.
5. A persistent compact methodology note covering start-date bucketing, complete months, and non-additive categories.

States:

- Metadata/event loading: one clear loading state, not invented zero values.
- Request failure: use `ErrorPanel` with retry and retain the last applied filters.
- Empty database: explain that no published records exist and show no fabricated lines, bars, percentages, or placeholder rows.
- No records in the selected period: distinguish this from an empty database and say that zero atlas records does not mean zero harms occurred.
- No changes: use the dedicated Largest changes empty message rather than filling the panel with zero-percent rows.
- Provide accessible chart summaries and a `View data` table/disclosure for monthly values and country counts. Tooltips alone are not an accessible substitute.
- Use responsive chart heights, legible labels, keyboard-operable controls, and reduced tick density on narrow screens.

## 5. Implementation sequence

1. **Route and navigation integration:** after the current shared-frontend workstream, add `/trends` in `App.tsx` and working Map/Trends links in `SiteHeader.tsx`. Add a React 18-compatible chart dependency such as Recharts only when implementing the charts; do not build a parallel charting system if the chosen library covers both line and bar charts.
2. **Pure aggregation:** implement window boundaries, zero-filled month buckets, distinct category/country counts, and change calculations without React. Test with synthetic fixtures explicitly marked illustrative and kept out of the database and production seed.
3. **Filters and panels:** build the three data displays and their loading, empty, error, and accessible-data states.
4. **Page composition:** connect the real API client, stale-response protection, resolved-period labels, and responsive layout. Remove all placeholders and disabled comparison/search controls.
5. **Verification:** run `npm run build` in `frontend/`; run `uv run pytest` in `backend/` as a regression check even though this slice does not change backend code. Finish with `just check` and a browser pass at desktop and mobile widths.

## 6. Acceptance checks

- All six canonical categories are available; Forced displacement is not omitted.
- No actor filter, actor comparison, actor search, or unsupported `global` label appears.
- A multi-category event appears once in each applicable category series and once in its country bar.
- Events outside the current complete-month window do not affect current counts; previous-period events affect only Largest changes.
- Current and previous periods have equal month counts, and the current incomplete month is excluded.
- Zero months remain visible, and a zero previous count never produces an infinite percentage.
- Country and category filters combine with the existing OR/AND semantics, and every panel uses the same applied time window.
- Empty data and no-match states are honest and contain no illustrative production numbers.
- Every value is derived from `EventSummary` fields already returned by `/api/events`.

## Later enhancements, not this slice

- Actor trends require an explicit public-role actor model and event–actor relationships; they must not be inferred from free text.
- Server-side aggregation becomes useful if the event list gains pagination or the dataset grows beyond the local demo.
- Custom date ranges, two-country comparison, trust-rating facets, and range-aware allocation of multi-day events need separate product decisions.
