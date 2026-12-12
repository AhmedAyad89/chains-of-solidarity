# Step 4 — End-to-end API integration

Date: 2026-12-12

## Result

The real `/` and `/submit` vertical slice passed the clean end-to-end run against an isolated SQLite database. The tested flows covered empty state, validation and rollback, two browser submissions, restart persistence, deep links, citations and trust rationale, detail-driven map focus, exact-URL source reuse, distinct-source statistics, combined filters, map interaction, drawer behavior, and error recovery.

**The Step 4 implementation is ready for independent review.** No known product integration defect remains. Two environment caveats are recorded below: the in-app browser tools were unavailable to this subagent, so real installed Chrome was used as a fallback; and a non-synthetic record appeared concurrently in the default database from outside this integration run and was deliberately left untouched.

No commit was created.

## Configuration and data safety

### Existing processes left untouched

The configured ports were already occupied by repository processes that this subagent did not start:

| Port | Existing process | Treatment |
| --- | --- | --- |
| `8000` | FastAPI/uvicorn PIDs `65511` and `65513` | Inspected with `lsof`/`ps`; not killed, reconfigured, or used for submissions |
| `5173` | Vite PID `65528` | Inspected; not killed or reconfigured |

### Isolated integration services

The final clean run used:

| Service | Configuration |
| --- | --- |
| Temporary database | `/private/var/folders/p_/3klf6mq95jnf__mdxwxgm1880000gn/T/opencode/step4-integration.PCDxDR/integration.db` |
| FastAPI before restart | `DATABASE_PATH=<temporary-db> uv run uvicorn app.main:app --host 127.0.0.1 --port 8001`, owner PID `66082` |
| FastAPI after restart | Same command and same database, owner PID `66124` |
| Vite | `npm run dev -- --config /private/var/folders/p_/3klf6mq95jnf__mdxwxgm1880000gn/T/opencode/step4-integration.PCDxDR/vite.integration.config.ts`, owner PID `65766` |
| Browser URL | `http://127.0.0.1:5174` |
| Temporary Vite proxy | `/api -> http://127.0.0.1:8001`; loopback-only, port `5174`, otherwise inherited from the repository config |

The temporary Vite configuration and all test scripts/logs are outside the repository. No npm or Python browser-test dependency was added to the project. At handoff, the integration-owned listeners on `8001` and `5174` are stopped; the pre-existing listeners on `8000` and `5173` remain running untouched.

### Browser tooling

The built-in browser skill was loaded before browser work. Searches for the documented `mcp__Claude_Browser__*`, `mcp__remote-devices__Claude_Browser__*`, enable, preview, console, and network tools found no in-app browser tools exposed to this subagent session. As a noninvasive fallback, the checks used a temporary `uv run --with playwright` installation and the installed Google Chrome executable in headless mode. This was a real browser with real DOM, canvas, network, focus, keyboard, and React behavior—not a DOM emulator. Viewport was `1440 × 1000`; reduced motion made the already-tested camera transition immediate and deterministic.

An in-app-browser repeat is optional final tooling confirmation, not a substitute for the completed real-browser checks.

### Synthetic-record boundary

Every event, citation, publisher, summary, and rationale created by this integration run is explicitly labeled **`[ILLUSTRATIVE / SYNTHETIC — NOT EVIDENCE]`** or `ILLUSTRATIVE / SYNTHETIC`. The summaries state that no real-world event, actor, harm, or allegation is asserted. The linked citation uses the reserved `.invalid` domain and was never opened or fetched. No synthetic record was added to application fixtures, seed data, or the repository.

The initial default `backend/chains.db` was checked read-only before integration and contained six reference categories and zero events, event-category links, sources, event-source links, and corrections.

A final read-only safety check later found one **non-synthetic external record** in the default database:

- Event ID: `94ba27b2-ab23-4d65-adc6-a7c511f5a909`
- Created at: `2026-12-12T14:27:49.323402+00:00`
- It has an Albania report unrelated to any integration payload and is disjoint from all integration IDs.
- All integration browser requests were to `127.0.0.1:5174`, and all direct API writes were to `127.0.0.1:8001`; none targeted the existing `5173`/`8000` services.

This appears to be concurrent user work. It was **not deleted or modified**. Consequently, the default database was empty at the start but is not empty at handoff. Its owner must decide whether to retain or reset it before an empty-state launch demo; this subagent did not destroy unfamiliar work to force that state.

## Real API wiring and placeholder audit

Confirmed by source inspection and observed network requests:

