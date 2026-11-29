import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, FeatureIdentifier, MapGeoJSONFeature, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MultiPolygon, Polygon } from "geojson";
import { useEffect, useRef, useState } from "react";
import { isIndependent, kinOf, type MapData, type MapEvent, type PeoplesData } from "../data";
import { SNAPSHOT_YEAR, type Lens, type Selection } from "../state/url";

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
  notYet: "#141A21",
  newThisYear: "#4A5B70",
  peoples: "#F2A93B",
  peoplesSoft: "#FFD58A",
  unsplit: "#9AA6B4",
  border: "#E6EAF0",
};

// No basemap tiles and no glyph server: everything drawn is our own data.
const STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "ground", type: "background", paint: { "background-color": C.ground } }],
};

const AFRICA_BOUNDS: [[number, number], [number, number]] = [[-26, -36], [58, 38]];
const PEOPLES_LAYERS = ["groups-fill", "groups-line", "borders-top"];

const state = (key: string): ExpressionSpecification => ["boolean", ["feature-state", key], false];

function groupOpacity(dim: boolean): ExpressionSpecification {
  return [
    "case",
    state("selected"), 0.7,
    state("kin"), 0.55,
    state("hover"), dim ? 0.25 : 0.42,
    ["get", "split"], dim ? 0.07 : 0.26,
    dim ? 0.03 : 0.07,
  ];
}

function groupLineOpacity(dim: boolean): ExpressionSpecification {
  return ["case", state("selected"), 1, state("kin"), 1, ["get", "split"], dim ? 0.25 : 0.8, dim ? 0.15 : 0.35];
}

/** `#map=zoom/lat/lon` as MapLibre writes it. */
function parseCameraHash(hash: string): { center: [number, number]; zoom: number } | null {
  const m = hash.match(/map=([\d.-]+)\/([\d.-]+)\/([\d.-]+)/);
  if (!m) return null;
  const [zoom, lat, lon] = m.slice(1).map(Number);
  return [zoom, lat, lon].every(Number.isFinite) ? { center: [lon, lat], zoom } : null;
}

function forEachCoord(geom: Polygon | MultiPolygon, fn: (c: [number, number]) => void) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) for (const ring of poly) for (const c of ring) fn(c as [number, number]);
}

type Props = {
  data: MapData;
  peoples: PeoplesData | null;
  lens: Lens;
  year: number;
  /** Events to pin on the map (already filtered to the slider year). */
  events: MapEvent[];
  selection: Selection;
  onSelect: (sel: Selection) => void;
  /** Controlled camera (guided tours): the map flies here whenever it changes. */
  camera?: { center: [number, number]; zoom: number } | null;
  /** Keep the camera in the #map= hash (the main map) or not (tours). */
  hash?: boolean;
};

