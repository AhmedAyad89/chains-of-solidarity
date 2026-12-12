# Chains of Solidarity: Homepage and Submit Report Implementation Plan

## Implementation status

This section is updated between subagent handoffs. The frozen contracts in sections 4–6 remain authoritative.

| Step | Status | Implementation/tests | Independent review | Handoff notes |
| --- | --- | --- | --- | --- |
| Step 0 | Complete | Contracts frozen by plan. | N/A — contract freeze | Frozen contracts govern all workstreams. |
| Step 1 | Complete | Shared frontend foundation complete; `cd frontend && npm run build` passed on Node 18 (43 modules transformed). | Approved — no blockers | See `docs/frontend-foundation.md`; shared types, API client, router, and UI primitives are ready. Residual React Router 6 audit debt for trusted local networks, plus optional exact color and skip-link focus polish, are non-blocking. |
| Step 2A | Complete | Backend schema/API implementation complete; reviewer rerun `cd backend && uv run pytest`: 38 passed; temporary-database rollback, foreign-key, timestamp, search, sort, and detail probes passed. | Approved; no blockers | See `backend/README.md`: lifespan-initialized SQLite schema seeds only reference categories; health, metadata, event list/detail/create APIs, filtered statistics, validation, and transactional writes are implemented. Sources are reused only by exact nonempty URL match with stored metadata preserved; URL-less sources always create new records. Step 2B must generate the complete country reference from the shared bundled Natural Earth data while preserving PS as `Occupied Palestinian Territory`. Non-blocking: optional regression hardening remains for injected mid-transaction rollback, equal-date secondary sort/literal wildcard searches, and Verified-specific duplicate cases; these are not required for integration. |
| Step 2B | Complete | Reviewer `cd frontend && npm run build` passed; reviewer `cd backend && uv run pytest`: 38 passed; reviewer `python3 scripts/generate_country_reference.py --check` passed with 177 geometries, 175 unique selectable/backend country options, and exactly one valid PS Polygon named `Occupied Palestinian Territory`; standalone `EventMap` library build and event-conversion probe passed. | Approved; no blocking/high/medium defects | See `docs/map.md`. Handoff covers the frozen `EventMapProps`, stable detail-derived focus key, sized map container, and generated backend metadata. Optional non-blocking polish: the generator currently normalizes the PS name before validation, so `--check` can mask a wrong bundled display name; current artifacts are correct. Map interaction/focus browser tests remain for Step 3/4. |
| Step 2C | Complete | Implementation/tests complete: focused strict TypeScript check and `cd frontend && npm run build` passed; reviewer `cd frontend && npm run build` passed. | Approved; no blockers | See `docs/drawers.md`. `FilterDrawerProps` are `open`, `onOpenChange`, `appliedFacets`, `categories`, `countries`, and `onApply`; `EventDrawerProps` are `open`, `onOpenChange`, `event`, `loading`, `error`, and optional `onRetry`; `EventStatsProps` are `stats` and optional `className`. The Homepage owns applied facets plus separate search draft/query and `?event`-driven selection/detail/loading/error state, detail fetching/retry/stale-response guards, and history; it preserves `query` when applying facets. Optional future interaction/accessibility regression tests are non-blocking. Step 3 may compose once Step 2B is approved. |
| Step 2D | Complete | Implementation/tests complete; reviewer `cd frontend && npm run build` passed; focused esbuild+Node checks passed for validation/normalization, request mapping, source ordering/labels, and nested FastAPI errors. | Approved; no defects/blockers | See `docs/submit-report.md`. Controlled dynamic sources and success link `/?event=<id>` are implemented; a read-only check confirmed 0 persistent events/sources. Optional non-blocking test coverage remains for React lifecycle and trimming nonblank optional values; lifecycle/focus/success/reset behavior remains part of Step 4 browser/API integration. |
| Step 3 | Complete | Implementation/tests complete; reviewer `cd frontend && npm run build` passed with 1,720 modules transformed and only non-blocking chunk-size warnings. | Approved; no blockers/high/medium defects | See `docs/homepage.md`. The homepage uses the real typed API, URL/history-driven event selection, applied filters/search, stale-response guards, single-drawer behavior, detail-derived map focus, and responsive empty/error states. No persistent records were added; Step 4 browser/API integration remains. Optional later polish: keyboard parity, interaction regression coverage, and bundle optimization. |
| Step 4 | Complete; integration checks passed | `cd backend && uv run pytest`: 38 passed; `cd frontend && npm run build`: passed; `just check`: passed. Real Chrome flows passed for validation/rollback, synthetic submissions, persistence across restart, deep links/map focus, exact-URL source reuse/distinct counts, filtering/stats, and drawers/retries/unknown IDs. No unexpected console/network failures and no remote tile or citation requests. | Not run — stopped at user request | See `docs/integration.md` for the comprehensive integration report. The favicon fix added `frontend/public/favicon.svg` and its declaration in `frontend/index.html`, resolving the browser 404. Integration-owned servers are stopped, pre-existing servers were left untouched, and no commit was created. **Environment caveat:** default `backend/chains.db` was empty initially, but an unrelated non-synthetic record appeared concurrently. Integration did not create or modify it and left it untouched as potential user work. The default DB is therefore not empty and needs an owner decision before an empty-state demo. All integration-created records are explicitly synthetic and isolated in the temporary DB documented in `docs/integration.md`. |
| Step 5 | Pending | Not started. | Not run — stopped at user request | Starts after integration, but final independent review and manual acceptance remain pending because the user requested stop; do not start them without user direction. |