- `frontend/src/App.tsx` routes `/` to `HomePage` and `/submit` to `SubmitReportPage` under one `BrowserRouter`.
- `HomePage.tsx` imports and calls the typed `getMetadata`, `getEvents`, and `getEvent` functions.
- `SubmitReportPage.tsx` imports and calls the typed `getMetadata` and `createEvent` functions.
- `frontend/src/lib/api.ts` uses relative `/api` requests and the frozen request/response types. Browser logs show those endpoints being used for both routes.
- `EventMap` receives API-derived `EventSummary[]`; its GeoJSON conversion contains no event fixtures.
- No development fixture adapter, mock API, actor/trend control, actor count, or placeholder action was found. The word `fixture` remains only in the dependency-free pure-form test module, where synthetic validation values are never sent to an API. Input `placeholder` attributes are normal hints, not placeholder controls, so nothing was removed.

## Clean-run test records

| Record | Creation path | Categories | Source and purpose |
| --- | --- | --- | --- |
| A — `65986ed7-af58-411e-9507-9d9d6408f31e` | Real `/submit` UI | `demolitions`, `forced_displacement` | URL-less `local_report`; verifies unpublished local citations and `No public link` |
| B — `19d7fef8-bd3f-42b2-9334-835a4cf66d50` | Real `/submit` UI | `land_confiscation` | Linked `local_news` citation at `https://illustrative.invalid/integration/shared-local-news` |
| C — `feb8e3ce-aadb-4c76-b79f-6d263c9cef6e` | Small direct API creation | `corporate_institutional_complicity` | Reuses B's exact URL with deliberately different replacement metadata |

All use the canonical `PS` / `Occupied Palestinian Territory` country option, synthetic locality names, synthetic future dates, and `reported` solely to exercise the single-source structural UI contract. Their rationales expressly say they are not real trust assessments. A's coordinates are `(31.9, 35.2)`, B's `(32.4, 35.4)`, and C's `(31.7, 35.0)`.

A's source ID is `34a823a7-4592-47fc-af50-c8d917927c8f`. B's original linked source ID is `d61857bb-ced1-4e64-a796-61ac63d7b9c1`; C returned that same source ID.

## Exact verification flows and evidence

### 1. Empty database, empty homepage, and no markers

Before any submission:

- `GET /api/health` returned `{"status":"ok","database":"connected"}`.
- `GET /api/metadata` returned 6 categories, 175 countries, and 8 source types.
- `GET /api/events` returned:

```json
{
  "items": [],
  "stats": { "event_count": 0, "country_count": 0, "source_count": 0 }
}
```

- Direct SQLite counts were zero for `events`, `event_categories`, `sources`, `event_sources`, and `corrections`; only the six reference categories existed.
- Chrome displayed **No documented events in this local dataset yet**, the zero-harm caveat, and statistic values `0 / 0 / 0` in the frozen order.
- The loaded MapLibre `documented-events` source contained `features: []`; there were no fabricated markers or clusters.

### 2. Invalid submissions and transactional rollback

UI checks on `/submit`:

1. Completed every event field but left the mandatory source publisher/title blank. The only source row's Remove button was disabled, so an empty citation is the practical no-source UI case.
2. Publishing showed **Enter a source or publisher name.** and **Enter a report or article title.**, focused the error summary, preserved all values, issued **zero POST requests**, and left every persistent write count at zero.
3. Added a valid URL-less source, selected **Verified** with only that one supporting source, and published again. The UI showed **Verified requires at least two supporting sources.**, preserved the event/source values, issued **zero POST requests**, and left all write counts at zero.

Server-guarantee checks used two direct synthetic API payloads:

| Case | Result | FastAPI issue |
| --- | --- | --- |
| `sources: []` | `422` | `too_short` at `body.sources` |
| `verified` with one supporting source | `422` | `value_error` at `body`: `verified requires at least two distinct supporting sources` |

After **each** rejection, direct SQLite counts remained exactly:

```text
events=0, event_categories=0, sources=0, event_sources=0, corrections=0
```

The list endpoint remained empty with zero statistics. Thus neither invalid request created a partial event, category relationship, source, source relationship, or correction.

### 3. Valid multi-category URL-less submission and success navigation

The blank-citation test form was completed as record A and changed back to **Reported** before publishing:

