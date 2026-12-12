import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, StyleSpecification } from "maplibre-gl";
import Map, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
} from "react-map-gl/maplibre";
import type {
  MapGeoJSONFeature,
  MapLayerMouseEvent,
  MapRef,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import type { EventSummary } from "@/types/events";

import {
  COUNTRIES_GEOJSON,
  isSelectableCountryCode,
} from "./countryData";
import { eventsToGeoJSON } from "./eventGeoJSON";

export type EventMapProps = {
  events: EventSummary[];
  selectedEventId: string | null;
  selectedCountryCode: string | null;
  focusTarget: {
    key: string;
    longitude: number;
    latitude: number;
  } | null;
  onEventSelect: (id: string) => void;
  onCountrySelect: (countryCode: string) => void;
};

const COUNTRY_SOURCE_ID = "natural-earth-countries";
const EVENT_SOURCE_ID = "documented-events";
const COUNTRY_FILL_LAYER = "country-fill";
const COUNTRY_HOVER_LAYER = "country-hover";
const COUNTRY_SELECTED_LAYER = "country-selected";
const CLUSTER_LAYER = "event-clusters";
const EVENT_POINT_LAYER = "event-points";
const INTERACTIVE_LAYER_IDS = [
  EVENT_POINT_LAYER,
  CLUSTER_LAYER,
  COUNTRY_FILL_LAYER,
];
const MAX_MAP_ZOOM = 16;
const DETAIL_FOCUS_ZOOM = 6;

/**
 * A network-free style. MapLibre 5 draws the numeric cluster-label glyphs
 * locally with TinySDF when no glyphs URL is configured.
 */
const LOCAL_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "neutral-background",
      type: "background",
      paint: { "background-color": "#e9ede6" },
    },
  ],
};

const INITIAL_VIEW_STATE = {
  longitude: 20,
  latitude: 25,
  zoom: 1.25,
};

const MAP_ATTRIBUTION = [
  '<a href="https://maplibre.org/" target="_blank" rel="noopener noreferrer">MapLibre</a>',
  '<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a> (<a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener noreferrer">public domain</a>)',
];

