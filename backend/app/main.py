import math
import os
import sqlite3
import uuid
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.db import connect, initialize_database
from app.reference import COUNTRIES, SOURCE_TYPES
from app.schemas import (
    CreateEventRequest,
    EventDetail,
    EventListResponse,
    MetadataResponse,
)

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", BASE_DIR / "chains.db"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database(DATABASE_PATH)
    yield


app = FastAPI(
    title="Chains of Solidarity API",
    version="0.1.0",
    description="Source-backed events for the local demo.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _json_safe_validation_input(value: object) -> object:
    """Keep rejected NaN/Infinity inputs from breaking the 422 response itself."""
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, dict):
        return {key: _json_safe_validation_input(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe_validation_input(item) for item in value]
    return value


@app.exception_handler(RequestValidationError)
async def handle_validation_errors(
    _: Request, exception: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": jsonable_encoder(
                _json_safe_validation_input(exception.errors())
            )
        },
    )


def _categories_by_event(
    connection: sqlite3.Connection, event_ids: list[str]
) -> dict[str, list[dict[str, str]]]:
    categories: dict[str, list[dict[str, str]]] = defaultdict(list)
    if not event_ids:
        return categories

    placeholders = ",".join("?" for _ in event_ids)
    rows = connection.execute(
        f"""
        SELECT ec.event_id, c.id, c.label, c.description
        FROM event_categories ec
        JOIN categories c ON c.id = ec.category_id
        WHERE ec.event_id IN ({placeholders})
        ORDER BY ec.event_id, c.rowid
        """,
        event_ids,
    ).fetchall()
    for row in rows:
        categories[row["event_id"]].append(
            {
                "id": row["id"],
                "label": row["label"],
                "description": row["description"],
            }
        )
    return categories


def _event_summary(
    row: sqlite3.Row, categories: list[dict[str, str]]
) -> dict[str, object]:
    return {
        "id": row["id"],
        "title": row["title"],
        "occurred_start": row["occurred_start"],
        "occurred_end": row["occurred_end"],
        "country_code": row["country_code"],
        "country_name": row["country_name"],
        "region": row["region"],
        "locality": row["locality"],
        "latitude": row["latitude"],
        "longitude": row["longitude"],
        "categories": categories,
        "trust_rating": row["trust_rating"],
        "source_count": row["source_count"],
    }