- `POST /api/events` returned `201` exactly once.
- The page remained at `/submit`; no automatic navigation or map movement occurred.
- The **Report published** heading became `document.activeElement`.
- **View on map** had the exact href `/?event=65986ed7-af58-411e-9507-9d9d6408f31e`.
- Activating that link opened the same URL and the event drawer.
- The drawer rendered both category badges, synthetic summary, **Reported**, **A single source, visibly flagged.**, the full synthetic trust rationale, source type/stance/publisher/title/date/section, and exactly one **No public link**. It had no source external-link action.
- Homepage statistics became `1 / 1 / 1` and the map source contained only A.

Map focus was inspected through the actual MapLibre instance after the detail and map were ready:

```text
center = [35.1999999999999, 31.90000000000002]
zoom = 6
lastFocusedKey = 65986ed7-af58-411e-9507-9d9d6408f31e
```

This verifies detail-derived camera focus and its once-per-selected-ID key, not merely drawer rendering.

### 4. Restart persistence and deep-link refresh

Only the integration-owned backend was stopped and restarted against the same temporary database. Vite and the pre-existing services were left running.

After restart:

- A direct load of `/?event=65986ed7-af58-411e-9507-9d9d6408f31e` reopened A's populated drawer and restored its map focus.
- An actual browser reload of that deep link reopened the same drawer and full citation again.
- A later `GET /api/events/<A>` returned a complete detail object exactly equal to the original `201` creation response, including IDs and timestamps.
- Statistics and map features remained `1 / 1 / 1` and `[A]`.

### 5. Linked local-news citation, exact reuse, and distinct counts

Record B was then submitted through `/submit`:

- Success again stayed on `/submit` and focused the confirmation heading.
- Its drawer showed **Local news citation**, the full citation and rationale, and an **Open source** link with the exact `.invalid` href, `target="_blank"`, and `rel="noopener noreferrer"`.
- With A and B present, UI statistics were `2 / 1 / 2`.

Record C was created by the small temporary API script with B's exact URL but different publisher, title, publication date, source type, and section. Assertions confirmed:

- C's attached source ID equals B's source ID.
- Stored metadata remains B's original synthetic local-news metadata, including publisher, title, `2030-01-02`, `local_news`, and section. None of C's replacement metadata won.
- B and C each have `source_count: 1` and serialize the same source citation.
- Database counts are:

```text
events=3
event_categories=4       # A has two; B and C have one each
sources=2                # one URL-less local report + one shared URL source
event_sources=3          # one attachment per event
corrections=0
```

- Unfiltered API/UI statistics are exactly `event_count=3`, `country_count=1`, `source_count=2`.
- The sum of per-event attached-source counts is 3, while global distinct attached sources remains 2; reuse did not inflate the statistic.

### 6. Combined filters and per-category checks

Through the real filter drawer and search form, the integration applied:

- repeated categories `demolitions` OR `land_confiscation`;
- country `PS`;
- search input `   Integration   `, trimmed by the client to `Integration`.

The observed request was:

```text
GET /api/events?category=demolitions&category=land_confiscation&country=PS&q=Integration
```

Its response and the UI agreed:

```text
items = [B, A]
event_count=2, country_count=1, source_count=2
map features = [A, B]
filter count = 3             # two categories + one country; search shown separately
```

A real canvas click on the PS country layer at `(35.05, 31.55)` also applied the country while preserving both selected categories and the trimmed search. The hit test contained `country-fill`/`country-hover` with code `PS`.

Additional direct API checks found exactly one correct event for each of A/B/C's categories:

| Filter | Matching record |
| --- | --- |
| `demolitions` + `PS` | A |
| `forced_displacement` + `PS` | A |
| `land_confiscation` + `PS` | B |
| `corporate_institutional_complicity` + `PS` | C |
| `country=JO` | No events; all three stats zero |

Clear behavior was exercised separately:

- Filter **Clear** cleared only draft facets; applied results stayed unchanged until **Apply**.
- Applying the cleared facets preserved the active search and returned all three matching synthetic events.
- **Clear search** removed only search.
- A no-match query displayed **No documented events match these filters**, zeroed all stats, and produced an empty map feature set.
- **Clear filters and search** restored `3 / 1 / 2`, all three map features, and an empty search draft.

### 7. Selection, drawer closing, unknown IDs, and retry recovery

