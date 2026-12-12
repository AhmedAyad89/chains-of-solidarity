import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw } from "lucide-react";
import type { StyleSpecification } from "maplibre-gl";
import Map from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import { Button } from "@/components/ui/button";

const mapStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e7e5e4" },
    },
  ],
};

type ApiStatus = "checking" | "connected" | "unavailable";

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  const checkApi = useCallback(async () => {
    setApiStatus("checking");
    try {
      const response = await fetch("/api/health");
      if (!response.ok) throw new Error("Health check failed");
      setApiStatus("connected");
    } catch {
      setApiStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    void checkApi();
  }, [checkApi]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-100">
      <Map
        initialViewState={{ longitude: 35.2, latitude: 31.9, zoom: 4 }}
        mapStyle={mapStyle}
        style={{ width: "100%", height: "100%" }}
      />

      <section className="absolute left-4 top-4 max-w-md rounded-lg border bg-background/95 p-6 shadow-lg backdrop-blur sm:left-8 sm:top-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Local demo foundation
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Chains of Solidarity
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          One visual, queryable, source-backed record of dispossession,
          occupation, and institutional complicity.
        </p>

        <div className="mt-6 flex items-center justify-between gap-4 border-t pt-4">
          <div className="flex items-center gap-2 text-sm">
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>
              API + SQLite:{" "}
              <strong className="capitalize">{apiStatus}</strong>
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void checkApi()}>
            <RefreshCw aria-hidden="true" />
            Retry
          </Button>
        </div>
      </section>
    </main>
  );
}

export default App;
