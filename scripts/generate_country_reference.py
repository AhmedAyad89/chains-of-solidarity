#!/usr/bin/env python3
"""Generate the map's country GeoJSON and backend country metadata.

Normal operation reads the bundled GeoJSON and rewrites only backend/app/countries.py.
--refresh-natural-earth intentionally downloads the pinned Natural Earth source,
standardizes the bundled geometry, and then regenerates the same backend module.
--check is offline and verifies both artifacts without modifying them.
"""

from __future__ import annotations

import argparse
from collections import Counter
import json
import math
from pathlib import Path
import re
import sys
from typing import Any, Iterator
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
ASSET_PATH = (
    ROOT
    / "frontend/src/components/map/data/natural-earth-110m-countries.geojson"
)
BACKEND_PATH = ROOT / "backend/app/countries.py"
SOURCE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "ca96624a56bd078437bca8184e78163e5039ad19/"
    "geojson/ne_110m_admin_0_countries.geojson"
)
SOURCE_COMMIT = "ca96624a56bd078437bca8184e78163e5039ad19"
LICENSE_URL = "https://www.naturalearthdata.com/about/terms-of-use/"
CODE_PATTERN = re.compile(r"^[A-Z]{2}$")
COUNTRY_NAME_OVERRIDES = {"PS": "Occupied Palestinian Territory"}


def read_json(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as source_file:
        value = json.load(source_file)
    if not isinstance(value, dict):
        raise ValueError(f"{path} does not contain a GeoJSON object")
    return value


def valid_code(value: object) -> bool:
    return isinstance(value, str) and CODE_PATTERN.fullmatch(value) is not None


def positions(geometry: dict[str, Any]) -> Iterator[tuple[float, float]]:
    """Yield and validate every position in a Polygon or MultiPolygon."""
    geometry_type = geometry.get("type")
    coordinates = geometry.get("coordinates")
    if geometry_type == "Polygon":
        polygons = [coordinates]
    elif geometry_type == "MultiPolygon":
        polygons = coordinates
    else:
        raise ValueError(f"Unsupported country geometry type: {geometry_type!r}")

    if not isinstance(polygons, list) or not polygons:
        raise ValueError("Country geometry has no polygons")

    position_count = 0
    for polygon in polygons:
        if not isinstance(polygon, list) or not polygon:
            raise ValueError("Country polygon has no linear rings")
        for ring in polygon:
            if not isinstance(ring, list) or len(ring) < 4:
                raise ValueError("Country polygon ring has fewer than four positions")
            if ring[0] != ring[-1]:
                raise ValueError("Country polygon ring is not closed")
            for position in ring:
                if (
                    not isinstance(position, list)
                    or len(position) < 2
                    or not all(
                        isinstance(ordinate, (int, float))
                        and not isinstance(ordinate, bool)
                        and math.isfinite(ordinate)
                        for ordinate in position[:2]
                    )
                ):
                    raise ValueError("Country geometry contains an invalid position")
                longitude, latitude = position[:2]
                if not -180 <= longitude <= 180 or not -90 <= latitude <= 90:
                    raise ValueError("Country geometry position is out of bounds")
                position_count += 1
                yield longitude, latitude
    if position_count == 0:
        raise ValueError("Country geometry has no positions")


def geometry_summary(feature: dict[str, Any]) -> dict[str, Any]:
    geometry = feature.get("geometry")
    if not isinstance(geometry, dict):
        raise ValueError("Country feature has no geometry object")
    points = list(positions(geometry))
    coordinates = geometry["coordinates"]
    polygons = coordinates if geometry["type"] == "MultiPolygon" else [coordinates]
    return {
        "type": geometry["type"],
        "polygon_count": len(polygons),
        "position_count": len(points),
        "bounds": [
            min(point[0] for point in points),
            min(point[1] for point in points),
            max(point[0] for point in points),
            max(point[1] for point in points),
        ],
    }


def standardize_natural_earth(source: dict[str, Any]) -> dict[str, Any]:
    source_features = source.get("features")
    if source.get("type") != "FeatureCollection" or not isinstance(
        source_features, list
    ):
        raise ValueError("Natural Earth source is not a FeatureCollection")

    candidates: list[str | None] = []
    features: list[dict[str, Any]] = []
    for source_feature in source_features:
        properties = source_feature.get("properties") or {}
        # ISO_A2_EH repairs Natural Earth's placeholder ISO_A2 values for France,
        # Norway, and Taiwan. Fall back to ISO_A2 only when it is a valid code.
        candidate = properties.get("ISO_A2_EH")
        if not valid_code(candidate):
            candidate = properties.get("ISO_A2")
        candidate = candidate if valid_code(candidate) else None
        candidates.append(candidate)

        name = properties.get("NAME_EN") or properties.get("ADMIN") or properties.get(
            "NAME"
        )
        if not isinstance(name, str) or not name.strip():
            raise ValueError("Natural Earth feature has no English country name")
        code_for_name = candidate
        if code_for_name == "PS":
            name = COUNTRY_NAME_OVERRIDES["PS"]
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "country_code": candidate,
                    "country_name": name.strip(),
                },
                "geometry": source_feature.get("geometry"),
            }
        )

    counts = Counter(code for code in candidates if code is not None)
    for feature in features:
        properties = feature["properties"]
        code = properties["country_code"]
        if code is not None and counts[code] != 1:
            properties["country_code"] = None

    return {
        "type": "FeatureCollection",
        "name": "Natural Earth 110m admin-0 countries, standardized",
        "source": SOURCE_URL,
        "source_commit": SOURCE_COMMIT,
        "license": "Natural Earth public domain",
        "license_url": LICENSE_URL,
        "features": features,
    }


