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

// Natural Earth 110m omits the Gaza Strip from PS (it falls inside Israel's
// polygon). Add a simplified Gaza outline to PS and draw PS last so it sits on
// top and receives clicks there.
const GAZA_STRIP_RING: [number, number][] = [
  [34.2165, 31.323],
  [34.333, 31.411],
  [34.49, 31.596],
  [34.567, 31.544],
  [34.43, 31.4],
  [34.2675, 31.2195],
  [34.2165, 31.323],
];

const psIndex = COUNTRIES_GEOJSON.features.findIndex(
  (feature) => feature.properties.country_code === "PS",
);
if (psIndex !== -1) {
  const [ps] = COUNTRIES_GEOJSON.features.splice(psIndex, 1);
  const existing =
    ps.geometry.type === "Polygon"
      ? [ps.geometry.coordinates]
      : ps.geometry.coordinates;
  ps.geometry = {
    type: "MultiPolygon",
    coordinates: [...existing, [GAZA_STRIP_RING]],
  };
  COUNTRIES_GEOJSON.features.push(ps);
}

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
