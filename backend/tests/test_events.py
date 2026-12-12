import json
import sqlite3
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import main
from app.reference import CATEGORY_IDS, SOURCE_TYPES


def source_payload(**overrides: Any) -> dict[str, Any]:
    source = {
        "publisher": "Local testimony collective",
        "title": "Illustrative first-hand account",
        "url": None,
        "publication_date": "2024-01-09",
        "source_type": "local_report",
        "section": "Page 1",
        "stance": "supports",
    }
    source.update(overrides)
    return source


def event_payload(**overrides: Any) -> dict[str, Any]:
    event = {
        "title": "Illustrative API test event",
        "summary": "Synthetic test data; not a real-world allegation.",
        "occurred_start": "2024-01-10",
        "occurred_end": None,
        "country_code": "PS",
        "country_name": "Occupied Palestinian Territory",
        "region": "Test region",
        "locality": "Test locality",
        "latitude": 31.5,
        "longitude": 34.4,
        "category_ids": ["strategic_acquisition"],
        "trust_rating": "reported",
        "trust_rationale": "Synthetic rationale for an isolated API test.",
        "sources": [source_payload()],
    }
    event.update(overrides)
    return event


def create_event(client: TestClient, **overrides: Any) -> dict[str, Any]:
    response = client.post("/api/events", json=event_payload(**overrides))
    assert response.status_code == 201, response.text
    return response.json()


def database_counts() -> dict[str, int]:
    with sqlite3.connect(main.DATABASE_PATH) as connection:
        return {
            table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("events", "event_categories", "sources", "event_sources")
        }


def assert_validation_error(response) -> None:
    assert response.status_code == 422, response.text
    issues = response.json()["detail"]
    assert isinstance(issues, list) and issues
    assert all({"loc", "msg", "type"}.issubset(issue) for issue in issues)


def test_metadata_and_empty_event_list(client: TestClient) -> None:
    metadata_response = client.get("/api/metadata")

    assert metadata_response.status_code == 200
    metadata = metadata_response.json()
    assert [category["id"] for category in metadata["categories"]] == list(
        CATEGORY_IDS
    )
    assert [item["id"] for item in metadata["source_types"]] == [
        item["id"] for item in SOURCE_TYPES
    ]
    assert {country["code"] for country in metadata["countries"]} >= {"PS"}
    assert next(
        country for country in metadata["countries"] if country["code"] == "PS"
    )["name"] == "Occupied Palestinian Territory"

    response = client.get("/api/events")

    assert response.status_code == 200
    assert response.json() == {
        "items": [],
        "stats": {"event_count": 0, "country_count": 0, "source_count": 0},
    }


def test_create_and_get_event_with_url_less_local_report(client: TestClient) -> None:
    created = create_event(
        client,
        title="  Illustrative local report event  ",
        region="   ",
        locality="  Example locality  ",
        category_ids=["strategic_acquisition", "planned_gentrification"],
        sources=[
            source_payload(
                publisher="  Local witnesses  ",
                title="  Unpublished account  ",
                url="   ",
                publication_date=None,
                section="  ",
            )
        ],
    )

    assert created["title"] == "Illustrative local report event"
    assert created["locality"] == "Example locality"
    assert created["region"] is None
    assert created["status"] == "published"
    assert created["corrections"] == []
    assert created["source_count"] == 1
    assert [category["id"] for category in created["categories"]] == [
        "strategic_acquisition",
        "planned_gentrification",
    ]
    assert created["sources"] == [
        {
            "id": created["sources"][0]["id"],
            "publisher": "Local witnesses",
            "title": "Unpublished account",
            "url": None,
            "publication_date": None,
            "source_type": "local_report",
            "section": None,
            "stance": "supports",
        }
    ]
    assert created["created_at"].endswith("+00:00")
    assert created["created_at"] == created["updated_at"]

    detail_response = client.get(f"/api/events/{created['id']}")
    assert detail_response.status_code == 200
    assert detail_response.json() == created

    list_response = client.get("/api/events")
    assert list_response.status_code == 200
    body = list_response.json()
    assert body["stats"] == {
        "event_count": 1,
        "country_count": 1,
        "source_count": 1,
    }
    assert len(body["items"]) == 1
    assert body["items"][0]["id"] == created["id"]
    assert body["items"][0]["source_count"] == 1
    assert "sources" not in body["items"][0]
    assert "summary" not in body["items"][0]


def test_url_less_sources_are_never_reused_across_events(client: TestClient) -> None:
    first = create_event(client, title="First illustrative event")
    second = create_event(client, title="Second illustrative event")

    assert first["sources"][0]["url"] is None
    assert second["sources"][0]["url"] is None
    assert first["sources"][0]["id"] != second["sources"][0]["id"]
    assert client.get("/api/events").json()["stats"]["source_count"] == 2


