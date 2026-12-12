"""Fixed reference data shared by validation and metadata responses."""

from app.countries import COUNTRIES

CATEGORY_IDS = (
    "land_confiscation",
    "settler_state_violence",
    "demolitions",
    "forced_displacement",
    "tourism_normalization",
    "corporate_institutional_complicity",
)

SOURCE_TYPES = (
    {"id": "local_report", "label": "Report by locals"},
    {"id": "local_news", "label": "Local news citation"},
    {"id": "international_court", "label": "International court finding"},
    {"id": "un_body", "label": "UN body"},
    {"id": "human_rights_org", "label": "Human-rights organization"},
    {"id": "journalism", "label": "Other journalism"},
    {"id": "primary_document", "label": "Primary document"},
    {"id": "other", "label": "Other source"},
)

# Generated once from the map's bundled Natural Earth reference. No geography
# package or data-file read is needed by the API at runtime.
COUNTRY_BY_CODE = {country["code"]: country["name"] for country in COUNTRIES}
SOURCE_TYPE_IDS = frozenset(source_type["id"] for source_type in SOURCE_TYPES)
