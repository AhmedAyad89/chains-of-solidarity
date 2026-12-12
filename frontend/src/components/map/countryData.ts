import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

import type { CountryOption } from "@/types/events";

import countriesText from "./data/natural-earth-110m-countries.geojson?raw";

export type CountryFeatureProperties = {
  country_code: string | null;
  country_name: string;
};

export type CountryFeatureCollection = FeatureCollection<
  Polygon | MultiPolygon,
  CountryFeatureProperties
>;

/** Local, simplified Natural Earth 110m polygons; no runtime geography request. */
export const COUNTRIES_GEOJSON = JSON.parse(
  countriesText,
) as CountryFeatureCollection;

const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;
const codeCounts = new Map<string, number>();

for (const feature of COUNTRIES_GEOJSON.features) {
  const code = feature.properties.country_code;
  if (code && COUNTRY_CODE_PATTERN.test(code)) {
    codeCounts.set(code, (codeCounts.get(code) ?? 0) + 1);
  }
}

/**
 * The frontend equivalent of backend/app/countries.py. Keeping this derivation
 * next to the geometry prevents an invalid or duplicated code being clickable.
 */
export const COUNTRY_OPTIONS: CountryOption[] = COUNTRIES_GEOJSON.features
  .filter((feature) => {
    const code = feature.properties.country_code;
    return (
      code !== null &&
      COUNTRY_CODE_PATTERN.test(code) &&
      codeCounts.get(code) === 1
    );
  })
  .map((feature) => ({
    code: feature.properties.country_code as string,
    name:
      feature.properties.country_code === "PS"
        ? "Occupied Palestinian Territory"
        : feature.properties.country_name,
  }))
  .sort(
    (left, right) =>
      left.name.localeCompare(right.name) || left.code.localeCompare(right.code),
  );

export const SELECTABLE_COUNTRY_CODES: ReadonlySet<string> = new Set(
  COUNTRY_OPTIONS.map((country) => country.code),
);

export function isSelectableCountryCode(value: unknown): value is string {
  return typeof value === "string" && SELECTABLE_COUNTRY_CODES.has(value);
}