export function MapView({ data, peoples, lens, year, events, selection, onSelect, camera = null, hash = true }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const labelsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const layoutLabels = useRef<() => void>(() => {});
  const marked = useRef<{ target: FeatureIdentifier; key: string }[]>([]);
  const lensRef = useRef(lens);
  lensRef.current = lens;
  // Read once: MapLibre deletes its #map= hash when a map is removed (StrictMode remounts in dev).
  const initialCamera = useRef(camera ?? (hash ? parseCameraHash(window.location.hash) : null));
  const [ready, setReady] = useState(false);
  const [peoplesReady, setPeoplesReady] = useState(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!container.current) return;
    const camera = initialCamera.current;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE,
      ...(camera ?? { bounds: AFRICA_BOUNDS }),
      fitBoundsOptions: { padding: 24 },
      hash: hash ? "map" : false,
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
          "fill-color": ["case", state("selected"), C.country, state("hover"), C.landHover, state("notYet"), C.notYet, state("newThisYear"), C.newThisYear, C.land],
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
          "fill-opacity": ["case", state("selected"), 0.22, state("hover"), 0.12, 0.02],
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

      layoutLabels.current = addLabels(map, data, labelsRef.current);
      wireInteraction(map, onSelectRef, lensRef);
      setReady(true);
    });

    return () => {
      setReady(false);
      setPeoplesReady(false);
      map.remove();
      mapRef.current = null;
      marked.current = [];
      labelsRef.current.clear();
    };
  }, [data]);

  // Tours: fly to each step's camera.
  const cameraKey = camera ? `${camera.center.join(",")},${camera.zoom}` : "";
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !camera) return;
    map.flyTo({ center: camera.center, zoom: camera.zoom, duration: 1600, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cameraKey]);

  // Peoples layers go in once their data has loaded, under the dashed disputes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !peoples || map.getSource("groups")) return;
    map.addSource("groups", { type: "geojson", data: peoples.shapes, promoteId: "gid" });
    map.addLayer(
      {
        id: "groups-fill",
        type: "fill",
        source: "groups",
        paint: {
          "fill-color": ["case", ["get", "split"], C.peoples, C.unsplit],
          "fill-opacity": groupOpacity(false),
        },
      },
      "disputes-fill",
    );
    map.addLayer(
      {
        id: "groups-line",
        type: "line",
        source: "groups",
        paint: {
          "line-color": ["case", state("selected"), C.peoplesSoft, state("kin"), C.peoplesSoft, ["get", "split"], C.peoples, C.unsplit],
          "line-opacity": groupLineOpacity(false),
          "line-width": ["case", state("selected"), 2, state("kin"), 1.6, 0.7],
        },
      },
      "disputes-fill",
    );
    // Modern borders drawn over the groups: the point of the lens.
    map.addLayer(
      {
        id: "borders-top",
        type: "line",
        source: "countries",
        paint: { "line-color": C.border, "line-opacity": 0.7, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.7, 6, 1.6] },
      },
      "disputes-fill",
    );
    setPeoplesReady(true);
  }, [ready, peoples]);

  // Show the lens's layers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of PEOPLES_LAYERS) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", lens === "peoples" ? "visible" : "none");
    }
  }, [lens, ready, peoplesReady]);

  // Independence slider: countries not yet independent in `year` step back (nations lens only).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const f of data.countries.features) {
      const iso3 = f.properties.iso3;
      const ind = data.independence.get(iso3);
      const notYet = lens === "nations" && !isIndependent(ind, year);
      const newThisYear = lens === "nations" && year !== SNAPSHOT_YEAR && ind?.year === year;
      map.setFeatureState({ source: "countries", id: iso3 }, { notYet, newThisYear });
      labelsRef.current.get(iso3)?.classList.toggle("is-not-yet", notYet);
    }
  }, [data, lens, year, ready]);

  // Event markers: one per event, at the first country's label point, stacked if several.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const perCountry = new Map<string, number>();
    const markers = events.map((ev) => {
      const iso3 = ev.countries[0];
      const c = data.countries.features.find((f) => f.properties.iso3 === iso3)?.properties;
      const n = perCountry.get(iso3) ?? 0;
      perCountry.set(iso3, n + 1);
      const el = document.createElement("button");
      el.className = `event-marker type-${ev.type}`;
      el.type = "button";
      el.textContent = ev.title;
      el.setAttribute("aria-label", `Event: ${ev.title}`);
      el.dataset.id = ev.id;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectRef.current({ kind: "event", id: ev.id });
      });
      return new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -14 - n * 30] })
        .setLngLat([c?.label_x ?? 0, c?.label_y ?? 0])
        .addTo(map);
    });
    return () => markers.forEach((m) => m.remove());
  }, [events, ready, data]);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".event-marker").forEach((el) =>
      el.classList.toggle("is-selected", selection?.kind === "event" && el.dataset.id === selection.id),
    );
  }, [selection, events]);

  // Reflect the selection (from clicks or the URL) on the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const { target, key } of marked.current) map.setFeatureState(target, { [key]: false });
    const next: { target: FeatureIdentifier; key: string }[] = [];
    const mark = (source: string, id: string, key: string) => next.push({ target: { source, id }, key });

    if (selection?.kind === "country") mark("countries", selection.id, "selected");
    if (selection?.kind === "dispute") mark("disputes", selection.id, "selected");
    if (peoples && peoplesReady) {
      if (selection?.kind === "group") {
        mark("groups", selection.id, "selected");
        for (const k of kinOf(peoples, [selection.id])) mark("groups", k, "kin");
      }
      if (selection?.kind === "people") {
        for (const m of peoples.links.get(selection.id)?.members ?? []) mark("groups", m, "kin");
      }
    }
    for (const { target, key } of next) {
      if (target.source !== "groups" || peoples?.groups.get(String(target.id))?.has_area) {
        map.setFeatureState(target, { [key]: true });
      }
    }
    marked.current = next;
    if (selection?.kind === "people" && peoples && !initialCamera.current && !camera) {
      const members = new Set(peoples.links.get(selection.id)?.members ?? []);
      const bounds = new maplibregl.LngLatBounds();
      for (const f of peoples.shapes.features) {
        if (members.has(f.properties.gid)) forEachCoord(f.geometry, (c) => bounds.extend(c));
      }
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 60, maxZoom: 6, duration: 600 });
    }
    // A shared camera applies to the first view only (once peoples data, if needed, has arrived).
    if (!(selection?.kind === "group" || selection?.kind === "people") || peoplesReady) initialCamera.current = null;
    // With a group or people selected, everything else steps back.
    if (map.getLayer("groups-fill")) {
      const dim = selection?.kind === "group" || selection?.kind === "people";
      map.setPaintProperty("groups-fill", "fill-opacity", groupOpacity(dim));
      map.setPaintProperty("groups-line", "line-opacity", groupLineOpacity(dim));
    }
    labelsRef.current.forEach((el, iso3) =>
      el.classList.toggle("is-selected", selection?.kind === "country" && selection.id === iso3),
    );
    layoutLabels.current();
  }, [selection, ready, peoples, peoplesReady]);

  return <div ref={container} className="map" role="region" aria-label="Map of Africa. Select a country, contested area or group." />;
}