## 1. Goal

Deliver a small, reliable local-first vertical slice with two routes:

- `/`: interactive map homepage with a left filter drawer, right event drawer, search, and three statistics.
- `/submit`: source-required event report form that writes directly to SQLite and publishes immediately.

The repository currently contains a blank MapLibre foundation and a backend health endpoint, so this plan covers the complete working slice.

## 2. Agreed decisions

- Submissions publish immediately and appear on the map after creation.
- Events can have multiple categories.
- Trust ratings are selected by the data enterer and require an evidence rationale.
- The initial event database is empty; seed only reference data.
- Exclude every actor-specific feature for now: no actor count, navigation, pages, search, filtering, trends, detail sections, tables, API fields, relationships, fixtures, or placeholder controls. The `corporate_institutional_complicity` event category remains.
- Use a left drawer for filters and a right drawer for event details.
- Keep three homepage statistics: documented events, countries, and attached sources.
- Location fields are country code, country name, optional region, locality, latitude, and longitude.
- Do not add date precision or location precision.
- Reports by locals and local news citations are first-class source types. Source URLs are optional so unpublished local reports can be cited; every source still requires a publisher/source name and title.
- Keep the implementation simple: standard-library `sqlite3`, controlled React forms, no ORM, and no form framework unless a concrete need emerges.
- Initialize the SQLite schema once during FastAPI lifespan startup. Tests use isolated temporary databases and enter the application lifespan.
- Reuse sources only by an exact nonempty URL match. URL-less sources always create new source records. When an existing URL is reused, the existing source metadata wins; do not update it in this slice.

## 3. Non-goals for this slice

- All actor-specific functionality and data modeling, including actors involved, actor search/filtering, and actor trends
- Authentication and moderation
- File uploads
- Date or location precision
- Standalone event-report pages
- Trends and actor pages
- Correction-editing UI
- Pagination for the initial small local dataset

## 4. Shared contracts

Freeze these contracts before parallel implementation.

### 4.1 Category IDs

```text
land_confiscation
settler_state_violence
demolitions
forced_displacement
tourism_normalization
corporate_institutional_complicity
```

### 4.2 Trust ratings

```text
verified
corroborated
reported
disputed
```

### 4.3 Source types

Put local evidence first in the submission form.

```text
local_report          Report by locals
local_news            Local news citation
international_court   International court finding
un_body               UN body
human_rights_org      Human-rights organization
journalism            Other journalism
primary_document      Primary document
other                 Other source
```

### 4.4 Source stance

```text
supports
disputes
```

### 4.5 General formats

- Dates: ISO `YYYY-MM-DD` strings.
- Timestamps: UTC ISO strings.
- Country codes: uppercase ISO 3166-1 alpha-2 codes.
- Server controls IDs, status, timestamps, and counts.

### 4.6 Frontend filter and route contracts

```ts
type FilterState = {
  categoryIds: string[];
  countryCode: string | null;
  query: string;
};
```

Routes:

```text
/                       Homepage
/?event=<event-id>      Homepage with selected event drawer
/submit                 Submit event report
```

Behavior:

