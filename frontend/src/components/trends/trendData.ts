import type { Category, EventSummary } from "@/types/events";

export type TrendRangeMonths = 12 | 36;

export type TrendFilterState = {
  categoryIds: string[]; // Empty means all categories.
  countryCode: string | null; // Null means all event countries.
  rangeMonths: TrendRangeMonths;
};

export const DEFAULT_TREND_FILTERS: TrendFilterState = {
  categoryIds: [],
  countryCode: null,
  rangeMonths: 36,
};

/** A calendar month as a UTC year and zero-based month index. */
export type YearMonth = { year: number; month: number };

export type TrendWindow = {
  previousStart: YearMonth;
  currentStart: YearMonth;
  currentEndExclusive: YearMonth;
  months: number;
};

export type MonthBucket = {
  key: string; // YYYY-MM
  label: string; // e.g. "Dec 2023"
  counts: Record<string, number>; // categoryId -> distinct events
};

export type CategoryChange = {
  categoryId: string;
  label: string;
  currentCount: number;
  previousCount: number;
  absoluteChange: number;
  percentageChange: number | null;
};

export type CountryCount = {
  countryCode: string;
  countryName: string;
  count: number;
};

export type TrendSummary = {
  window: TrendWindow;
  categories: Category[];
  months: MonthBucket[];
  uniqueEventCount: number;
  changes: CategoryChange[];
  countries: CountryCount[];
  countryTotal: number;
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function toIndex({ year, month }: YearMonth) {
  return year * 12 + month;
}

function fromIndex(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}

export function addMonths(value: YearMonth, delta: number): YearMonth {
  return fromIndex(toIndex(value) + delta);
}

/** Parse the YYYY-MM part of an ISO date string without local-time conversion. */
export function parseYearMonth(isoDate: string): YearMonth | null {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate);
  if (!match) {
    return null;
  }
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) {
    return null;
  }
  return { year: Number(match[1]), month };
}

export function formatYearMonth(value: YearMonth) {
  return `${MONTH_NAMES[value.month]} ${value.year}`;
}

function monthKey(value: YearMonth) {
  return `${value.year}-${String(value.month + 1).padStart(2, "0")}`;
}

/** Complete-month windows: the asOf month is excluded as incomplete. */
export function getTrendWindow(asOf: Date, months: TrendRangeMonths): TrendWindow {
  const currentEndExclusive = {
    year: asOf.getUTCFullYear(),
    month: asOf.getUTCMonth(),
  };
  return {
    currentEndExclusive,
    currentStart: addMonths(currentEndExclusive, -months),
    previousStart: addMonths(currentEndExclusive, -2 * months),
    months,
  };
}

/** Human-readable label, e.g. "Dec 2023–Nov 2026". */
export function formatPeriod(start: YearMonth, endExclusive: YearMonth) {
  return `${formatYearMonth(start)}–${formatYearMonth(addMonths(endExclusive, -1))}`;
}

export function summarizeTrends(
  events: EventSummary[],
  allCategories: Category[],
  filters: TrendFilterState,
  asOf: Date,
): TrendSummary {
  const window = getTrendWindow(asOf, filters.rangeMonths);
  const categories =
    filters.categoryIds.length === 0
      ? allCategories
      : allCategories.filter((category) =>
          filters.categoryIds.includes(category.id),
        );
  const displayedIds = new Set(categories.map((category) => category.id));

  const currentStart = toIndex(window.currentStart);
  const currentEnd = toIndex(window.currentEndExclusive);
  const previousStart = toIndex(window.previousStart);

  const months: MonthBucket[] = [];
  for (let index = currentStart; index < currentEnd; index += 1) {
    const value = fromIndex(index);
    months.push({
      key: monthKey(value),
      label: formatYearMonth(value),
      counts: Object.fromEntries(categories.map((c) => [c.id, 0])),
    });
  }

  const currentByCategory = new Map<string, Set<string>>();
  const previousByCategory = new Map<string, Set<string>>();
  const countryEvents = new Map<string, { name: string; ids: Set<string> }>();
  const currentUnique = new Set<string>();
  const seenMonthCategory = new Set<string>();

  for (const event of events) {
    const ym = parseYearMonth(event.occurred_start);
    if (!ym) {
      continue;
    }
    const index = toIndex(ym);
    const inCurrent = index >= currentStart && index < currentEnd;
    const inPrevious = index >= previousStart && index < currentStart;
    if (!inCurrent && !inPrevious) {
      continue;
    }

    const eventCategoryIds = new Set(
      event.categories.map((category) => category.id).filter((id) => displayedIds.has(id)),
    );
    const target = inCurrent ? currentByCategory : previousByCategory;
    for (const categoryId of eventCategoryIds) {
      if (!target.has(categoryId)) {
        target.set(categoryId, new Set());
      }
      target.get(categoryId)!.add(event.id);
    }

    if (!inCurrent) {
      continue;
    }

    currentUnique.add(event.id);
    const bucket = months[index - currentStart];
    for (const categoryId of eventCategoryIds) {
      const dedupeKey = `${bucket.key}|${categoryId}|${event.id}`;
      if (!seenMonthCategory.has(dedupeKey)) {
        seenMonthCategory.add(dedupeKey);
        bucket.counts[categoryId] += 1;
      }
    }

    const country = countryEvents.get(event.country_code) ?? {
      name: event.country_name,
      ids: new Set<string>(),
    };
    country.ids.add(event.id);
    countryEvents.set(event.country_code, country);
  }

  const changes: CategoryChange[] = categories
    .map((category, order) => {
      const currentCount = currentByCategory.get(category.id)?.size ?? 0;
      const previousCount = previousByCategory.get(category.id)?.size ?? 0;
      const absoluteChange = currentCount - previousCount;
      return {
        order,
        categoryId: category.id,
        label: category.label,
        currentCount,
        previousCount,
        absoluteChange,
        percentageChange:
          previousCount > 0 ? (absoluteChange / previousCount) * 100 : null,
      };
    })
    .filter((change) => change.absoluteChange !== 0)
    .sort(
      (a, b) =>
        Math.abs(b.absoluteChange) - Math.abs(a.absoluteChange) ||
        a.order - b.order,
    )
    .slice(0, 5)
    .map(({ order: _order, ...change }) => change);

  const allCountries: CountryCount[] = [...countryEvents.entries()]
    .map(([countryCode, { name, ids }]) => ({
      countryCode,
      countryName: name,
      count: ids.size,
    }))
    .sort(
      (a, b) => b.count - a.count || a.countryName.localeCompare(b.countryName),
    );

  return {
    window,
    categories,
    months,
    uniqueEventCount: currentUnique.size,
    changes,
    countries: allCountries.slice(0, 5),
    countryTotal: allCountries.length,
  };
}