export function EventMap({
  events,
  selectedEventId,
  selectedCountryCode,
  focusTarget,
  onEventSelect,
  onCountrySelect,
}: EventMapProps) {
  const mapRef = useRef<MapRef>(null);
  const lastFocusedKeyRef = useRef<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredCountryCode, setHoveredCountryCode] = useState<string | null>(
    null,
  );
  const [cursor, setCursor] = useState<"grab" | "pointer">("grab");
  const eventGeoJSON = useMemo(() => eventsToGeoJSON(events), [events]);

  useEffect(() => {
    if (
      !mapLoaded ||
      !focusTarget ||
      lastFocusedKeyRef.current === focusTarget.key
    ) {
      return;
    }

    const map = mapRef.current?.getMap();
    if (!map) {
      return;
    }
    if (
      !Number.isFinite(focusTarget.longitude) ||
      !Number.isFinite(focusTarget.latitude)
    ) {
      return;
    }

    // Mark before starting the animation so rerenders cannot focus this key twice.
    lastFocusedKeyRef.current = focusTarget.key;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    map.easeTo({
      center: [focusTarget.longitude, focusTarget.latitude],
      zoom: Math.max(map.getZoom(), DETAIL_FOCUS_ZOOM),
      duration: reduceMotion ? 0 : 750,
    });
  }, [focusTarget, mapLoaded]);

  const zoomToCluster = useCallback(async (feature: MapGeoJSONFeature) => {
    const clusterId = feature.properties?.cluster_id;
    if (
      typeof clusterId !== "number" ||
      feature.geometry.type !== "Point"
    ) {
      return;
    }

    const [longitude, latitude] = feature.geometry.coordinates;
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      return;
    }

    const map = mapRef.current?.getMap();
    const source = map?.getSource(EVENT_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    if (!map || !source || source.type !== "geojson") {
      return;
    }

    try {
      const expansionZoom = await source.getClusterExpansionZoom(clusterId);
      mapRef.current?.getMap().easeTo({
        center: [longitude, latitude],
        zoom: Math.min(expansionZoom, MAX_MAP_ZOOM),
        duration: 450,
      });
    } catch {
      // A source can be replaced while its asynchronous cluster query is pending.
      // Keep the click useful by applying a bounded local zoom fallback.
      const currentMap = mapRef.current?.getMap();
      currentMap?.easeTo({
        center: [longitude, latitude],
        zoom: Math.min(currentMap.getZoom() + 2, MAX_MAP_ZOOM),
        duration: 450,
      });
    }
  }, []);

  const handleClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0];
      if (!feature) {
        return;
      }

      if (feature.layer.id === EVENT_POINT_LAYER) {
        const eventId = feature.properties?.event_id;
        if (typeof eventId === "string") {
          onEventSelect(eventId);
        }
        return;
      }

      if (feature.layer.id === CLUSTER_LAYER) {
        void zoomToCluster(feature);
        return;
      }

      if (feature.layer.id === COUNTRY_FILL_LAYER) {
        const countryCode = feature.properties?.country_code;
        if (
          isSelectableCountryCode(countryCode) &&
          countryCode !== selectedCountryCode
        ) {
          onCountrySelect(countryCode);
        }
      }
    },
    [onCountrySelect, onEventSelect, selectedCountryCode, zoomToCluster],
  );

  const handleMouseMove = useCallback((event: MapLayerMouseEvent) => {
    const topFeature = event.features?.[0];
    const countryFeature = event.features?.find(
      (feature) => feature.layer.id === COUNTRY_FILL_LAYER,
    );
    const countryCode = countryFeature?.properties?.country_code;
    const selectableCountryCode = isSelectableCountryCode(countryCode)
      ? countryCode
      : null;

    setHoveredCountryCode(selectableCountryCode);
    setCursor(
      topFeature?.layer.id === EVENT_POINT_LAYER ||
        topFeature?.layer.id === CLUSTER_LAYER ||
        selectableCountryCode !== null
        ? "pointer"
        : "grab",
    );
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHoveredCountryCode(null);
    setCursor("grab");
  }, []);

  return (
    <section
      aria-label="Interactive map of documented events"
      className="relative isolate h-full min-h-80 w-full overflow-hidden bg-[#e9ede6]"
    >
      <Map
        ref={mapRef}
        mapStyle={LOCAL_MAP_STYLE}
        initialViewState={INITIAL_VIEW_STATE}
        minZoom={0.75}
        maxZoom={MAX_MAP_ZOOM}
        maxPitch={0}
        dragRotate={false}
        renderWorldCopies={false}
        attributionControl={false}
        interactiveLayerIds={INTERACTIVE_LAYER_IDS}
        cursor={cursor}
        onLoad={() => setMapLoaded(true)}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <Source
          id={COUNTRY_SOURCE_ID}
          type="geojson"
          data={COUNTRIES_GEOJSON}
        >
          <Layer
            id={COUNTRY_FILL_LAYER}
            type="fill"
            paint={{
              "fill-color": "#d5dbd1",
              "fill-opacity": 0.92,
            }}
          />
          <Layer
            id={COUNTRY_HOVER_LAYER}
            type="fill"
            filter={[
              "==",
              ["get", "country_code"],
              hoveredCountryCode ?? "",
            ]}
            paint={{
              "fill-color": "#b8cec0",
              "fill-opacity": 0.95,
            }}
          />
          <Layer
            id={COUNTRY_SELECTED_LAYER}
            type="fill"
            filter={[
              "==",
              ["get", "country_code"],
              selectedCountryCode ?? "",
            ]}
            paint={{
              "fill-color": "#82aa94",
              "fill-opacity": 0.95,
            }}
          />
          <Layer
            id="country-boundaries"
            type="line"
            paint={{
              "line-color": "#f7f5f0",
              "line-width": 0.8,
              "line-opacity": 0.95,
            }}
          />
          <Layer
            id="country-selected-boundary"
            type="line"
            filter={[
              "==",
              ["get", "country_code"],
              selectedCountryCode ?? "",
            ]}
            paint={{
              "line-color": "#2f5d50",
              "line-width": 1.6,
              "line-opacity": 1,
            }}
          />
        </Source>

        <Source
          id={EVENT_SOURCE_ID}
          type="geojson"
          data={eventGeoJSON}
          cluster={true}
          clusterRadius={48}
          clusterMaxZoom={14}
        >
          <Layer
            id={CLUSTER_LAYER}
            type="circle"
            filter={["has", "point_count"]}
            paint={{
              "circle-color": "#a63d2f",
              "circle-opacity": 0.88,
              "circle-radius": [
                "step",
                ["get", "point_count"],
                15,
                5,
                19,
                20,
                24,
                100,
                30,
              ],
              "circle-stroke-color": "#f7f5f0",
              "circle-stroke-width": 2,
            }}
          />
          <Layer
            id="event-cluster-counts"
            type="symbol"
            filter={["has", "point_count"]}
            layout={{
              "text-field": ["get", "point_count_abbreviated"],
              "text-font": ["sans-serif"],
              "text-size": 12,
              "text-allow-overlap": true,
            }}
            paint={{ "text-color": "#ffffff" }}
          />
          <Layer
            id="event-point-selected-halo"
            type="circle"
            filter={[
              "all",
              ["!", ["has", "point_count"]],
              ["==", ["get", "event_id"], selectedEventId ?? ""],
            ]}
            paint={{
              "circle-color": "#1f2a24",
              "circle-opacity": 0.22,
              "circle-radius": 15,
            }}
          />
          <Layer
            id={EVENT_POINT_LAYER}
            type="circle"
            filter={["!", ["has", "point_count"]]}
            paint={{
              "circle-color": [
                "case",
                ["==", ["get", "event_id"], selectedEventId ?? ""],
                "#1f2a24",
                "#a63d2f",
              ],
              "circle-radius": [
                "case",
                ["==", ["get", "event_id"], selectedEventId ?? ""],
                8,
                6,
              ],
              "circle-stroke-color": "#f7f5f0",
              "circle-stroke-width": 2,
            }}
          />
        </Source>

        <NavigationControl position="top-right" showCompass={false} />
        <AttributionControl
          position="bottom-right"
          compact={false}
          customAttribution={MAP_ATTRIBUTION}
        />
      </Map>
    </section>
  );
}

export default EventMap;
