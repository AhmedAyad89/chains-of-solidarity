# Backend

Local FastAPI + standard-library `sqlite3` API for the hackathon vertical slice. There is no ORM, authentication, actor model, or event seed data.

## Database and startup

- The default database is `backend/chains.db`. Set `DATABASE_PATH` before starting the application to use another file.
- FastAPI's lifespan runs `app/schema.sql` idempotently. Startup creates tables/indexes and seeds only the six fixed categories.
- Every operation opens and closes its own SQLite connection and enables `PRAGMA foreign_keys = ON`.
- Event creation wraps the event, category links, sources, and source links in one transaction. An exception rolls back all writes from that submission.
- Tables: `events`, `categories`, `event_categories`, `sources`, `event_sources`, and `corrections`. Sources have a nullable unique URL; SQLite permits multiple `NULL` URLs.
- Corrections are serialized with event detail, but this slice intentionally has no event-update or correction-creation endpoint.

## API

### `GET /api/health`

Preserves the original response:

```json
{"status": "ok", "database": "connected"}
```

### `GET /api/metadata`

Returns ordered `categories`, `countries`, and `source_types`. Local reports and local news are the first source types.

### `GET /api/events`

Returns `{ "items": EventSummary[], "stats": ... }` for published events only.

- Repeat `category=<id>` for OR category filtering.
- Add `country=<code>` and/or `q=<text>`; different filter kinds are ANDed.
- Search case-insensitively covers title, locality, region, and country name. Search wildcards are treated literally.
- Results sort by `occurred_start DESC`, then `created_at DESC`.
- `stats.event_count`, `country_count`, and `source_count` use the same filters. Source totals count distinct source IDs across the filtered events, and category joins cannot duplicate events or inflate counts.
- There is no actor count or pagination in this slice.

### `GET /api/events/{id}`

Returns the full `EventDetail`, including categories, sources, trust rationale, timestamps, and corrections. Unknown and non-published IDs return `404`.

### `POST /api/events`

Accepts the frozen `CreateEventRequest` contract and returns `201` with the created `EventDetail`. The server assigns UUIDs and UTC ISO timestamps and always sets `status = "published"`; submissions are immediately visible.

Validation failures use FastAPI's standard `422` `detail` issue list. Checks include:

- Required nonblank event text, publisher/source name, and source title.
- Uppercase alpha-2 country code present in metadata and exact canonical country-name match.
- At least one known category and one source; duplicate category IDs are rejected.
- Latitude/longitude bounds and finite numbers.
- Strict `YYYY-MM-DD` dates, with end date no earlier than start date.
- Known source types and `supports`/`disputes` stances.
- Optional HTTP/HTTPS URLs only; surrounding whitespace is trimmed and blank URLs become `null`.
- `verified` requires at least two distinct supporting sources. This is only a structural check; it cannot prove credibility or independence.

## Source identity and reuse

- A trimmed, nonempty URL is reused only on an exact match with an existing source URL.
- Reuse keeps all stored source metadata and ignores replacement metadata in the new submission. Only the new event/source relationship and its stance are added.
- A URL-less citation always creates a new source, including when another event has an identical citation.
- Within one request, duplicate nonempty URLs are rejected. Identical URL-less citations are also rejected using whitespace/case-normalized publisher, title, section, plus publication date and source type.
- These rules run before the Verified supporting-source count, preventing duplicate submitted accounts from satisfying the requirement twice.

## Tests

```sh
cd backend
uv run pytest
```

Tests use a fresh `tmp_path` database per test, restore `main.DATABASE_PATH` with `monkeypatch`, and enter `TestClient`'s lifespan context. Coverage includes the health contract, empty metadata/list behavior, URL-less local reports, exact source reuse and metadata preservation, duplicate/invalid submissions and rollback, Verified structure, combined filters and deduplicated statistics, unpublished events, and corrections.

## Integration notes

- `app/reference.py` currently exposes the launch `PS` country option with the required `Occupied Palestinian Territory` name. The Step 2B map owner should generate the complete `COUNTRIES` list from the same bundled Natural Earth reference used by the map, preserving that `PS` override, so submission validation and clickable map countries stay aligned.
- The initial database contains reference data only. Synthetic records exist solely in isolated tests and must not be copied into production seed data.
- The form is unauthenticated and publishes immediately; use the demo only on trusted local networks.