def test_exact_url_reuses_source_and_preserves_original_metadata(
    client: TestClient,
) -> None:
    original_source = source_payload(
        publisher="Original publisher",
        title="Original report title",
        url="  https://example.test/report  ",
        publication_date="2024-01-01",
        source_type="local_news",
        section="Original section",
    )
    first = create_event(client, sources=[original_source])
    second = create_event(
        client,
        title="Second event with the same citation",
        sources=[
            source_payload(
                publisher="Replacement publisher ignored",
                title="Replacement title ignored",
                url="https://example.test/report",
                publication_date="2025-02-02",
                source_type="other",
                section=None,
                stance="disputes",
            )
        ],
    )

    reused = second["sources"][0]
    assert reused["id"] == first["sources"][0]["id"]
    assert reused["publisher"] == "Original publisher"
    assert reused["title"] == "Original report title"
    assert reused["publication_date"] == "2024-01-01"
    assert reused["source_type"] == "local_news"
    assert reused["section"] == "Original section"
    assert reused["stance"] == "disputes"
    assert client.get("/api/events").json()["stats"] == {
        "event_count": 2,
        "country_count": 1,
        "source_count": 1,
    }

    different_url = create_event(
        client,
        title="A different URL is a different source",
        sources=[source_payload(url="https://example.test/report/")],
    )
    assert different_url["sources"][0]["id"] != reused["id"]
    assert client.get("/api/events").json()["stats"]["source_count"] == 2


@pytest.mark.parametrize(
    "sources",
    [
        [
            source_payload(url=" https://example.test/duplicate "),
            source_payload(
                title="Different metadata does not avoid URL duplication",
                url="https://example.test/duplicate",
            ),
        ],
        [
            source_payload(publisher="  Local   Witness ", section=" Page 1 "),
            source_payload(publisher="local witness", section="page 1"),
        ],
    ],
)
def test_duplicate_sources_return_422_without_partial_records(
    client: TestClient, sources: list[dict[str, Any]]
) -> None:
    response = client.post("/api/events", json=event_payload(sources=sources))

    assert_validation_error(response)
    assert database_counts() == {
        "events": 0,
        "event_categories": 0,
        "sources": 0,
        "event_sources": 0,
    }


def test_verified_requires_two_distinct_supporting_sources(client: TestClient) -> None:
    invalid = client.post(
        "/api/events",
        json=event_payload(
            trust_rating="verified",
            sources=[
                source_payload(title="Supporting account"),
                source_payload(title="Disputing account", stance="disputes"),
            ],
        ),
    )
    assert_validation_error(invalid)
    assert database_counts()["events"] == 0

    created = create_event(
        client,
        trust_rating="verified",
        sources=[
            source_payload(title="First independent test citation"),
            source_payload(title="Second independent test citation"),
        ],
    )
    assert created["trust_rating"] == "verified"
    assert created["source_count"] == 2
    assert database_counts() == {
        "events": 1,
        "event_categories": 1,
        "sources": 2,
        "event_sources": 2,
    }


@pytest.mark.parametrize(
    "overrides",
    [
        {"title": "   "},
        {"summary": ""},
        {"locality": "  "},
        {"country_code": "ps"},
        {"country_code": "ZZ"},
        {"country_name": "Noncanonical name"},
        {"latitude": 90.01},
        {"longitude": -180.01},
        {"latitude": "NaN"},
        {"longitude": "Infinity"},
        {"occurred_start": "2024-02-30"},
        {"occurred_start": "20240110"},
        {"occurred_start": "2024-01-10", "occurred_end": "2024-01-09"},
        {"category_ids": []},
        {"category_ids": ["strategic_acquisition", "strategic_acquisition"]},
        {"category_ids": ["unknown_category"]},
    ],
)
def test_invalid_event_fields_return_standard_422_and_rollback(
    client: TestClient, overrides: dict[str, Any]
) -> None:
    response = client.post("/api/events", json=event_payload(**overrides))

    assert_validation_error(response)
    assert database_counts() == {
        "events": 0,
        "event_categories": 0,
        "sources": 0,
        "event_sources": 0,
    }


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("latitude", float("nan")),
        ("longitude", float("inf")),
        ("longitude", float("-inf")),
    ],
)
def test_non_finite_json_coordinates_return_json_safe_422(
    client: TestClient, field: str, value: float
) -> None:
    payload = event_payload(**{field: value})
    response = client.post(
        "/api/events",
        content=json.dumps(payload),
        headers={"content-type": "application/json"},
    )

    assert_validation_error(response)
    assert database_counts()["events"] == 0
    assert database_counts()["sources"] == 0