- Selecting an event adds `?event=<id>`.
- Closing the event drawer removes only that parameter.
- Filters remain local homepage state in this version.
- Successful submission stays on `/submit` until `View on map` is activated, then links to `/?event=<new-id>` and camera-focuses the new event once its detail and map are ready.
- Filter count equals selected categories plus the selected country; search is displayed separately.
- The filter drawer copies applied facets into drafts when opened. Clear resets only draft facets; Apply commits category/country facets, preserves search, and closes the drawer.
- Search has separate input state and commits its trimmed query on Enter or its submit button. Clearing an active search commits an empty query. Search preserves category/country facets.
- Clicking a selectable map country immediately applies that country while preserving categories and search. Clicking the already-selected country is a no-op.
- Applying facets, search, or a map-country filter closes any selected event drawer. Only the applied-filter effect fetches events; event handlers do not also fetch.
- Selected event ID comes only from `?event=<id>`. Opening an event pushes history; closing it replaces history and removes only `event`. Detail loading is independent of the filtered list, and unknown IDs show a dismissible drawer error.
- Use request cancellation or sequence guards so stale list/detail responses cannot overwrite newer state.

### 4.7 API resource types

```ts
type Category = {
  id: string;
  label: string;
};

type CountryOption = {
  code: string;
  name: string;
};

type EventSummary = {
  id: string;
  title: string;
  occurred_start: string;
  occurred_end: string | null;
  country_code: string;
  country_name: string;
  region: string | null;
  locality: string;
  latitude: number;
  longitude: number;
  categories: Category[];
  trust_rating: "verified" | "corroborated" | "reported" | "disputed";
  source_count: number;
};

type EventSource = {
  id: string;
  publisher: string;
  title: string;
  url: string | null;
  publication_date: string | null;
  source_type: string;
  section: string | null;
  stance: "supports" | "disputes";
};

type EventDetail = EventSummary & {
  summary: string;
  trust_rationale: string;
  status: "published";
  sources: EventSource[];
  corrections: {
    id: string;
    description: string;
    created_at: string;
  }[];
  created_at: string;
  updated_at: string;
};

type CreateEventRequest = {
  title: string;
  summary: string;
  occurred_start: string;
  occurred_end?: string | null;
  country_code: string;
  country_name: string;
  region?: string | null;
  locality: string;
  latitude: number;
  longitude: number;
  category_ids: string[];
  trust_rating: "verified" | "corroborated" | "reported" | "disputed";
  trust_rationale: string;
  sources: {
    publisher: string;
    title: string;
    url?: string | null;
    publication_date?: string | null;
    source_type: string;
    section?: string | null;
    stance: "supports" | "disputes";
  }[];
};
```

## 5. API contracts

### `GET /api/metadata`

Returns reference data for filters and the submission form:

```json
{
  "categories": [{ "id": "demolitions", "label": "Demolitions" }],
  "countries": [{ "code": "PS", "name": "Occupied Palestinian Territory" }],
  "source_types": [{ "id": "local_news", "label": "Local news citation" }]
}
```

### `GET /api/events`

Query parameters:

```text
category=<id>        Repeatable; OR across categories
country=<code>       Optional; AND with categories
q=<search text>      Optional; AND with other filters
```

Search covers title, locality, region, and country name.

Only published events are returned. Sort by `occurred_start` descending, then `created_at` descending.

Response:

```json
{
  "items": [],
  "stats": {
    "event_count": 0,
    "country_count": 0,
    "source_count": 0
  }
}
```

Statistics reflect the same filters:

- `event_count`: filtered events.
- `country_count`: distinct country codes among filtered events.
- `source_count`: distinct sources attached to filtered events.
- No `actor_count`.

### `GET /api/events/{id}`

Returns one `EventDetail`. Unknown or unpublished IDs return `404`.

### `POST /api/events`

Accepts `CreateEventRequest` and returns `201 Created` with the created `EventDetail`.

Validation:

- Nonempty event title, summary, locality, country name, and trust rationale.
- Country code must be an uppercase alpha-2 code present in metadata, and country name must match that canonical option.
- Nonempty publisher/source name and title for every source.
- At least one valid category; reject duplicate category IDs.
- At least one source. Reject duplicate nonempty URLs and identical URL-less citations within one request.
- URLs are optional. Normalize blank URLs to `null`; when supplied, allow HTTP/HTTPS only.
- Latitude from `-90` to `90`.
- Longitude from `-180` to `180`.
- Valid ISO dates; end date cannot precede start date.
- Known category and source-type IDs.
- `verified` requires at least two distinct supporting sources.
- Server sets `status = "published"`.
- All records are inserted in one transaction.

Validation failures use FastAPI's standard `422` structure. The form preserves entered values when displaying errors.

### `GET /api/health`

Retain the current health-check contract.

## 6. Database contract

