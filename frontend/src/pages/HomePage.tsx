import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { ErrorPanel } from "@/components/feedback/ErrorPanel";
import { LoadingPanel } from "@/components/feedback/LoadingPanel";
import { EventDrawer } from "@/components/events/EventDrawer";
import { EventStats } from "@/components/events/EventStats";
import {
  FilterDrawer,
  type FilterFacets,
} from "@/components/filters/FilterDrawer";
import { EventMap } from "@/components/map/EventMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, getEvent, getEvents, getMetadata } from "@/lib/api";
import type {
  EventDetail,
  EventListResponse,
  FilterState,
  MetadataResponse,
} from "@/types/events";

const EMPTY_EVENT_LIST: EventListResponse = {
  items: [],
  stats: { event_count: 0, country_count: 0, source_count: 0 },
};

type RequestStatus = "loading" | "ready" | "error";

type DetailRequestState = {
  id: string | null;
  status: "idle" | RequestStatus;
  event: EventDetail | null;
  error: string | null;
};

const IDLE_DETAIL_STATE: DetailRequestState = {
  id: null,
  status: "idle",
  event: null,
  error: null,
};

function createEmptyFilters(): FilterState {
  return { categoryIds: [], countryCode: null, query: "" };
}

function copyFilters(filters: FilterState): FilterState {
  return {
    categoryIds: [...filters.categoryIds],
    countryCode: filters.countryCode,
    query: filters.query,
  };
}

function sameCategoryIds(left: string[], right: string[]) {
  return (
    left.length === right.length &&
    left.every((categoryId) => right.includes(categoryId))
  );
}

