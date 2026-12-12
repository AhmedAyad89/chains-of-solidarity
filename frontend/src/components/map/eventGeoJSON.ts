import type { FeatureCollection, Point } from "geojson";

import type { EventSummary } from "@/types/events";

export type EventFeatureProperties = {
  event_id: string;
  title: string;
  country_code: string;
  country_name: string;
  trust_rating: EventSummary["trust_rating"];
};

export type EventFeatureCollection = FeatureCollection<
  Point,
  EventFeatureProperties
>;

/** Convert API summaries directly; this module contains no fixtures or adapters. */
export function eventsToGeoJSON(
  events: EventSummary[],
): EventFeatureCollection {
  return {
    type: "FeatureCollection",
    features: events.map((event) => ({
      type: "Feature",
      id: event.id,
      geometry: {
        type: "Point",
        coordinates: [event.longitude, event.latitude],
      },
      properties: {
        event_id: event.id,
        title: event.title,
        country_code: event.country_code,
        country_name: event.country_name,
        trust_rating: event.trust_rating,
      },
    })),
  };
}