Use `sqlite3`, SQL schema files, foreign keys, and transactions. Do not add an ORM.

### `events`

```text
id, title, summary
occurred_start, occurred_end
country_code, country_name, region, locality
latitude, longitude
trust_rating, trust_rationale
status, created_at, updated_at
```

Notes:

- `country_code` is the canonical filter/map key.
- `country_name` is stored for display.
- `region` is optional and is not a separate filter initially.

### `categories`

Seed the six fixed categories.

### `event_categories`

```text
event_id
category_id
PRIMARY KEY (event_id, category_id)
```

### `sources`

```text
id, publisher, title, url,
publication_date, source_type, section
```

`url` is nullable and unique so URL-bearing sources can be reused across events. SQLite permits multiple `NULL` URLs, which supports distinct unpublished local reports.

### `event_sources`

```text
event_id
source_id
stance
PRIMARY KEY (event_id, source_id)
```

### `corrections`

```text
id, event_id, description, created_at
```

No update endpoint is introduced in this slice. Future updates must modify the event and add a correction in the same transaction.

### Source identity and reuse rule

Keep source handling deliberately simple for this slice:

- Trim URLs and normalize blank values to `null`.
- When a non-null URL exactly matches an existing source URL, reuse the existing source record and its stored metadata. Ignore differing metadata from the new submission rather than updating the source.
- Add only a new `event_sources` relationship for a reused source; do not inflate the distinct attached-source count.
- URL-less sources always create new source records. Do not attempt fuzzy matching or cross-event deduplication.
- Within one request, reject duplicate non-null URLs. Also reject identical URL-less citations, compared by normalized publisher, title, publication date, source type, and section. This prevents one submitted account from satisfying Verified twice.
- Count Verified's distinct supporting sources only after applying these rules.

### Trust-rating treatment

- Consistent local first-hand reports may support `corroborated`, explained in the rationale.
- Local news citations can contribute to `verified` when they are independent credible sources.
- Source type alone never automatically raises a rating.
- Backend checks structural requirements; it cannot establish credibility or independence automatically.

## 7. Implementation steps and parallelization

### Step 0 — Freeze contracts

**Sequential; complete before parallel implementation.**

The contracts and simple interaction defaults in sections 4–6 are frozen. Use `Chains of Solidarity` branding. The SVGs are visual-token references only: their actor/trends/navigation controls, fourth statistic, standalone event page, actor search, and correction-suggestion UI are not implemented.

For mobile, use a nearly full-width filter Sheet and full-width event Sheet with `100dvh` sizing, scrollable bodies, reachable actions, and Radix-managed Escape/focus behavior. The submission page uses normal document scrolling rather than the homepage's fixed map layout.

Output: backend and frontend can be implemented independently against stable contracts. The only implementation-time asset check is verifying the bundled Natural Earth `PS` code and geometry; it does not require another product decision.

### Step 1 — Shared frontend foundation

**Starts after Step 0 and runs in parallel with Step 2A backend work. It must complete before any of Steps 2B, 2C, or 2D start.**

One shared-frontend owner performs all frontend dependency installation and owns the router, API client, shared types, UI primitives, and visual tokens during this step. Other frontend workstreams must not edit those files or the npm lockfiles concurrently.

Tasks:

- Add React Router v6 for Node 18 compatibility.
- Add only the required shadcn/Radix primitives: Sheet, Input, Textarea, Select, Checkbox, Label, Badge, and Alert.
- Add `frontend/src/types/events.ts`.
- Add `frontend/src/lib/api.ts` with typed functions and a small `ApiError` carrying HTTP status plus FastAPI validation issues:

```ts
getMetadata(): Promise<MetadataResponse>
getEvents(filters: FilterState): Promise<EventListResponse>
getEvent(id: string): Promise<EventDetail>
createEvent(input: CreateEventRequest): Promise<EventDetail>
```

- Replace `App.tsx` with `/` and `/submit` routes, using one `BrowserRouter` and compilable page skeletons that can be handed to the page owners.
- Establish shared spacing, colors, typography, loading panels, and error styling.
- Completion condition: the frontend builds with both route skeletons before Steps 2B, 2C, and 2D begin.

### Step 2A — Backend schema and API

**Starts immediately after Step 0, in parallel with Step 1. It may continue in parallel with Steps 2B, 2C, and 2D after the frontend foundation is ready.**

Suggested files:

```text
backend/app/schema.sql
backend/app/db.py
backend/app/schemas.py
backend/app/main.py
backend/tests/test_events.py
```

