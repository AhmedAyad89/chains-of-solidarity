"""Pydantic contracts for the public API and submission validation."""

from datetime import date
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, field_validator, model_validator

from app.reference import CATEGORY_IDS, COUNTRY_BY_CODE, SOURCE_TYPE_IDS

TrustRating = Literal["verified", "corroborated", "reported", "disputed"]
Stance = Literal["supports", "disputes"]


def _required_text(value: object) -> object:
    if isinstance(value, str):
        value = value.strip()
        if not value:
            raise ValueError("must not be empty")
        return value
    return value


def _optional_text(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


def _iso_date(value: object) -> object:
    if isinstance(value, str):
        try:
            parsed = date.fromisoformat(value)
        except ValueError as error:
            raise ValueError("must be a valid ISO date in YYYY-MM-DD format") from error
        if parsed.isoformat() != value:
            raise ValueError("must be a valid ISO date in YYYY-MM-DD format")
    return value


def _citation_text(value: str | None) -> str | None:
    if value is None:
        return None
    return " ".join(value.split()).casefold()


class SourceInput(BaseModel):
    """A source needs only a URL or a free-text citation; the rest is optional."""

    publisher: str = ""
    title: str = ""
    url: str | None = None
    publication_date: date | None = None
    source_type: str = "other"
    section: str | None = None
    stance: Stance = "supports"

    @field_validator("publisher", "title", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value
    _optional_section = field_validator("section", mode="before")(_optional_text)
    _publication_date = field_validator("publication_date", mode="before")(_iso_date)

    @field_validator("url", mode="before")
    @classmethod
    def normalize_and_validate_url(cls, value: object) -> object:
        value = _optional_text(value)
        if value is None or not isinstance(value, str):
            return value

        try:
            parsed = urlsplit(value)
            hostname = parsed.hostname
        except ValueError as error:
            raise ValueError("must be a valid HTTP or HTTPS URL") from error
        if (
            parsed.scheme.lower() not in {"http", "https"}
            or not parsed.netloc
            or hostname is None
            or any(character.isspace() for character in value)
        ):
            raise ValueError("must be a valid HTTP or HTTPS URL")
        return value

    @field_validator("source_type")
    @classmethod
    def validate_source_type(cls, value: str) -> str:
        if value not in SOURCE_TYPE_IDS:
            raise ValueError("unknown source type")
        return value

    @model_validator(mode="after")
    def require_url_or_citation(self) -> "SourceInput":
        if self.url is None and not self.title and not self.publisher:
            raise ValueError("a source needs a URL or a citation")
        return self

    def url_less_identity(self) -> tuple[str | None, ...]:
        return (
            _citation_text(self.publisher),
            _citation_text(self.title),
            self.publication_date.isoformat() if self.publication_date else None,
            self.source_type,
            _citation_text(self.section),
        )


class CreateEventRequest(BaseModel):
    title: str
    summary: str
    occurred_start: date
    occurred_end: date | None = None
    country_code: str = Field(pattern=r"^[A-Z]{2}$")
    country_name: str
    region: str | None = None
    locality: str
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    category_ids: list[str] = Field(min_length=1)
    # Sources and trust are optional for the demo; unrated events are "reported".
    trust_rating: TrustRating = "reported"
    trust_rationale: str = ""
    sources: list[SourceInput] = Field(default_factory=list)

    _required_text = field_validator(
        "title", "summary", "country_name", "locality", mode="before"
    )(_required_text)

    @field_validator("trust_rationale", mode="before")
    @classmethod
    def strip_rationale(cls, value: object) -> object:
        if value is None:
            return ""
        return value.strip() if isinstance(value, str) else value
    _optional_region = field_validator("region", mode="before")(_optional_text)
    _event_dates = field_validator("occurred_start", "occurred_end", mode="before")(
        _iso_date
    )

    @model_validator(mode="after")
    def validate_event(self) -> "CreateEventRequest":
        if self.occurred_end and self.occurred_end < self.occurred_start:
            raise ValueError("occurred_end cannot precede occurred_start")

        canonical_country = COUNTRY_BY_CODE.get(self.country_code)
        if canonical_country is None:
            raise ValueError("country_code is not present in metadata")
        if self.country_name != canonical_country:
            raise ValueError("country_name must match the canonical metadata option")

        if len(set(self.category_ids)) != len(self.category_ids):
            raise ValueError("duplicate category IDs are not allowed")
        unknown_categories = set(self.category_ids).difference(CATEGORY_IDS)
        if unknown_categories:
            raise ValueError(
                f"unknown category IDs: {', '.join(sorted(unknown_categories))}"
            )

        seen_urls: set[str] = set()
        seen_url_less_citations: set[tuple[str | None, ...]] = set()
        for source in self.sources:
            if source.url is not None:
                if source.url in seen_urls:
                    raise ValueError("duplicate source URLs are not allowed")
                seen_urls.add(source.url)
            else:
                identity = source.url_less_identity()
                if identity in seen_url_less_citations:
                    raise ValueError(
                        "identical URL-less citations are not allowed in one request"
                    )
                seen_url_less_citations.add(identity)

        if self.trust_rating == "verified":
            supporting_count = sum(
                source.stance == "supports" for source in self.sources
            )
            if supporting_count < 2:
                raise ValueError(
                    "verified requires at least two distinct supporting sources"
                )

        return self


class Category(BaseModel):
    id: str
    label: str
    description: str = ""


class CountryOption(BaseModel):
    code: str
    name: str


class SourceType(BaseModel):
    id: str
    label: str


class MetadataResponse(BaseModel):
    categories: list[Category]
    countries: list[CountryOption]
    source_types: list[SourceType]


class EventSource(BaseModel):
    id: str
    publisher: str
    title: str
    url: str | None
    publication_date: str | None
    source_type: str
    section: str | None
    stance: Stance


class Correction(BaseModel):
    id: str
    description: str
    created_at: str


class EventSummary(BaseModel):
    id: str
    title: str
    occurred_start: str
    occurred_end: str | None
    country_code: str
    country_name: str
    region: str | None
    locality: str
    latitude: float
    longitude: float
    categories: list[Category]
    trust_rating: TrustRating
    source_count: int


class EventDetail(EventSummary):
    summary: str
    trust_rationale: str
    status: Literal["published"]
    sources: list[EventSource]
    corrections: list[Correction]
    created_at: str
    updated_at: str


class EventStats(BaseModel):
    event_count: int
    country_count: int
    source_count: int


class EventListResponse(BaseModel):
    items: list[EventSummary]
    stats: EventStats
