# Homepage drawers and statistics

Step 2C provides three controlled, API-independent components:

- `frontend/src/components/filters/FilterDrawer.tsx`
- `frontend/src/components/events/EventDrawer.tsx`
- `frontend/src/components/events/EventStats.tsx`

They use the shared Step 1 types, UI primitives, feedback panels, and visual tokens. They do not fetch data, read or write routes, or provide production fixtures. No synthetic records were added to the application, database, or seed data.

## FilterDrawer

```ts
import {
  FilterDrawer,
  type FilterDrawerProps,
  type FilterFacets,
} from "@/components/filters/FilterDrawer";
```

`FilterFacets` is the facet-only subset of the frozen `FilterState`:

```ts
type FilterFacets = {
  categoryIds: string[];
  countryCode: string | null;
};
```

### Props

| Prop | Type | Responsibility |
| --- | --- | --- |
| `open` | `boolean` | Controlled Sheet visibility. |
| `onOpenChange` | `(open: boolean) => void` | Receives Radix open, close, overlay, and Escape changes. |
| `appliedFacets` | `FilterFacets` | The currently committed category/country facets. A full `FilterState` value is structurally acceptable; its `query` is ignored. |
| `categories` | `Category[]` | Metadata options rendered as labeled checkboxes. |
| `countries` | `CountryOption[]` | Metadata options rendered in the country selector, preceded by `All countries`. |
| `onApply` | `(facets: FilterFacets) => void` | Receives a fresh copy of the draft facets when Apply is submitted. |

### Behavior

- Drafts are initialized from `appliedFacets` and copied again on every closed-to-open transition. Category arrays are copied rather than shared.
- Checkbox and country changes affect drafts only.
- **Clear** sets only the drafts to no categories and no country. It does not call `onApply`, close the Sheet, or change search.
- **Apply** calls `onApply` with only `categoryIds` and `countryCode`, then calls `onOpenChange(false)`.
- Closing without Apply leaves the parent's applied state untouched; unapplied drafts are replaced on the next opening.
- Search is deliberately absent from this component. The Homepage must preserve its separate `filters.query` when committing facets.

Typical Homepage wiring:

```tsx
<FilterDrawer
  open={filterDrawerOpen}
  onOpenChange={setFilterDrawerOpen}
  appliedFacets={appliedFilters}
  categories={metadata.categories}
  countries={metadata.countries}
  onApply={(facets) => {
    setAppliedFilters((current) => ({ ...current, ...facets }));
    closeSelectedEvent(); // Homepage behavior: applying facets closes event detail.
  }}
/>
```

The parent remains responsible for the single applied-filter effect that fetches the list. The drawer does not fetch on Apply.

## EventDrawer

```ts
import {
  EventDrawer,
  TRUST_RATING_DEFINITIONS,
  type EventDrawerProps,
} from "@/components/events/EventDrawer";
```

### Props

| Prop | Type | Responsibility |
| --- | --- | --- |
| `open` | `boolean` | Controlled right-side Sheet visibility. The Homepage derives this from `?event=<id>`. |
| `onOpenChange` | `(open: boolean) => void` | Receives Radix close, overlay, and Escape changes. |
| `event` | `EventDetail \| null` | Fully populated detail supplied by the parent. |
| `loading` | `boolean` | Displays the shared loading panel. |
| `error` | `string \| null` | Displays the shared dismissible-drawer error state; `null` means no error. |
| `onRetry` | `(() => void) \| undefined` | Optional parent-owned retry action for error/unavailable states. |

Rendering precedence is **loading**, then **error**, then **populated event**, then an unavailable fallback. The component never calls `getEvent` and has no selected-ID prop. The Homepage owns detail requests, stale-response guards, and clearing/replacing detail state when the selected ID changes.

When `onOpenChange(false)` is received, the Homepage should perform the frozen route behavior: replace history and remove only the `event` query parameter. The drawer itself does not manipulate history.

### Populated detail formatting

- ISO dates are formatted in UTC to avoid local-timezone date shifts. An end date equal to the start date is shown once; a different non-null end date produces a two-`time` range.
- Location is displayed as locality, optional region, and country name.
- Every category is rendered as a badge.
- The trust badge, exact published definition, and evidence rationale are all visible:
  - **Verified:** Two independent credible sources.
  - **Corroborated:** One institutional source or consistent primary accounts.
  - **Reported:** A single source, visibly flagged.
  - **Disputed:** Conflicting accounts.
- Every source citation includes source type, stance, publisher, title, publication date (or `Not provided`), and optional section/page.
- A source with a URL gets an external link with `target="_blank"` and `rel="noopener noreferrer"`. A URL-less source retains the complete citation and displays exactly `No public link`.
- The corrections section is omitted for an empty log. Existing corrections show their description and creation timestamp; there is no correction-editing UI.

## EventStats

```ts
import {
  EventStats,
  type EventStatsProps,
} from "@/components/events/EventStats";
```

Props are `stats: EventStats` and optional `className: string`. Pass the filtered `stats` returned with the event list. The component renders exactly these three statistic labels:

1. `Documented events`
2. `Countries with documented harms`
3. `Attached sources`

There is no actor count or actor-specific UI. `className` can add Homepage layout spacing to the outer section.

## Accessibility and mobile layout

- Both Sheets have a visible `SheetTitle` and `SheetDescription` for Radix's accessible dialog naming.
- Radix owns Escape handling, modal focus containment, and focus restoration. The shared Sheet close button retains its screen-reader label.
- Filter controls have associated labels, categories are grouped in a `fieldset`, and Apply is a submit button for keyboard form completion.
- External source links have source-specific accessible names and announce the new tab.
- Loading and error states use the shared polite-status and alert primitives.
- The filter Sheet is nearly full-width on small screens (`calc(100% - 1rem)`) and the event Sheet is full-width. Both use `100dvh`, a fixed header, a `min-h-0` scrollable body, and reachable filter actions outside the scroll area. Wider layouts cap the filter/event widths at `md`/`xl` respectively.

## Verification

A focused strict TypeScript check using the shared `tsconfig.app.json` options and only the three Step 2C entry files completed with **exit code 0 and no diagnostics**. The temporary configuration was outside the repository; imported shared types and primitives were checked normally.

Final full command:

```sh
cd frontend && npm run build
```

Result: **passed**. This ran `tsc -b && vite build`; Vite 6.4.6 transformed 1,674 modules and completed in 3.00 seconds. Output assets were `dist/index.html` (0.55 kB), `dist/assets/index-CbWOktmx.css` (28.69 kB), and `dist/assets/index-BN16w2yS.js` (327.91 kB).

During implementation, the first typecheck identified one unused `cn` import in `EventStats.tsx`; it was removed. Interim combined builds also encountered concurrent map/submission work, which those owners resolved before the final successful build. No Step 2C diagnostics remain.

No heavy test stack or test script was added. No routes, shared API/types/primitives, package files, map/submission files, Homepage files, backend files, or database fixtures were changed by this workstream.
