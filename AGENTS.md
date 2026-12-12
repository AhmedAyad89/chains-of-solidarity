# Chains of Solidarity

## Hackathon context

We are building a **pragmatic, fast, local-first hackathon demo**, not production infrastructure. Prefer the smallest working vertical slice, seeded data, and simple local tooling. Defer authentication, deployment, background jobs, actor-network views, and public API access unless they become essential to the demo.

The launch demo prioritizes:

1. An interactive world map with clickable countries and documented events.
2. Filters for land confiscation, settler/state violence, demolitions, forced displacement, tourism/normalization on occupied land, and corporate/institutional complicity.
3. Trends by category, country, and actor.
4. A visible trust rating and source links on every report.

The occupied Palestinian territories are the launch focus. The data model should allow later global expansion to other situations of occupation and dispossession.

## Product principles

**Value proposition:** One verified, visual, queryable record. What could take a research team weeks should be visible in one screen: where documented harms happen, which institutional actors are connected to them, and whether they are rising or falling.

**Mission:** Make the documented record of dispossession, occupation, and complicity visible, verifiable, and impossible to ignore, so accountability rests on evidence rather than on who shouts loudest.

- Document states, militaries, companies, organizations, and public officials only in their documented public roles. Do not profile private individuals.
- Nothing enters the map without a source. Prefer international court findings, UN bodies, human-rights organizations, investigative journalism, and primary documents.
- Do not invent allegations, sources, or quotations about real actors. Any synthetic demo records must be unmistakably labeled as illustrative.
- Preserve source links, publication dates, and corrections. Corrections should be logged rather than silently overwritten.

## Trust ratings

Use these published definitions consistently:

- **Verified:** Two independent credible sources.
- **Corroborated:** One institutional source or consistent primary accounts.
- **Reported:** A single source, visibly flagged.
- **Disputed:** Conflicting accounts.

Ratings are earned by methodology, not by intuition or visual styling alone.

## Local stack

- `frontend/`: Vite 6, React, TypeScript, Tailwind CSS, shadcn/ui conventions, MapLibre GL through `react-map-gl/maplibre`.
- `backend/`: FastAPI and SQLite (Python standard-library `sqlite3` unless an ORM is clearly justified).
- Node 18+ and Python 3.11+; Vite is pinned to version 6 for Node 18 compatibility.
- No API keys or external database are required for the local demo. Vite proxies `/api` to FastAPI on port 8000.

## Working agreements

- Optimize for a reliable demo path and legible code, not speculative abstractions.
- Keep demo data separate from UI components so it can be replaced by API responses.
- Keep geographic coordinates and sensitive claims accurate; never imply that synthetic data is verified evidence.
- After frontend changes, run `npm run build` in `frontend/`.
- After backend changes, run `uv run pytest` in `backend/`.
- Run both services with `just dev`. This binds to the local network for Wi-Fi demos; use it only on trusted networks. See `README.md` for individual service commands.