function addLabels(map: maplibregl.Map, data: MapData, labels: Map<string, HTMLDivElement>): () => void {
  for (const f of data.countries.features) {
    const { iso3, name, label_x, label_y, labelrank } = f.properties;
    const el = document.createElement("div");
    el.className = "map-label";
    el.textContent = name;
    el.dataset.rank = String(labelrank);
    labels.set(iso3, el);
    new maplibregl.Marker({ element: el }).setLngLat([label_x, label_y]).addTo(map);
  }
  const points = new Map(data.countries.features.map((f) => [f.properties.iso3, [f.properties.label_x, f.properties.label_y] as [number, number]]));
  // Show labels in order of prominence (selected first, then Natural Earth's LABELRANK,
  // lower = more prominent) and drop any that would overlap one already shown.
  const update = () => {
    const z = map.getZoom();
    const order = [...labels.entries()].sort(([, a], [, b]) =>
      Number(b.classList.contains("is-selected")) - Number(a.classList.contains("is-selected")) ||
      Number(a.dataset.rank) - Number(b.dataset.rank));
    const placed: { l: number; r: number; t: number; b: number }[] = [];
    for (const [iso3, el] of order) {
      if (Number(el.dataset.rank) > z + 0.6 && !el.classList.contains("is-selected")) {
        el.style.visibility = "hidden";
        continue;
      }
      const p = map.project(points.get(iso3)!);
      const w = (el.dataset.w ? Number(el.dataset.w) : (el.dataset.w = String(el.offsetWidth || el.textContent!.length * 6), Number(el.dataset.w))) + 6;
      const box = { l: p.x - w / 2, r: p.x + w / 2, t: p.y - 9, b: p.y + 9 };
      const hit = placed.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
      el.style.visibility = hit ? "hidden" : "visible";
      if (!hit) placed.push(box);
    }
  };
  map.on("zoomend", update);
  map.on("moveend", update);
  map.on("zoom", update);
  update();
  return update;
}

function wireInteraction(
  map: maplibregl.Map,
  onSelect: { current: (s: Selection) => void },
  lens: { current: Lens },
) {
  let hovered: FeatureIdentifier | null = null;

  // Topmost wins: groups (smallest on top) on the peoples lens, then contested areas, then countries.
  const pick = (point: maplibregl.PointLike): MapGeoJSONFeature | undefined => {
    const layers = ["disputes-fill", "countries-fill"];
    if (lens.current === "peoples" && map.getLayer("groups-fill")) layers.unshift("groups-fill");
    return map.queryRenderedFeatures(point, { layers })[0];
  };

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
    const id = String(f.id);
    if (f.source === "groups") return onSelect.current({ kind: "group", id });
    if (f.source === "disputes") return onSelect.current({ kind: "dispute", id });
    onSelect.current({ kind: "country", id });
  });
}