def country_options(collection: dict[str, Any]) -> tuple[list[dict[str, str]], list[str]]:
    if collection.get("type") != "FeatureCollection":
        raise ValueError("Bundled country asset is not a FeatureCollection")
    features = collection.get("features")
    if not isinstance(features, list) or not features:
        raise ValueError("Bundled country asset has no features")

    candidate_codes: list[str | None] = []
    for index, feature in enumerate(features):
        if not isinstance(feature, dict) or feature.get("type") != "Feature":
            raise ValueError(f"Country feature {index} is invalid")
        properties = feature.get("properties")
        if not isinstance(properties, dict):
            raise ValueError(f"Country feature {index} has no properties")
        name = properties.get("country_name")
        if not isinstance(name, str) or not name.strip():
            raise ValueError(f"Country feature {index} has no country_name")
        code = properties.get("country_code")
        if code is not None and not valid_code(code):
            # Invalid source codes remain visible but cannot become filter options.
            code = None
        candidate_codes.append(code)
        try:
            geometry_summary(feature)
        except ValueError as error:
            raise ValueError(f"{name}: {error}") from error

    counts = Counter(code for code in candidate_codes if code is not None)
    options_by_code: dict[str, dict[str, str]] = {}
    for feature, code in zip(features, candidate_codes, strict=True):
        if code is None or counts[code] != 1:
            continue
        properties = feature["properties"]
        name = properties["country_name"].strip()
        if code == "PS":
            name = COUNTRY_NAME_OVERRIDES["PS"]
            properties["country_name"] = name
        options_by_code[code] = {"code": code, "name": name}

    options = sorted(
        options_by_code.values(), key=lambda country: (country["name"].casefold(), country["code"])
    )
    if len(options) != len(options_by_code):
        raise ValueError("Country options contain duplicate codes")

    ps_features = [
        feature
        for feature in features
        if feature["properties"].get("country_code") == "PS"
    ]
    if len(ps_features) != 1 or "PS" not in options_by_code:
        raise ValueError("Expected exactly one selectable PS country feature")
    ps_feature = ps_features[0]
    if ps_feature["properties"].get("country_name") != COUNTRY_NAME_OVERRIDES["PS"]:
        raise ValueError("PS display name override is missing")
    summary = geometry_summary(ps_feature)
    west, south, east, north = summary["bounds"]
    # A coarse sanity check against accidentally attaching another country's
    # geometry to PS. These are bounds for the bundled 110m PS polygon, not a
    # statement about legal borders or the full occupied Palestinian territory.
    if not (34.5 <= west <= east <= 35.8 and 31.0 <= south <= north <= 32.8):
        raise ValueError(f"PS geometry falls outside expected source bounds: {summary}")

    excluded = sorted(
        feature["properties"]["country_name"]
        for feature, code in zip(features, candidate_codes, strict=True)
        if code is None or counts[code] != 1
    )
    return options, [
        f"{len(features)} geometries",
        f"{len(options)} selectable unique country codes",
        f"excluded from clickability/metadata: {', '.join(excluded) or 'none'}",
        (
            "PS: Occupied Palestinian Territory; "
            f"{summary['type']}; {summary['polygon_count']} polygon(s); "
            f"{summary['position_count']} positions; bounds={summary['bounds']}"
        ),
    ]


def render_backend(countries: list[dict[str, str]]) -> str:
    lines = [
        '"""Generated country metadata; do not edit by hand.',
        "",
        "Regenerate offline with: python3 scripts/generate_country_reference.py",
        f"Natural Earth source commit: {SOURCE_COMMIT}",
        '"""',
        "",
        "COUNTRIES = (",
    ]
    for country in countries:
        code = json.dumps(country["code"], ensure_ascii=False)
        name = json.dumps(country["name"], ensure_ascii=False)
        lines.append(f'    {{"code": {code}, "name": {name}}},')
    lines.extend((")", ""))
    return "\n".join(lines)


def write_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--refresh-natural-earth",
        action="store_true",
        help="download the pinned Natural Earth GeoJSON and rebuild both artifacts",
    )
    mode.add_argument(
        "--check",
        action="store_true",
        help="offline validation; fail if backend metadata is stale",
    )
    arguments = parser.parse_args()

    if arguments.refresh_natural_earth:
        with urlopen(SOURCE_URL, timeout=60) as response:
            source = json.load(response)
        collection = standardize_natural_earth(source)
        write_json(ASSET_PATH, collection)
    else:
        collection = read_json(ASSET_PATH)

    countries, summary = country_options(collection)
    rendered = render_backend(countries)
    if arguments.check:
        if not BACKEND_PATH.exists() or BACKEND_PATH.read_text(encoding="utf-8") != rendered:
            print(
                "Country reference check failed: backend/app/countries.py is stale.",
                file=sys.stderr,
            )
            return 1
    else:
        BACKEND_PATH.parent.mkdir(parents=True, exist_ok=True)
        BACKEND_PATH.write_text(rendered, encoding="utf-8")

    print("Country reference OK" if arguments.check else "Country reference generated")
    for line in summary:
        print(f"- {line}")
    if not arguments.check:
        print(f"- map asset: {ASSET_PATH.relative_to(ROOT)}")
        print(f"- backend metadata: {BACKEND_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
