import { useId, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_TREND_FILTERS,
  type TrendFilterState,
  type TrendRangeMonths,
} from "@/components/trends/trendData";
import { cn } from "@/lib/utils";
import type { Category, CountryOption } from "@/types/events";

type TrendsFiltersProps = {
  draft: TrendFilterState;
  onDraftChange: (draft: TrendFilterState) => void;
  onApply: () => void;
  categories: Category[];
  countries: CountryOption[];
};

const ALL_COUNTRIES = "all-countries";

export function TrendsFilters({
  draft,
  onDraftChange,
  onApply,
  categories,
  countries,
}: TrendsFiltersProps) {
  const idPrefix = useId();

  function toggleCategory(categoryId: string) {
    const categoryIds = draft.categoryIds.includes(categoryId)
      ? draft.categoryIds.filter((id) => id !== categoryId)
      : [...draft.categoryIds, categoryId];
    onDraftChange({ ...draft, categoryIds });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className="panel space-y-4" onSubmit={handleSubmit} aria-label="Trend filters">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          Categories{" "}
          <span className="font-normal text-muted-foreground">
            ({draft.categoryIds.length === 0 ? "all" : `${draft.categoryIds.length} selected`})
          </span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const selected = draft.categoryIds.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleCategory(category.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted",
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:w-56">
          <Label htmlFor={`${idPrefix}-country`}>Event country</Label>
          <Select
            value={draft.countryCode ?? ALL_COUNTRIES}
            onValueChange={(value) =>
              onDraftChange({
                ...draft,
                countryCode: value === ALL_COUNTRIES ? null : value,
              })
            }
          >
            <SelectTrigger id={`${idPrefix}-country`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_COUNTRIES}>All event countries</SelectItem>
              {countries.map((country) => (
                <SelectItem key={country.code} value={country.code}>
                  {country.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full space-y-1.5 sm:w-48">
          <Label htmlFor={`${idPrefix}-range`}>Time range</Label>
          <Select
            value={String(draft.rangeMonths)}
            onValueChange={(value) =>
              onDraftChange({
                ...draft,
                rangeMonths: Number(value) as TrendRangeMonths,
              })
            }
          >
            <SelectTrigger id={`${idPrefix}-range`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="12">Last 12 months</SelectItem>
              <SelectItem value="36">Last 3 years</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onDraftChange({ ...DEFAULT_TREND_FILTERS, categoryIds: [] })}
          >
            Clear
          </Button>
          <Button type="submit">Apply</Button>
        </div>
      </div>
    </form>
  );
}
