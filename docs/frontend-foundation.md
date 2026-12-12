# Frontend foundation

This document records the Step 1 shared frontend foundation for the Chains of Solidarity demo. It covers dependencies, routing, shared contracts, API access, UI primitives, visual tokens, and ownership boundaries. It does not implement the map, homepage composition, drawers, statistics, or submission form.

## Run and verify

```sh
cd frontend
npm install
npm run dev
```

Production verification:

```sh
cd frontend
npm run build
```

`npm run build` runs `tsc -b && vite build`. The foundation was verified with Node 18 and Vite 6.4.6. Vite remains on major version 6 for Node 18 compatibility, and `/api` continues to proxy to FastAPI at `http://127.0.0.1:8000` during development.

## Architecture and routes

`frontend/src/App.tsx` owns the single `BrowserRouter`, skip link, shared header, and these routes:

| Route | Page | Current state | Next owner |
| --- | --- | --- | --- |
| `/` | `src/pages/HomePage.tsx` | Compilable skeleton; no data requests | Homepage integrator after map and drawer work |
| `/submit` | `src/pages/SubmitReportPage.tsx` | Compilable skeleton; no form or data requests | Submission workstream |

`/?event=<event-id>` remains a homepage URL concern. The homepage integrator will derive the selected event only from that query parameter and implement the frozen history behavior. Filters remain local homepage state.

`src/components/layout/SiteHeader.tsx` provides Chains of Solidarity branding, a home link, and the Submit an event route link. It intentionally contains no actor, trends, methodology, or other excluded navigation.

### Ownership contracts

- The shared frontend owner owns `App.tsx`, `SiteHeader.tsx`, `src/lib/api.ts`, `src/types/events.ts`, `src/components/ui/`, `src/components/feedback/`, `src/index.css`, `tailwind.config.js`, and dependency lockfiles during Step 1.
- The map owner works in `src/components/map/` and owns map assets and interactions.
- The drawer/statistics owner works in `src/components/filters/` and `src/components/events/`.
- The submission owner replaces only the `SubmitReportPage.tsx` skeleton and adds submission-specific modules as needed.
- The homepage integrator replaces only the `HomePage.tsx` skeleton and composes the completed map, drawers, statistics, and URL state.
- Do not change shared API/type signatures in downstream workstreams. Resolve any required contract change centrally before parallel implementation continues.
- Do not add actor-specific UI, actor statistics, trends, standalone event pages, or correction-suggestion UI. The SVG references were used only for visual tokens.

## Shared TypeScript contracts

Import all resource and filter types from `@/types/events`:

```ts
import type {
  Category,
  CountryOption,
  CreateEventRequest,
  EventDetail,
  EventListResponse,
  EventSource,
  EventStats,
  EventSummary,
  FilterState,
  MetadataResponse,
  SourceStance,
  SourceTypeOption,
  TrustRating,
} from "@/types/events";
```

The file exports:

- `FilterState` with exactly `categoryIds: string[]`, `countryCode: string | null`, and `query: string`.
- `TrustRating`: `"verified" | "corroborated" | "reported" | "disputed"`.
- `SourceStance`: `"supports" | "disputes"`.
- `Category`, `CountryOption`, and `SourceTypeOption` reference options.
- `MetadataResponse` with `categories`, `countries`, and `source_types` arrays.
- `EventSummary`, `EventSource`, and `EventDetail`, matching the frozen API resource field names and nullability.
- `EventStats` with only `event_count`, `country_count`, and `source_count`; there is no actor count.
- `EventListResponse` with `items: EventSummary[]` and `stats: EventStats`.
- `CreateEventRequest`, including its nested source request objects and optional/nullable fields.

For a source request type in the form, use `CreateEventRequest["sources"][number]` rather than introducing a divergent request shape. Dates remain ISO `YYYY-MM-DD` strings, timestamps remain UTC ISO strings, and country codes remain uppercase ISO alpha-2 strings. The server controls IDs, status, timestamps, and counts.

## Typed API client

Import API functions and errors from `@/lib/api`:

```ts
import {
  ApiError,
  createEvent,
  getEvent,
  getEvents,
  getMetadata,
  type ValidationIssue,
} from "@/lib/api";
```

Frozen function signatures:

```ts
getMetadata(): Promise<MetadataResponse>
getEvents(filters: FilterState): Promise<EventListResponse>
getEvent(id: string): Promise<EventDetail>
createEvent(input: CreateEventRequest): Promise<EventDetail>
```

Behavior:

- All requests use relative `/api` paths; no API key or runtime API origin configuration is needed for the local demo.
- `getEvents` repeats `category` for every selected category, adds `country` when selected, and adds a trimmed nonempty `q` when present.
- `getEvent` URI-encodes the ID path segment.
- `createEvent` sends a JSON `POST` body.
- Non-success responses throw `ApiError`. It exposes `status: number`, `issues: ValidationIssue[]`, the original FastAPI `detail`, and a readable `message`.
- FastAPI validation details are retained in `issues`. Each issue has `loc: (string | number)[]`, `msg`, and `type`, plus optional FastAPI `input`, `ctx`, and `url` fields. Nested source locations can therefore be mapped by source row index.
- Network failures and invalid/empty successful JSON responses also throw `ApiError`. Network failures use `status: 0`; HTTP and response-format failures use the actual response status.
- The client functions intentionally have no signal/options parameter. Homepage list/detail effects should use request sequence guards (or another owner-local stale-response guard) so older responses cannot overwrite newer state without changing these shared signatures.

Typical error handling:

```ts
try {
  await getMetadata();
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.issues);
  }
}
```

## UI primitives

The shadcn-style primitives live under `@/components/ui/` and use the existing `cn` utility. Inputs are ref-forwarding and controlled-form-friendly.

| Module | Exports |
| --- | --- |
| `button` (pre-existing) | `Button`, `buttonVariants`, `ButtonProps` |
| `sheet` | `Sheet`, `SheetPortal`, `SheetOverlay`, `SheetTrigger`, `SheetClose`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription` |
| `input` | `Input` |
| `textarea` | `Textarea` |
| `select` | `Select`, `SelectGroup`, `SelectValue`, `SelectTrigger`, `SelectContent`, `SelectLabel`, `SelectItem`, `SelectSeparator`, `SelectScrollUpButton`, `SelectScrollDownButton` |
| `checkbox` | `Checkbox` |
| `label` | `Label` |
| `badge` | `Badge`, `badgeVariants`, `BadgeProps` |
| `alert` | `Alert`, `AlertTitle`, `AlertDescription` |

Use native `value`/`onChange` with `Input` and `Textarea`, `checked`/`onCheckedChange` with `Checkbox`, `value`/`onValueChange` with `Select`, and `open`/`onOpenChange` with `Sheet`. Associate every control with a `Label` or an accessible name. Radix supplies keyboard, Escape, and focus management for Select and Sheet. Sheet owners must still provide `SheetTitle` and, where useful, `SheetDescription`, and must add the frozen mobile width, `100dvh`, scrolling, and reachable-action classes in their own components.

Shared feedback components:

- `@/components/feedback/LoadingPanel` exports `LoadingPanel({ message?, className? })`. It provides a polite, atomic status region and a reduced-motion-aware spinner.
- `@/components/feedback/ErrorPanel` exports `ErrorPanel({ title?, message, onRetry?, retryLabel?, className? })`. It uses the destructive Alert, and its optional retry button is `type="button"` so it is safe inside forms.

## Visual tokens and shared styling

The SVG references inform only the following visual language:

| Token | Reference color | Use |
| --- | --- | --- |
| `background` / `card` | Warm off-white `#f7f5f0` | Page and panel surfaces |
| `foreground` | Soft black `#1c1c1a` | Primary text |
| `brand` | Deep green-black `#1f2a24` | Shared brand header |
| `primary` | Deep green `#2f5d50` | Actions, focus, emphasis |
| `secondary` / `accent` | Pale green `#e2ede7` | Selected and subtle emphasis states |
| `muted` | Pale neutral green `#eef0e9` | Quiet surfaces |
| `muted-foreground` | Warm gray `#6f6d66` | Secondary text |
| `destructive` | Muted red `#a63d2f` | Errors and destructive states |
| `border` | Warm gray `#e3e0d8` | Borders and separators |

The tokens are HSL CSS variables in `src/index.css` and are exposed through `tailwind.config.js`. `brand` and `brand-foreground` were added to the existing shadcn color set. The radius is `0.625rem`.

Typography uses a local-first Bricolage Grotesque stack, with IBM Plex Sans Arabic and system fallbacks; no font is fetched at runtime. Use `font-display` or `.display-heading` for headings and the default `font-sans` for body copy.

Reusable CSS classes in `src/index.css`:

- `.page-shell`: centered `max-w-7xl` container with responsive horizontal spacing.
- `.page-section`: responsive vertical page spacing.
- `.panel`: shared bordered surface and padding.
- `.loading-panel`: quiet loading surface; `LoadingPanel` adds the accessible status behavior.
- `.error-panel`: destructive border/surface treatment; `ErrorPanel` adds alert semantics.
- `.display-heading`: shared display typography.
- `.eyebrow`: compact uppercase section labeling.

The app also includes a keyboard-visible skip link, visible focus rings, reduced-motion handling for the loading spinner, and text/background combinations intended to remain legible without relying on color alone.

## Added dependencies

Runtime dependencies added in Step 1:

- `react-router-dom` `^6.30.6`
- `@radix-ui/react-dialog` `^1.3.4` for Sheet
- `@radix-ui/react-select` `^2.4.4`
- `@radix-ui/react-checkbox` `^1.4.4`
- `@radix-ui/react-label` `^2.1.20`

No form framework, data-fetching library, state library, runtime geography package, or additional component library was added.