Tasks:

1. Call idempotent schema initialization from FastAPI lifespan startup and seed only reference data. Keep the persistent default database at `backend/chains.db`.
2. Open connections per operation/request and enable foreign keys on every connection.
3. Implement metadata and event queries.
4. Implement filtered statistics with `EXISTS` or equivalent deduplication so multi-category joins cannot duplicate events or inflate counts.
5. Implement transactional event creation, including optional URLs and the simplified source-reuse rules.
6. Implement event detail serialization.
7. Add backend tests using a `tmp_path` database fixture that restores global configuration and enters `TestClient`'s lifespan context. Cover URL-less local reports, duplicate sources, source reuse, multi-category counts, and rollback after invalid submissions.

Completion condition: all endpoint contracts pass pytest without requiring the frontend.

### Step 2B — Map and country-layer foundation

**Starts only after Step 1 is complete. Runs in parallel with Steps 2C, 2D, and remaining backend work.**

Primary component:

```text
frontend/src/components/map/EventMap.tsx
```

Tasks:

1. Use the existing neutral local background plus country polygons as the basemap; do not depend on remote tiles for the demo. Keep MapLibre and country-data attribution visible.
2. Bundle a simplified Natural Earth 110m country GeoJSON locally. Record its source and public-domain license, and verify the `PS` geometry and code before wiring interactions. Natural Earth is the only external asset to fetch during implementation, not at runtime.
3. Standardize feature properties around `country_code` and `country_name`, overriding the `PS` display name to `Occupied Palestinian Territory`. Generate the backend metadata country list once from the same bundled reference data; only features with a valid unique code in that list are clickable. Do not add a runtime geography dependency.
4. Add country fill, hover, selected, and boundary layers.
5. Convert `EventSummary[]` into event GeoJSON.
6. Add native MapLibre clustering: cluster circles, counts, and individual event points.
7. Implement interactions:
   - Cluster click zooms.
   - Event click calls `onEventSelect(id)`.
   - Country click applies its country filter.
8. Support camera focusing from the selected event detail after `View on map` navigation. Queue focus until the map is loaded and run it once per selected event ID; this is camera movement, not DOM focus.

Suggested component contract:

```ts
type EventMapProps = {
  events: EventSummary[];
  selectedEventId: string | null;
  selectedCountryCode: string | null;
  focusTarget: {
    key: string;
    longitude: number;
    latitude: number;
  } | null;
  onEventSelect: (id: string) => void;
  onCountrySelect: (countryCode: string) => void;
};
```

Completion condition: map behavior works with typed test data independently of the real API.

### Step 2C — Homepage drawers and statistics

**Starts only after Step 1 is complete. Runs in parallel with Steps 2B, 2D, and remaining backend work.**

Components:

```text
frontend/src/components/filters/FilterDrawer.tsx
frontend/src/components/events/EventDrawer.tsx
frontend/src/components/events/EventStats.tsx
```

Filter drawer:

- Left-side Sheet.
- Category checkboxes and country selector.
- Clear and Apply buttons.
- Draft state while open; applied state changes only on Apply.
- Nearly full-width on mobile.

Event drawer:

- Right-side Sheet.
- Loading, error, and populated states.
- Date/range and country/region/locality formatting.
- Category badges.
- Trust rating, definition, and rationale.
- Sources with publisher/source, title, and publication date. Show an external link only when a URL exists; otherwise show the full citation with `No public link` text.
- Empty corrections log omitted unless corrections exist.
- Full-width on mobile.

Statistics:

```text
Documented events
Countries with documented harms
Attached sources
```

Completion condition: components satisfy their props using typed fixtures. Any synthetic fixture used visually must be clearly marked illustrative and must never enter the database or production seed.

### Step 2D — Submit report page

**Starts only after Step 1 is complete. Runs in parallel with Steps 2B, 2C, and remaining backend work.**

Primary file:

```text
frontend/src/pages/SubmitReportPage.tsx
```

Tasks:

1. Fetch metadata on mount with loading, error, and retry states; preserve entered values across retries.
2. Build event-details section.
3. Build location section: country, optional region, locality, latitude, and longitude.
4. Build category checklist.
5. Build dynamic source rows with add/remove controls.
6. Put `Report by locals` and `Local news citation` first in the source-type selector.
7. Use source labels that work for local reports and news:
   - Source type
   - Source / publisher
   - Report or article title
   - Citation URL, optional
   - Publication date, optional
   - Section or page, optional
   - Supports or disputes the account