def _event_detail(
    connection: sqlite3.Connection, event_id: str
) -> dict[str, object] | None:
    row = connection.execute(
        """
        SELECT e.*,
               (SELECT COUNT(*)
                FROM event_sources es
                WHERE es.event_id = e.id) AS source_count
        FROM events e
        WHERE e.id = ? AND e.status = 'published'
        """,
        (event_id,),
    ).fetchone()
    if row is None:
        return None

    categories = _categories_by_event(connection, [event_id])[event_id]
    sources = [
        dict(source)
        for source in connection.execute(
            """
            SELECT s.id, s.publisher, s.title, s.url, s.publication_date,
                   s.source_type, s.section, es.stance
            FROM event_sources es
            JOIN sources s ON s.id = es.source_id
            WHERE es.event_id = ?
            ORDER BY es.rowid
            """,
            (event_id,),
        ).fetchall()
    ]
    corrections = [
        dict(correction)
        for correction in connection.execute(
            """
            SELECT id, description, created_at
            FROM corrections
            WHERE event_id = ?
            ORDER BY created_at, id
            """,
            (event_id,),
        ).fetchall()
    ]

    return {
        **_event_summary(row, categories),
        "summary": row["summary"],
        "trust_rationale": row["trust_rationale"],
        "status": row["status"],
        "sources": sources,
        "corrections": corrections,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _event_filters(
    categories: list[str] | None, country: str | None, query: str | None
) -> tuple[str, list[str]]:
    clauses = ["e.status = 'published'"]
    parameters: list[str] = []

    if categories:
        placeholders = ",".join("?" for _ in categories)
        clauses.append(
            f"""
            EXISTS (
                SELECT 1 FROM event_categories ec
                WHERE ec.event_id = e.id AND ec.category_id IN ({placeholders})
            )
            """
        )
        parameters.extend(categories)
    if country:
        clauses.append("e.country_code = ?")
        parameters.append(country)
    if query and query.strip():
        escaped_query = (
            query.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        pattern = f"%{escaped_query}%"
        clauses.append(
            """
            (e.title LIKE ? ESCAPE '\\'
             OR e.locality LIKE ? ESCAPE '\\'
             OR COALESCE(e.region, '') LIKE ? ESCAPE '\\'
             OR e.country_name LIKE ? ESCAPE '\\')
            """
        )
        parameters.extend([pattern] * 4)

    return " AND ".join(clauses), parameters


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Confirm that both the API and its local SQLite database are available."""
    with connect(DATABASE_PATH) as connection:
        connection.execute("SELECT 1").fetchone()

    return {"status": "ok", "database": "connected"}


@app.get("/api/metadata", response_model=MetadataResponse)
def get_metadata() -> dict[str, object]:
    with connect(DATABASE_PATH) as connection:
        categories = [
            dict(row)
            for row in connection.execute(
                "SELECT id, label, description FROM categories ORDER BY rowid"
            ).fetchall()
        ]
    return {
        "categories": categories,
        "countries": list(COUNTRIES),
        "source_types": list(SOURCE_TYPES),
    }


@app.get("/api/events", response_model=EventListResponse)
def list_events(
    category: list[str] | None = Query(default=None),
    country: str | None = Query(default=None),
    q: str | None = Query(default=None),
) -> dict[str, object]:
    where, parameters = _event_filters(category, country, q)

    with connect(DATABASE_PATH) as connection:
        rows = connection.execute(
            f"""
            WITH filtered_events AS (
                SELECT e.* FROM events e WHERE {where}
            )
            SELECT fe.*,
                   (SELECT COUNT(*)
                    FROM event_sources es
                    WHERE es.event_id = fe.id) AS source_count
            FROM filtered_events fe
            ORDER BY fe.occurred_start DESC, fe.created_at DESC
            """,
            parameters,
        ).fetchall()
        stats = connection.execute(
            f"""
            WITH filtered_events AS (
                SELECT e.id, e.country_code FROM events e WHERE {where}
            )
            SELECT
                (SELECT COUNT(*) FROM filtered_events) AS event_count,
                (SELECT COUNT(DISTINCT country_code) FROM filtered_events)
                    AS country_count,
                (SELECT COUNT(DISTINCT es.source_id)
                 FROM event_sources es
                 WHERE EXISTS (
                     SELECT 1 FROM filtered_events fe
                     WHERE fe.id = es.event_id
                 )) AS source_count
            """,
            parameters,
        ).fetchone()

        categories = _categories_by_event(
            connection, [row["id"] for row in rows]
        )
        items = [
            _event_summary(row, categories[row["id"]])
            for row in rows
        ]

    return {"items": items, "stats": dict(stats)}


@app.get("/api/events/{event_id}", response_model=EventDetail)
def get_event(event_id: str) -> dict[str, object]:
    with connect(DATABASE_PATH) as connection:
        event = _event_detail(connection, event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Event not found"
        )
    return event


@app.post(
    "/api/events",
    response_model=EventDetail,
    status_code=status.HTTP_201_CREATED,
)
def create_event(payload: CreateEventRequest) -> dict[str, object]:
    event_id = str(uuid.uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()

    with connect(DATABASE_PATH) as connection:
        with connection:
            connection.execute(
                """
                INSERT INTO events (
                    id, title, summary, occurred_start, occurred_end,
                    country_code, country_name, region, locality,
                    latitude, longitude, trust_rating, trust_rationale,
                    status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    event_id,
                    payload.title,
                    payload.summary,
                    payload.occurred_start.isoformat(),
                    payload.occurred_end.isoformat()
                    if payload.occurred_end
                    else None,
                    payload.country_code,
                    payload.country_name,
                    payload.region,
                    payload.locality,
                    payload.latitude,
                    payload.longitude,
                    payload.trust_rating,
                    payload.trust_rationale,
                    "published",
                    timestamp,
                    timestamp,
                ),
            )
            connection.executemany(
                """
                INSERT INTO event_categories (event_id, category_id)
                VALUES (?, ?)
                """,
                [(event_id, category_id) for category_id in payload.category_ids],
            )

            for source in payload.sources:
                source_id: str | None = None
                if source.url is not None:
                    existing = connection.execute(
                        "SELECT id FROM sources WHERE url = ?", (source.url,)
                    ).fetchone()
                    if existing is not None:
                        source_id = existing["id"]

                if source_id is None:
                    source_id = str(uuid.uuid4())
                    connection.execute(
                        """
                        INSERT INTO sources (
                            id, publisher, title, url, publication_date,
                            source_type, section
                        ) VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            source_id,
                            source.publisher,
                            source.title,
                            source.url,
                            source.publication_date.isoformat()
                            if source.publication_date
                            else None,
                            source.source_type,
                            source.section,
                        ),
                    )

                connection.execute(
                    """
                    INSERT INTO event_sources (event_id, source_id, stance)
                    VALUES (?, ?, ?)
                    """,
                    (event_id, source_id, source.stance),
                )

        event = _event_detail(connection, event_id)

    if event is None:  # The row was inserted and committed above.
        raise RuntimeError("Created event could not be loaded")
    return event
