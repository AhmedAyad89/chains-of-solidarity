# Offline map and country reference

Step 2B is implemented in `frontend/src/components/map/`. It provides a local MapLibre basemap, Natural Earth country polygons, native event clustering, country/event interactions, and detail-driven camera movement. It does not fetch events, own filters, open drawers, or seed demonstration events.

## Component and homepage integration

Import the named or default export from `frontend/src/components/map/EventMap.tsx`:

```tsx
import { EventMap } from "@/components/map/EventMap";
```

The exported contract is:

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

- `events` is the current typed `EventSummary[]`, normally the filtered API list. `eventGeoJSON.ts` converts it directly to a point `FeatureCollection`; an empty array produces no event markers or clusters.
- `selectedEventId` styles the selected point and its halo. It does not independently move the camera.
- `selectedCountryCode` styles the selected country. Clicking that country again is deliberately a no-op.
- `onEventSelect(id)` and `onCountrySelect(code)` are callbacks only. The homepage remains responsible for URL history, applied filters, closing the event drawer, and fetching data.
- `focusTarget` should be derived from the loaded `EventDetail`, not from a summary that happens to be in the filtered list. Use a stable, unique key such as the selected detail ID. Camera movement is queued until MapLibre's `load` event and runs once per key during the component's lifetime. Use a new key for a distinct later focus request. Reduced-motion users get an immediate move rather than an animated one.
- The root has `height: 100%` and a `20rem` minimum height. The homepage should place it in a sized container (for example, an absolute `inset-0` map container in the fixed homepage layout).

No changes to `App.tsx`, `HomePage.tsx`, shared API/types, UI primitives, or production fixtures are required by this workstream.

## Local rendering and attribution

`EventMap.tsx` uses `react-map-gl/maplibre` and the already-installed MapLibre GL runtime. Its style contains only a neutral background; both GeoJSON sources are imported/bundled locally. There are **no raster/vector tile URLs, remote sprites, runtime geography packages, API keys, or remote glyph URLs**. MapLibre 5 generates the numeric cluster-label glyphs locally with TinySDF when the style has no glyph URL.

The expanded bottom-right attribution remains visible and links to:

- [MapLibre](https://maplibre.org/)
- [Natural Earth](https://www.naturalearthdata.com/) and its [public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/)

Navigation controls are local MapLibre controls. The map disables world copies and rotation and respects reduced motion for detail focus.

## Country asset source and license

Bundled asset:

```text
frontend/src/components/map/data/natural-earth-110m-countries.geojson
```

This is the simplified **Natural Earth 110m Admin 0 – Countries** GeoJSON, pinned to the official `nvkelso/natural-earth-vector` repository at commit:

```text
ca96624a56bd078437bca8184e78163e5039ad19
```

Exact source:

```text
https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_110m_admin_0_countries.geojson
```

Natural Earth states that all versions of its data are in the public domain: <https://www.naturalearthdata.com/about/terms-of-use/>. The source URL, commit, and license are also recorded as foreign members on the bundled GeoJSON. The geometry is intentionally generalized for small-scale display; it is not a legal-boundary or high-precision local-mapping dataset.

The generation step strips the large Natural Earth property set to `country_code` and `country_name` while retaining the original polygon coordinates. It uses `ISO_A2_EH`, which repairs Natural Earth's placeholder `ISO_A2` values for France, Norway, and Taiwan, with a valid `ISO_A2` fallback. Only uppercase alpha-2 codes occurring on exactly one feature enter the country options/clickable set. Features with unresolved or duplicate codes remain visible as neutral geography but are not clickable and are not backend metadata options.

The launch feature is explicitly standardized to:

```json
{
  "country_code": "PS",
  "country_name": "Occupied Palestinian Territory"
}
```

## Generation workflow

The standard-library-only script is `scripts/generate_country_reference.py`. Python 3.11+ is sufficient; neither the frontend nor backend needs a geography package.

Normal regeneration reads the bundled asset and writes only the static backend module:

```sh
python3 scripts/generate_country_reference.py
```

Generated backend output:

```text
backend/app/countries.py
```

`backend/app/reference.py` imports/re-exports its `COUNTRIES` tuple and continues to derive `COUNTRY_BY_CODE`. Thus `/api/metadata` and submission validation use the same canonical list as map clickability without reading GeoJSON at runtime. The six category IDs, source types, and all other reference constants are unchanged.

To intentionally refresh both geometry and metadata from the pinned upstream URL:

```sh
python3 scripts/generate_country_reference.py --refresh-natural-earth
```

That refresh command is the only networked generation path. Normal generation, checking, frontend builds, and application runtime are offline with respect to geography.

To validate the asset, PS, unique codes, geometry structure, and exact frontend/backend option consistency without modifying files:

```sh
python3 scripts/generate_country_reference.py --check
```

The validator checks nonempty Polygon/MultiPolygon geometry, closed rings, finite in-range coordinates, a single selectable PS feature, the PS display-name override, and a coarse PS source-bounds sanity check. It also fails if `backend/app/countries.py` is stale.

## Layers and interactions

Country layers, in display order:

1. Neutral country fill for all 177 geometries.
2. Hover fill, restricted by the interaction handler to selectable countries.
3. Selected-country fill.
4. Neutral country boundaries.
5. A stronger selected-country boundary.

Event layers use one native MapLibre clustered GeoJSON source (`clusterRadius: 48`, `clusterMaxZoom: 14`):

1. Cluster circles with count-scaled radii.
2. Native symbol-layer cluster counts using `point_count_abbreviated`.
3. Selected-event halo.
4. Individual unclustered event points, with selected styling.

Interactions:

- **Cluster click:** calls the GeoJSON source's native `getClusterExpansionZoom(cluster_id)` and eases to the cluster coordinates/expansion zoom. A bounded +2 zoom fallback covers a source being replaced while the asynchronous query is pending.
- **Event click:** reads the GeoJSON `event_id` and calls `onEventSelect(id)`.
- **Country click:** accepts only a valid, unique code from the bundled reference and calls `onCountrySelect(code)` unless already selected.
- **Pointer movement:** shows a pointer only over actionable clusters/events/countries and updates the country hover fill. Invalid geography retains the grab cursor and cannot become selected.
- **Detail focus:** waits for map load, then eases to the detail coordinates at zoom 6 or the current closer zoom. A ref records the completed focus key so list/detail rerenders cannot repeat it.

## Verification performed

Frontend production build:

```sh
cd frontend && npm run build
```

Result: passed; `tsc -b && vite build`, Vite 6.4.6, 1674 modules transformed in the final build.

Backend suite after introducing the generated country module:

```sh
cd backend && uv run pytest
```

Result: **38 passed** (one upstream Starlette deprecation warning; no failures). No country-specific test changes were needed.

Offline country/PS consistency check:

```sh
python3 scripts/generate_country_reference.py --check
```

Result: passed.

- 177 valid country geometries.
- 175 selectable unique country codes and 175 generated backend metadata options.
- `Somaliland` and `Turkish Republic of Northern Cyprus` are the two excluded features because their source codes remain `-99`; they are not clickable or submittable as canonical country options.
- Exactly one `PS` feature exists with the required display name.
- PS geometry is a nonempty `Polygon`: 1 polygon, 1 closed ring, 9 positions.
- PS source bounds are `[34.927408, 31.353435, 35.545665, 32.532511]` (west, south, east, north), and the ring closure and coordinate checks pass.
- Generated backend metadata exactly matches the bundled reference.

No synthetic event records, production fixture adapters, actor features, or runtime remote assets were added.
