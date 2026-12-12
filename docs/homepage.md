# Homepage composition

Step 3 is implemented in `frontend/src/pages/HomePage.tsx`. It composes the real typed API client, offline `EventMap`, `FilterDrawer`, `EventDrawer`, and `EventStats` without fixture adapters or synthetic event records. The existing `SiteHeader` remains the primary **Submit an event** navigation; the genuinely empty local-dataset state also provides a working submit link.

## State ownership

The homepage owns:

- `appliedFilters: FilterState`, containing committed `categoryIds`, `countryCode`, and trimmed `query`. It is local React state and is never serialized into the URL.
- `searchDraft`, the controlled search-input value. Enter, the Search button, or the explicit clear button commits a trimmed value. Deleting an active search to an empty input also commits `""`; a whitespace-only submission does the same.
- `filterDrawerOpen`, which controls the left filter Sheet.
- Metadata, filtered-list, and selected-detail request states, including their independent loading/error states and retry attempts.

`FilterDrawer` continues to own its facet drafts. Every closed-to-open transition copies `appliedFacets`; Clear changes only those drafts, and Apply is the only path that commits them. Homepage facet commits preserve `appliedFilters.query`, search commits preserve category/country facets, and map-country commits preserve both categories and query.

The filter count is exactly:

```text
selected category count + (one selected country ? 1 : 0)
```

The active search is displayed separately from that count. Selecting the already-selected map country returns before changing state, closing detail, or requesting data. Applying unchanged facets or submitting an unchanged query can close selected detail but returns the existing applied-filter object, so it does not trigger another list request. The no-results **Clear filters and search** action is functional and resets all three applied fields.

## URL and history behavior

`searchParams.get("event")` is the only source of the selected event ID. There is no second selected-ID state and no dependency on whether an event appears in the filtered list.

- Selecting a map event copies the current query parameters, sets `event`, and pushes a new history entry (`replace: false`). Reselecting the already-selected ID does not add a duplicate entry.
- Closing the event drawer copies the current query parameters, deletes only `event`, and replaces the current entry (`replace: true`). Other query parameters are retained.
- Applying facets, committing/clearing search, and selecting a different map country all use that same close behavior. They do not call the API directly.
- Opening filters also closes selected detail. The event Sheet is open only when an event ID exists and the filter Sheet is closed; browser navigation that introduces an event ID closes the filter Sheet. Thus only one drawer is open.
- Filters remain homepage-local and reset when the homepage unmounts. The `/submit` success link still enters through `/?event=<new-id>` as specified.

## Request sequencing and retries

### Metadata

One mount/retry effect calls `getMetadata()`. It exposes loading, error, and ready states and enables the filter button only when reference data is ready. Metadata failure does not prevent the independent event list and map from loading. Retry changes only `metadataAttempt`; an active flag prevents an obsolete response from updating a newer attempt or an unmounted page.

### Filtered event list

Exactly one effect calls `getEvents(appliedFilters)`, with `appliedFilters` as its only dependency. Every committed filter/search/country change starts by clearing prior items/statistics and enters a loading state, so old markers cannot be presented as results for new filters. Effect cleanup invalidates the prior request; stale fulfillment and rejection handlers check that guard before writing state.

The list-error retry creates a fresh, equal-value snapshot of the applied `FilterState`. That intentionally reruns the same sole applied-filter effect rather than introducing a second request callback or effect. Event handlers never call `getEvents` themselves. A failed list request has zeroed display statistics and no event markers rather than stale results.

### Selected event detail

A separate effect calls `getEvent(selectedEventId)` only for a nonempty `?event=<id>`. Its state is keyed by the requested ID. A selection mismatch is rendered as loading, preventing a previous event from flashing inside a newly selected drawer. Closing or changing selection invalidates the previous request through its cleanup guard. Retry increments `detailAttempt` and uses this same independent effect.

A 404 becomes a dismissible drawer error explaining that the event is unavailable or unpublished; other API/network failures use the shared client's message. Detail failures do not clear or reload the filtered list.

Once a matching detail is ready, `focusTarget` is memoized from that `EventDetail` with the stable key `selectedEvent.id` and its detail coordinates. `EventMap` owns queueing until MapLibre load and its once-per-key camera behavior. No summary-only coordinates are used for detail focus.

## Component wiring

- `EventMap` receives the filtered `items`, URL-derived selected ID, applied country code, detail-derived focus target, and the homepage's event/country callbacks. An empty `items` array produces no markers or clusters.
- `FilterDrawer` receives the controlled open state, applied facets, metadata categories/countries, and facet-only Apply callback.
- `EventDrawer` receives the URL-controlled open state, matching `EventDetail | null`, independent loading/error state, and detail retry callback.
- `EventStats` receives the filtered `stats` returned with the list response and renders only documented events, countries with documented harms, and attached sources.

The map remains full-size beneath a responsive, scrollable control/status overlay. The homepage `<main>` has `tabIndex={-1}` for the existing skip link and a fixed `100dvh`-minus-header height with clipped overflow. `/submit` retains normal document scrolling because no shared layout or global overflow rule was added. Map navigation is offset from the top overlay, and bottom space is reserved so MapLibre/Natural Earth attribution remains visible. Existing full-width mobile event Sheet and nearly full-width filter Sheet behavior is unchanged.

## Loading, errors, and zero records

Metadata, list, and detail states are independent and use the shared loading/error panels. Search and filter controls have accessible names; the search form supports keyboard submission, the filter trigger exposes its expanded state, and Sheets retain Radix focus/Escape behavior.

A successful empty list has two explicit presentations:

1. **No applied filters:** the local dataset has no documented events yet, statistics remain the API-provided zeros, and no markers are shown. The copy explicitly says zero local records does not mean zero harms occurred and offers the real submission route.
2. **Any applied category, country, or query:** the current filters have no matches. The copy does not claim the underlying dataset is nonempty and explicitly says this does not mean no harms occurred. A working clear-all action is provided.

No actor, trends, placeholder, or fabricated-event UI was added.

## Verification

Executed from `frontend/`:

```sh
npm run build
```

Final result: **passed**. This ran `tsc -b && vite build`; Vite 6.4.6 transformed 1,720 modules. Non-blocking Rollup chunk-size warnings remain for the existing large client/MapLibre bundles.

No new test stack was introduced and no browser/API integration flow was run; those remain Step 4 work. No backend files, shared API/types, map/drawer/submission internals, package files, root plan, or persistent database records were changed by this workstream.