function hasActiveFilters(filters: FilterState) {
  return (
    filters.categoryIds.length > 0 ||
    filters.countryCode !== null ||
    filters.query !== ""
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred. Please try again.";
}

function detailErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 404) {
    return "This event could not be found or is not published. You can close this drawer or try the request again.";
  }
  return errorMessage(error);
}

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedEventId = searchParams.get("event") || null;

  const [appliedFilters, setAppliedFilters] =
    useState<FilterState>(createEmptyFilters);
  const [searchDraft, setSearchDraft] = useState("");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [metadataStatus, setMetadataStatus] =
    useState<RequestStatus>("loading");
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataAttempt, setMetadataAttempt] = useState(0);

  const [eventList, setEventList] =
    useState<EventListResponse>(EMPTY_EVENT_LIST);
  const [eventListStatus, setEventListStatus] =
    useState<RequestStatus>("loading");
  const [eventListError, setEventListError] = useState<string | null>(null);

  const [detailState, setDetailState] =
    useState<DetailRequestState>(IDLE_DETAIL_STATE);
  const [detailAttempt, setDetailAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setMetadataStatus("loading");
    setMetadataError(null);

    getMetadata()
      .then((response) => {
        if (!active) {
          return;
        }
        setMetadata(response);
        setMetadataStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setMetadata(null);
        setMetadataError(errorMessage(error));
        setMetadataStatus("error");
      });

    return () => {
      active = false;
    };
  }, [metadataAttempt]);

  // This is the only event-list request path. Handlers only commit filters.
  useEffect(() => {
    let active = true;
    setEventList(EMPTY_EVENT_LIST);
    setEventListStatus("loading");
    setEventListError(null);

    getEvents(appliedFilters)
      .then((response) => {
        if (!active) {
          return;
        }
        setEventList(response);
        setEventListStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setEventList(EMPTY_EVENT_LIST);
        setEventListError(errorMessage(error));
        setEventListStatus("error");
      });

    return () => {
      active = false;
    };
  }, [appliedFilters]);

  // Detail loading is intentionally independent of the filtered event list.
  useEffect(() => {
    let active = true;

    if (selectedEventId === null) {
      setDetailState(IDLE_DETAIL_STATE);
      return () => {
        active = false;
      };
    }

    setDetailState({
      id: selectedEventId,
      status: "loading",
      event: null,
      error: null,
    });

    getEvent(selectedEventId)
      .then((response) => {
        if (!active) {
          return;
        }
        setDetailState({
          id: selectedEventId,
          status: "ready",
          event: response,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setDetailState({
          id: selectedEventId,
          status: "error",
          event: null,
          error: detailErrorMessage(error),
        });
      });

    return () => {
      active = false;
    };
  }, [selectedEventId, detailAttempt]);

  // Browser navigation can select an event while the filter sheet is open.
  useEffect(() => {
    if (selectedEventId !== null) {
      setFilterDrawerOpen(false);
    }
  }, [selectedEventId]);

  const closeSelectedEvent = useCallback(() => {
    if (!searchParams.has("event")) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("event");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const openEvent = useCallback(
    (eventId: string) => {
      setFilterDrawerOpen(false);
      if (eventId === selectedEventId) {
        return;
      }
      const next = new URLSearchParams(searchParams);
      next.set("event", eventId);
      setSearchParams(next, { replace: false });
    },
    [searchParams, selectedEventId, setSearchParams],
  );

  const handleFilterDrawerOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        closeSelectedEvent();
      }
      setFilterDrawerOpen(open);
    },
    [closeSelectedEvent],
  );

  const handleEventDrawerOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setFilterDrawerOpen(false);
      } else {
        closeSelectedEvent();
      }
    },
    [closeSelectedEvent],
  );

  const applyFacets = useCallback(
    (facets: FilterFacets) => {
      closeSelectedEvent();
      setAppliedFilters((current) => {
        if (
          current.countryCode === facets.countryCode &&
          sameCategoryIds(current.categoryIds, facets.categoryIds)
        ) {
          return current;
        }
        return {
          ...current,
          categoryIds: [...facets.categoryIds],
          countryCode: facets.countryCode,
        };
      });
    },
    [closeSelectedEvent],
  );

  const commitSearch = useCallback(
    (value: string) => {
      const query = value.trim();
      setSearchDraft(query);
      closeSelectedEvent();
      setAppliedFilters((current) =>
        current.query === query ? current : { ...current, query },
      );
    },
    [closeSelectedEvent],
  );

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    commitSearch(searchDraft);
  }

  function handleSearchDraftChange(value: string) {
    setSearchDraft(value);
    // Native search-clear buttons and manual deletion both commit an empty query.
    if (value === "" && appliedFilters.query !== "") {
      commitSearch("");
    }
  }

  const selectCountry = useCallback(
    (countryCode: string) => {
      if (countryCode === appliedFilters.countryCode) {
        return;
      }
      closeSelectedEvent();
      setAppliedFilters((current) =>
        current.countryCode === countryCode
          ? current
          : { ...current, countryCode },
      );
    },
    [appliedFilters.countryCode, closeSelectedEvent],
  );

  const clearAllFilters = useCallback(() => {
    setSearchDraft("");
    setFilterDrawerOpen(false);
    closeSelectedEvent();
    setAppliedFilters((current) =>
      hasActiveFilters(current) ? createEmptyFilters() : current,
    );
  }, [closeSelectedEvent]);

  const retryEventList = useCallback(() => {
    // A fresh equal-value snapshot re-runs the sole applied-filter effect.
    setAppliedFilters((current) => copyFilters(current));
  }, []);

  const retryDetail = useCallback(() => {
    if (selectedEventId !== null) {
      setDetailAttempt((attempt) => attempt + 1);
    }
  }, [selectedEventId]);

  const filterCount =
    appliedFilters.categoryIds.length +
    (appliedFilters.countryCode === null ? 0 : 1);
  const filtersActive = hasActiveFilters(appliedFilters);
  const selectedCountryName = appliedFilters.countryCode
    ? (metadata?.countries.find(
        (country) => country.code === appliedFilters.countryCode,
      )?.name ?? appliedFilters.countryCode)
    : null;

  const detailMatchesSelection =
    selectedEventId !== null && detailState.id === selectedEventId;
  const selectedEvent =
    detailMatchesSelection && detailState.status === "ready"
      ? detailState.event
      : null;
  const detailLoading =
    selectedEventId !== null &&
    (!detailMatchesSelection || detailState.status === "loading");
  const detailError =
    detailMatchesSelection && detailState.status === "error"
      ? detailState.error
      : null;
  const eventDrawerOpen =
    selectedEventId !== null && !filterDrawerOpen;

  const focusTarget = useMemo(
    () =>
      selectedEvent
        ? {
            key: selectedEvent.id,
            longitude: selectedEvent.longitude,
            latitude: selectedEvent.latitude,
          }
        : null,
    [selectedEvent],
  );

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative h-[calc(100dvh-4rem)] overflow-hidden outline-none"
    >
      <div
        className="absolute inset-0 [&_.maplibregl-ctrl-top-right]:top-auto [&_.maplibregl-ctrl-top-right]:bottom-12"
        aria-busy={eventListStatus === "loading"}
      >
        <EventMap
          events={eventList.items}
          selectedEventId={selectedEventId}
          selectedCountryCode={appliedFilters.countryCode}
          focusTarget={focusTarget}
          onEventSelect={openEvent}
          onCountrySelect={selectCountry}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3 sm:p-5 lg:p-6">
        <div className="pointer-events-auto mx-auto max-h-[calc(100dvh-11rem)] w-full max-w-7xl overflow-y-auto overscroll-contain">
          <section
            className="rounded-lg border bg-background/95 p-4 shadow-lg backdrop-blur-sm sm:p-5"
            aria-labelledby="homepage-title"
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div className="min-w-0 max-w-2xl">
                <p className="eyebrow">One verified, visual, queryable record</p>
                <h1
                  id="homepage-title"
                  className="display-heading mt-2 text-balance text-2xl sm:text-3xl"
                >
                  Evidence, placed on the map.
                </h1>
                <p className="mt-2 hidden max-w-xl text-sm leading-6 text-muted-foreground sm:block">
                  Explore documented events, inspect their sources, and filter
                  the local record by category, country, or search text.
                </p>
              </div>

              <div className="flex min-w-0 flex-col gap-2 sm:flex-row xl:max-w-2xl xl:flex-1">
                <form
                  role="search"
                  className="flex min-w-0 flex-1 gap-2"
                  onSubmit={handleSearchSubmit}
                >
                  <div className="relative min-w-0 flex-1">
                    <Label htmlFor="event-search" className="sr-only">
                      Search documented events
                    </Label>
                    <Input
                      id="event-search"
                      type="search"
                      value={searchDraft}
                      onChange={(event) =>
                        handleSearchDraftChange(event.target.value)
                      }
                      placeholder="Search title, locality, region, or country"
                      autoComplete="off"
                      className="bg-background pr-10"
                    />
                    {searchDraft !== "" || appliedFilters.query !== "" ? (
                      <button
                        type="button"
                        className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => commitSearch("")}
                        aria-label="Clear search"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <Button type="submit" className="shrink-0">
                    <Search aria-hidden="true" />
                    Search
                  </Button>
                </form>

                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 bg-background"
                  onClick={() => handleFilterDrawerOpenChange(true)}
                  disabled={metadataStatus !== "ready"}
                  aria-haspopup="dialog"
                  aria-expanded={filterDrawerOpen}
                  aria-label={`Open filters, ${filterCount} applied`}
                >
                  <SlidersHorizontal aria-hidden="true" />
                  Filters
                  {filterCount > 0 ? (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                      {filterCount}
                      <span className="sr-only"> applied</span>
                    </span>
                  ) : null}
                </Button>
              </div>
            </div>

            {filtersActive ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                {filterCount > 0 ? (
                  <span>
                    {filterCount} category/country{" "}
                    {filterCount === 1 ? "filter" : "filters"} applied
                  </span>
                ) : null}
                {selectedCountryName ? (
                  <span className="rounded-full bg-secondary px-2.5 py-1 font-medium text-secondary-foreground">
                    {selectedCountryName}
                  </span>
                ) : null}
                {appliedFilters.query !== "" ? (
                  <span className="max-w-full break-words rounded-full bg-muted px-2.5 py-1 font-medium text-foreground">
                    Search: “{appliedFilters.query}”
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          <EventStats
            stats={eventList.stats}
            className="mt-3 [&_dd]:text-2xl [&_dl]:grid-cols-3 [&_dl]:gap-2 [&_dt]:text-xs [&_div]:p-3 sm:[&_dd]:text-3xl sm:[&_dt]:text-sm sm:[&_div]:p-4"
          />

          <div className="mt-3 space-y-3">
            {metadataStatus === "loading" ? (
              <LoadingPanel message="Loading filter options…" />
            ) : null}

            {metadataStatus === "error" ? (
              <ErrorPanel
                title="Could not load filter options"
                message={
                  metadataError ??
                  "Filter reference data is unavailable. Please try again."
                }
                onRetry={() =>
                  setMetadataAttempt((attempt) => attempt + 1)
                }
                retryLabel="Retry loading filters"
              />
            ) : null}

            {eventListStatus === "loading" ? (
              <LoadingPanel message="Loading documented events…" />
            ) : null}

            {eventListStatus === "error" ? (
              <ErrorPanel
                title="Could not load documented events"
                message={
                  eventListError ??
                  "The local event record is unavailable. Please try again."
                }
                onRetry={retryEventList}
                retryLabel="Retry loading events"
              />
            ) : null}

            {eventListStatus === "ready" && eventList.items.length === 0 ? (
              <section
                className="panel bg-background/95"
                aria-labelledby="empty-record-title"
              >
                <h2 id="empty-record-title" className="text-lg font-semibold">
                  {filtersActive
                    ? "No documented events match these filters"
                    : "No documented events in this local dataset yet"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {filtersActive
                    ? "No records in this local dataset match the current category, country, or search filters. This does not mean no harms occurred. Try broadening the filters or clearing the search."
                    : "The local record is empty. Zero records here does not mean zero harms occurred. Submit a source-backed report to begin building the documented record."}
                </p>
                {filtersActive ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={clearAllFilters}
                  >
                    Clear filters and search
                  </Button>
                ) : (
                  <Button asChild className="mt-4">
                    <Link to="/submit">Submit an event</Link>
                  </Button>
                )}
              </section>
            ) : null}
          </div>
        </div>
      </div>

      <FilterDrawer
        open={filterDrawerOpen}
        onOpenChange={handleFilterDrawerOpenChange}
        appliedFacets={appliedFilters}
        categories={metadata?.categories ?? []}
        countries={metadata?.countries ?? []}
        onApply={applyFacets}
      />

      <EventDrawer
        open={eventDrawerOpen}
        onOpenChange={handleEventDrawerOpenChange}
        event={selectedEvent}
        loading={detailLoading}
        error={detailError}
        onRetry={selectedEventId !== null ? retryDetail : undefined}
      />
    </main>
  );
}
