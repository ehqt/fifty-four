import * as maplibregl from "maplibre-gl";
import type { MapGeoJSONFeature, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { MapData } from "../data";
import type { Selection } from "../state/url";

maplibregl.setWorkerUrl(new URL(`${import.meta.env.BASE_URL}vendor/maplibre-gl-worker.mjs`, window.location.href).href);

// Colours mirror the CSS tokens in styles.css (MapLibre needs literal values).
const C = {
  ground: "#0E131A",
  context: "#161C24",
  land: "#28323F",
  landHover: "#3B4A5C",
  country: "#1F6F68",
  dash: "#D9DEE5",
  otherLand: "#232C38",
};

// No basemap tiles and no glyph server: everything drawn is our own data.
const STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "ground", type: "background", paint: { "background-color": C.ground } }],
};

const AFRICA_BOUNDS: [[number, number], [number, number]] = [[-26, -36], [58, 38]];

type Props = {
  data: MapData;
  selection: Selection;
  onSelect: (sel: Selection) => void;
};

export function MapView({ data, selection, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const labelsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const selectedRef = useRef<{ source: string; id: string } | null>(null);
  const [ready, setReady] = useState(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!container.current) return;
    const hasHash = window.location.hash.includes("map=");
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE,
      bounds: hasHash ? undefined : AFRICA_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      hash: "map",
      minZoom: 1.5,
      maxZoom: 7,
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Made with Natural Earth" }));
    mapRef.current = map;

    map.on("load", () => {
      map.addSource("context", { type: "geojson", data: data.context });
      map.addSource("land", { type: "geojson", data: data.land, promoteId: "id" });
      map.addSource("countries", { type: "geojson", data: data.countries, promoteId: "iso3" });
      map.addSource("disputes", { type: "geojson", data: data.disputes, promoteId: "id" });

      map.addLayer({ id: "context", type: "fill", source: "context", paint: { "fill-color": C.context } });
      map.addLayer({ id: "land", type: "fill", source: "land", paint: { "fill-color": C.otherLand } });
      map.addLayer({
        id: "countries-fill",
        type: "fill",
        source: "countries",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false], C.country,
            ["boolean", ["feature-state", "hover"], false], C.landHover,
            C.land,
          ],
        },
      });
      map.addLayer({
        id: "countries-line",
        type: "line",
        source: "countries",
        paint: { "line-color": C.ground, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.6, 6, 1.4] },
      });
      map.addLayer({
        id: "disputes-fill",
        type: "fill",
        source: "disputes",
        paint: {
          "fill-color": C.dash,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 0.22,
            ["boolean", ["feature-state", "hover"], false], 0.12,
            0.02,
          ],
        },
      });
      map.addLayer({
        id: "disputes-line",
        type: "line",
        source: "disputes",
        paint: {
          "line-color": C.dash,
          "line-width": ["interpolate", ["linear"], ["zoom"], 2, 1, 6, 1.8],
          "line-dasharray": [2, 2],
        },
      });

      addLabels(map, data, labelsRef.current);
      wireInteraction(map, onSelectRef);
      setReady(true);
    });

    return () => {
      setReady(false);
      map.remove();
      mapRef.current = null;
      selectedRef.current = null;
      labelsRef.current.clear();
    };
  }, [data]);

  // Reflect the selection (from clicks or the URL) on the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (selectedRef.current) map.setFeatureState(selectedRef.current, { selected: false });
    selectedRef.current = selection
      ? { source: selection.kind === "country" ? "countries" : "disputes", id: selection.id }
      : null;
    if (selectedRef.current) map.setFeatureState(selectedRef.current, { selected: true });
    labelsRef.current.forEach((el, iso3) =>
      el.classList.toggle("is-selected", selection?.kind === "country" && selection.id === iso3),
    );
  }, [selection, ready]);

  return <div ref={container} className="map" role="region" aria-label="Map of Africa. Select a country or contested area." />;
}

function addLabels(map: maplibregl.Map, data: MapData, labels: Map<string, HTMLDivElement>) {
  for (const f of data.countries.features) {
    const { iso3, name, label_x, label_y, labelrank } = f.properties;
    const el = document.createElement("div");
    el.className = "map-label";
    el.textContent = name;
    el.dataset.rank = String(labelrank);
    labels.set(iso3, el);
    new maplibregl.Marker({ element: el }).setLngLat([label_x, label_y]).addTo(map);
  }
  const update = () => {
    const z = map.getZoom();
    labels.forEach((el) => {
      // Natural Earth's LABELRANK: lower = more prominent.
      el.style.display = Number(el.dataset.rank) <= z + 0.6 ? "" : "none";
    });
  };
  map.on("zoom", update);
  update();
}

function wireInteraction(map: maplibregl.Map, onSelect: { current: (s: Selection) => void }) {
  let hovered: { source: string; id: string | number } | null = null;

  // Contested areas sit on top and win over the country underneath.
  const pick = (point: maplibregl.PointLike): MapGeoJSONFeature | undefined =>
    map.queryRenderedFeatures(point, { layers: ["disputes-fill", "countries-fill"] })[0];

  map.on("mousemove", (e) => {
    const f = pick(e.point);
    const next = f && f.id !== undefined ? { source: f.source, id: f.id } : null;
    if (hovered && (!next || next.source !== hovered.source || next.id !== hovered.id)) {
      map.setFeatureState(hovered, { hover: false });
    }
    if (next) map.setFeatureState(next, { hover: true });
    hovered = next;
    map.getCanvas().style.cursor = next ? "pointer" : "";
  });
  map.on("mouseout", () => {
    if (hovered) map.setFeatureState(hovered, { hover: false });
    hovered = null;
  });
  map.on("click", (e) => {
    const f = pick(e.point);
    if (!f || f.id === undefined) return onSelect.current(null);
    onSelect.current(
      f.source === "disputes" ? { kind: "dispute", id: String(f.id) } : { kind: "country", id: String(f.id) },
    );
  });
}
