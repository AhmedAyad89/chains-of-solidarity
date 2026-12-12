import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  Category,
  CountryOption,
  FilterState,
} from "@/types/events";

export type FilterFacets = Pick<
  FilterState,
  "categoryIds" | "countryCode"
>;

export type FilterDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appliedFacets: FilterFacets;
  categories: Category[];
  countries: CountryOption[];
  onApply: (facets: FilterFacets) => void;
};

const ALL_COUNTRIES = "all-countries";

function copyFacets(facets: FilterFacets): FilterFacets {
  return {
    categoryIds: [...facets.categoryIds],
    countryCode: facets.countryCode,
  };
}

export function FilterDrawer({
  open,
  onOpenChange,
  appliedFacets,
  categories,
  countries,
  onApply,
}: FilterDrawerProps) {
  const idPrefix = useId();
  const [draftFacets, setDraftFacets] = useState<FilterFacets>(() =>
    copyFacets(appliedFacets),
  );
  const wasOpen = useRef(open);

  useEffect(() => {
    if (open && !wasOpen.current) {
      setDraftFacets(copyFacets(appliedFacets));
    }
    wasOpen.current = open;
  }, [open, appliedFacets]);

  function handleCategoryChange(categoryId: string, checked: boolean) {
    setDraftFacets((current) => {
      const categoryIds = checked
        ? current.categoryIds.includes(categoryId)
          ? current.categoryIds
          : [...current.categoryIds, categoryId]
        : current.categoryIds.filter((id) => id !== categoryId);

      return { ...current, categoryIds };
    });
  }

  function handleClear() {
    setDraftFacets({ categoryIds: [], countryCode: null });
  }

  function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply(copyFacets(draftFacets));
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="flex h-[100dvh] w-[calc(100%_-_1rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:w-full sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b p-6 pr-14 text-left">
          <SheetTitle className="display-heading text-2xl">Filters</SheetTitle>
          <SheetDescription>
            Choose categories and a country, then apply the facets to the map.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={handleApply}
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
            <fieldset>
              <legend className="mb-3 text-sm font-semibold">Categories</legend>
              <div className="space-y-2">
                {categories.map((category) => {
                  const checkboxId = `${idPrefix}-category-${category.id}`;
                  return (
                    <div
                      key={category.id}
                      title={category.description}
                      className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-muted"
                    >
                      <Checkbox
                        id={checkboxId}
                        className="mt-0.5"
                        checked={draftFacets.categoryIds.includes(category.id)}
                        onCheckedChange={(checked) =>
                          handleCategoryChange(category.id, checked === true)
                        }
                      />
                      <Label
                        htmlFor={checkboxId}
                        className="cursor-pointer leading-5"
                      >
                        {category.label}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor={`${idPrefix}-country`}>Country</Label>
              <Select
                value={draftFacets.countryCode ?? ALL_COUNTRIES}
                onValueChange={(value) =>
                  setDraftFacets((current) => ({
                    ...current,
                    countryCode: value === ALL_COUNTRIES ? null : value,
                  }))
                }
              >
                <SelectTrigger id={`${idPrefix}-country`}>
                  <SelectValue placeholder="All countries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_COUNTRIES}>All countries</SelectItem>
                  {countries.map((country) => (
                    <SelectItem key={country.code} value={country.code}>
                      {country.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <SheetFooter className="shrink-0 flex-row gap-3 border-t p-4 sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={handleClear}
            >
              Clear
            </Button>
            <Button type="submit" className="flex-1">
              Apply
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