@pytest.mark.parametrize(
    "source_overrides",
    [
        {"publisher": "  ", "title": "", "url": None},
        {"source_type": "unknown_source_type"},
        {"url": "ftp://example.test/report"},
        {"url": "https://"},
        {"publication_date": "01/09/2024"},
    ],
)
def test_invalid_sources_return_standard_422_and_rollback(
    client: TestClient, source_overrides: dict[str, Any]
) -> None:
    response = client.post(
        "/api/events",
        json=event_payload(sources=[source_payload(**source_overrides)]),
    )

    assert_validation_error(response)
    assert database_counts()["events"] == 0
    assert database_counts()["sources"] == 0


def test_category_country_and_search_filters_have_deduplicated_stats(
    client: TestClient,
) -> None:
    first = create_event(
        client,
        title="Alpha illustrative marker",
        occurred_start="2024-01-01",
        locality="Alpha locality",
        region="Northern test region",
        category_ids=["strategic_acquisition", "planned_gentrification"],
        sources=[
            source_payload(title="First test citation"),
            source_payload(title="Second test citation"),
        ],
    )
    second = create_event(
        client,
        title="Beta illustrative marker",
        occurred_start="2025-01-01",
        locality="Beta locality",
        region=None,
        category_ids=["strategic_acquisition"],
        sources=[source_payload(title="Third test citation")],
    )

    response = client.get(
        "/api/events",
        params=[("category", "strategic_acquisition"), ("category", "planned_gentrification")],
    )
    assert response.status_code == 200
    body = response.json()
    assert [item["id"] for item in body["items"]] == [second["id"], first["id"]]
    assert body["stats"] == {
        "event_count": 2,
        "country_count": 1,
        "source_count": 3,
    }

    combined = client.get(
        "/api/events",
        params={
            "category": "planned_gentrification",
            "country": "PS",
            "q": "  ALPHA  ",
        },
    ).json()
    assert [item["id"] for item in combined["items"]] == [first["id"]]
    assert combined["stats"] == {
        "event_count": 1,
        "country_count": 1,
        "source_count": 2,
    }

    for query in ("alpha locality", "northern test"):
        search_result = client.get("/api/events", params={"q": query}).json()
        assert [item["id"] for item in search_result["items"]] == [first["id"]]

    country_search = client.get(
        "/api/events", params={"q": "palestinian territory"}
    ).json()
    assert [item["id"] for item in country_search["items"]] == [
        second["id"],
        first["id"],
    ]

    no_country_match = client.get(
        "/api/events", params={"country": "IL"}
    ).json()
    assert no_country_match == {
        "items": [],
        "stats": {"event_count": 0, "country_count": 0, "source_count": 0},
    }


def test_unpublished_and_unknown_events_are_not_visible(client: TestClient) -> None:
    created = create_event(client)
    with sqlite3.connect(main.DATABASE_PATH) as connection:
        connection.execute(
            "UPDATE events SET status = 'draft' WHERE id = ?", (created["id"],)
        )

    assert client.get(f"/api/events/{created['id']}").status_code == 404
    assert client.get("/api/events/not-a-real-id").status_code == 404
    assert client.get("/api/events").json() == {
        "items": [],
        "stats": {"event_count": 0, "country_count": 0, "source_count": 0},
    }


def test_detail_includes_logged_corrections(client: TestClient) -> None:
    created = create_event(client)
    with sqlite3.connect(main.DATABASE_PATH) as connection:
        connection.execute(
            """
            INSERT INTO corrections (id, event_id, description, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                "correction-1",
                created["id"],
                "Corrected a synthetic test value.",
                "2024-01-11T00:00:00+00:00",
            ),
        )

    detail = client.get(f"/api/events/{created['id']}").json()
    assert detail["corrections"] == [
        {
            "id": "correction-1",
            "description": "Corrected a synthetic test value.",
            "created_at": "2024-01-11T00:00:00+00:00",
        }
    ]


def test_sources_and_trust_are_optional(client: TestClient) -> None:
    payload = event_payload()
    del payload["trust_rating"], payload["trust_rationale"]
    payload["sources"] = []
    response = client.post("/api/events", json=payload)
    assert response.status_code == 201, response.text
    created = response.json()
    assert created["trust_rating"] == "reported"
    assert created["trust_rationale"] == ""
    assert created["sources"] == []


def test_url_only_source_is_accepted(client: TestClient) -> None:
    created = create_event(
        client, sources=[{"url": "https://example.test/only-a-link"}]
    )
    source = created["sources"][0]
    assert source["url"] == "https://example.test/only-a-link"
    assert source["source_type"] == "other"
    assert source["stance"] == "supports"