8. Build trust-rating selector with definitions and required rationale.
9. Add client-side required-field, finite-coordinate, date-order, and supplied-URL checks. Normalize blank optional values to `null`.
10. Submit through `createEvent`, disabling duplicate submission while pending.
11. Display server validation failures without resetting the form; map nested source errors by row index and show unmapped errors globally.
12. On success show `View on map` and `Submit another event`. Focus the confirmation heading; do not move camera or navigate until `View on map` is activated.
13. Show a small notice that this unauthenticated local form publishes immediately and is for trusted demo networks.

Use controlled React forms rather than adding a form framework.

Completion condition: valid and invalid form states work against the agreed request contract.

### Step 3 — Compose the homepage

**Depends on Steps 1, 2B, and 2C. Can start while backend testing finishes.**

Primary file:

```text
frontend/src/pages/HomePage.tsx
```

Tasks:

1. Own applied `FilterState`, separate filter/search drafts, metadata, event-list state, and selected-detail request state. Derive selected event ID only from the URL.
2. Fetch events through one effect whenever applied filters change, with stale-request protection.
3. Connect map, filter drawer, statistics, and search using the state rules in section 4.6.
4. Read and write `?event=<id>` using the agreed history behavior.
5. Fetch full detail only when an event is selected, independently of the filtered list; derive the map `focusTarget` from that detail.
6. Ensure only one drawer is open.
7. Add loading, API-error, and zero-event states. Distinguish an empty local dataset from no filter matches without implying that zero records means zero harms.
8. Connect Submit an event navigation.

The empty state must show zero statistics and no fabricated markers.

### Step 4 — End-to-end API integration

**Sequential integration point after backend and frontend workstreams.**

1. Confirm the composed routes use the real typed API client; remove any remaining development fixture adapters.
2. Submit a valid event through `/submit`.
3. Confirm a server restart preserves it.
4. Open its map drawer through the success link.
5. Verify source reuse and distinct source counts.
6. Test combined category, country, and search filtering.
7. Confirm invalid submissions create no partial records.
8. Check browser console and network failures.
9. Remove unused mock adapters and placeholder controls.

### Step 5 — Final verification and polish

**After integration. Visual/accessibility checks can run in parallel with backend final tests.**

Backend:

```sh
cd backend && uv run pytest
```

Frontend:

```sh
cd frontend && npm run build
```

Combined:

```sh
just check
```

Manual acceptance flow:

1. Start with an empty database.
2. Confirm zero counts and the empty state.
3. Reject a submission with no sources.
4. Reject Verified with only one supporting source.
5. Submit a valid multi-category event with a URL-less local report and confirm its citation and `No public link` text appear. Submit another event with a linked local news citation.
6. Open the events from the map.
7. Refresh `/?event=<id>` and confirm the drawer reopens.
8. Filter by each of its categories and country.
9. Confirm available source links, URL-less source citations, and trust rationale are visible.
10. Confirm no actor count or actor controls appear.
11. Test filter and event drawers at mobile widths.
12. Test Escape, focus management, and keyboard form completion.

## 8. Parallel execution summary

```text
Step 0 — Contract freeze
       │
       ├── Step 2A: Backend schema + API + pytest ──────────────────┐
       │                                                            │
       └── Step 1: Shared frontend foundation                       │
                   │                                                │
                   ├── Step 2B: Map + country layers ──┐             │
                   │                                    │             │
                   ├── Step 2C: Drawers + statistics ───┤             │
                   │                                    ▼             │
                   │                         Step 3: Homepage         │
                   │                                                │
                   └── Step 2D: Submit report page ─────────────────┤
                                                                    ▼
                                              Step 4: End-to-end integration
                                                                    │
                                                                    ▼
                                              Step 5: Final verification
```

Recommended ownership split:

- Backend owner: schema, API, validation, and tests.
- Shared-frontend owner: dependencies, router and route skeletons, TypeScript types, API client, UI primitives, and visual tokens.
- Map owner: map, local country layers, interactions, and camera focusing.
- Drawer owner: filters, event drawer, and statistics.
- Submission owner: metadata loading, form, dynamic sources, and client validation.
- Homepage integrator: only `HomePage.tsx` composition and homepage state after Steps 2B and 2C are ready. One person may fill another role sequentially, but map and drawer files need distinct owners while those workstreams are parallel.

`HomePage.tsx`, `api.ts`, and shared types should each have a single owner to avoid merge conflicts. Other workstreams can proceed independently only after their stated dependency gates.
