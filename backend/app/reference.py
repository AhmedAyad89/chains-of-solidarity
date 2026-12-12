"""Fixed reference data shared by validation and metadata responses."""

from app.countries import COUNTRIES

CATEGORIES = (
    {
        "id": "strategic_acquisition",
        "label": "Strategic acquisition",
        "description": "Legal purchase of land that is then used for exclusive purposes.",
    },
    {
        "id": "planned_gentrification",
        "label": "Planned gentrification",
        "description": (
            "Using economic privilege to own properties at the expense of locals,"
            " e.g. Airbnb listings."
        ),
    },
    {
        "id": "tourist_violence",
        "label": "Tourist violence",
        "description": "Israeli violence abroad.",
    },
    {
        "id": "crime_endorsement",
        "label": "Crime endorsement",
        "description": "Events, congresses, and settlement real estate.",
    },
    {
        "id": "militarization",
        "label": "Militarization",
        "description": "Using land for the presence of militarized personnel.",
    },
)
CATEGORY_IDS = tuple(category["id"] for category in CATEGORIES)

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