- Real map canvas interaction expanded a cluster and clicked A's event point; the URL became `/?event=<A>` and A's drawer opened. B was also selected from its event point after filtering.
- Escape closed the event Sheet and removed only `event` from the URL.
- Applying search, opening filters, and the country callback each removed selected event detail and enforced the one-drawer state. Because Radix intentionally makes background controls inaccessible while a modal Sheet is open, these three background-handler contracts were activated programmatically in the browser; ordinary pointer/keyboard flows were used for map selection, filter/search application, country selection, and dismissal.
- `/?event=illustrative-synthetic-unknown-event-id&preserved=illustrative` produced the dismissible **Could not load event** state and the unknown/unpublished explanation. **Try again** remained a handled `404`. Closing removed only `event`, leaving `/?preserved=illustrative`.
- A browser-level abort of A's detail requests during one mount produced the local-API error; **Try again** after removing the abort loaded A successfully.
- A browser-level abort of list requests during one load produced the list error, zeroed displayed stats, and removed markers. **Retry loading events** restored `3 / 1 / 2` and all three markers.

The development server runs React Strict Mode, so initial effects can issue duplicate development requests. The logs' repeated intentional `404`/abort entries correspond to those mount requests plus the explicit retry; they are not unexpected application failures.

### 8. Console and network results

Final clean-run logs:

- Stage 1 (empty, invalid UI, A creation, drawer, focus): **0 console errors, 0 page errors, 0 failed requests, 0 HTTP errors**.
- Stage 2: **0 page errors and 0 remote requests**.
- The only Stage 2 HTTP errors were three expected `404`s for the unknown-ID initial development requests and explicit retry.
- The only failed requests were four expected `net::ERR_FAILED` entries from the deliberate detail/list retry interception, including development Strict Mode duplicates.
- The seven Stage 2 console resource errors are exactly those expected `404` and abort cases. There were no other console errors.
- No request went to a tile server, glyph server, remote sprite, external font, source citation, or any other non-local host. Every network URL was under `http://127.0.0.1:5174` or its local MapLibre `blob:` worker URL.
- `https://illustrative.invalid/...` appeared only as a citation href, never as a request.
- `/favicon.svg` returned `200 image/svg+xml`.
- Non-blocking development console output consisted of Vite connection debug messages, React DevTools information, and the two known React Router v7 future-flag warnings.

## Product fix made

One genuine integration defect was found and fixed:

1. Chrome initially requested `/favicon.ico`, producing the only unexpected `404` in the first browser pass.
2. Added a small local brand SVG at `frontend/public/favicon.svg` and declared it in `frontend/index.html`.
3. Re-ran from a newly emptied temporary database. The final Stage 1 log had no console error, and `/favicon.svg` returned 200.

No backend or vertical-slice behavior code required a fix. A discarded browser-harness attempt used an accessibility locator for a background control that Radix correctly hides during a modal Sheet and used the wrong default retry-button label; only the temporary test script was corrected. The database was then reset and the entire clean run repeated, so discarded partial records are not part of the evidence above.

## Commands and results

| Command | Result |
| --- | --- |
| `cd backend && uv run pytest` | **38 passed**, one upstream Starlette/httpx deprecation warning |
| `cd frontend && npm run build` | **Passed**; TypeScript and Vite 6.4.6, 1,720 modules transformed |
| `just check` | **Passed**; repeated the successful frontend build and all 38 backend tests |
| `curl http://127.0.0.1:5174/favicon.svg` | `200`, `image/svg+xml` |
| Temporary `api_precheck.py` | Both API `422` cases and zero-write rollback assertions passed |
| Temporary `browser_stage1.py` | Empty/invalid/create/success/drawer/focus assertions passed |
| Temporary `browser_stage2.py` | Restart/refresh/source-reuse/filter/map/drawer/retry/network assertions passed |
| Temporary `final_api_evidence.py` | Full-detail persistence, every category filter, trimmed combined filter, and shared-source assertions passed |

The production build retains the known non-blocking Rollup warnings for chunks larger than 500 kB. Backend tests retain the known upstream Starlette deprecation warning.

Detailed temporary evidence is under:

```text
/private/var/folders/p_/3klf6mq95jnf__mdxwxgm1880000gn/T/opencode/step4-integration.PCDxDR/
```

It includes the browser scripts, JSON state/logs, screenshots, API outputs, final API evidence, and default-database safety note. These are test artifacts only and are not application data.

## Remaining Step 5 polish / handoff

- Exercise both Sheets at mobile widths and complete the broader keyboard/focus accessibility pass. Step 4 did verify focused submission success/error summaries, native form controls, Radix Escape dismissal, and reachable desktop actions.
- Optionally repeat the browser flow with the in-app browser when its tools are available to the reviewing session.
- Consider chunk splitting only as later performance polish; it is not an integration blocker.
- React Router future-flag opt-ins remain the previously documented non-blocking migration polish.
- Resolve ownership of the external default-database record before promising an empty launch database. Do not silently delete it.
