// Map state lives in the URL so any view can be shared:
//   /?lens=nations&year=2025&sel=country:KEN#map=3.2/2.1/18.4
// The camera (#map=zoom/lat/lon) is kept by MapLibre's own hash option.

import { useCallback, useEffect, useState } from "react";

export const LENSES = ["nations", "peoples", "languages", "connections"] as const;
export type Lens = (typeof LENSES)[number];
export const ENABLED_LENSES: readonly Lens[] = ["nations", "peoples", "connections"];

export const YEAR_MIN = 1950;
export const SNAPSHOT_YEAR = 2025;

export type Selection =
  | { kind: "country"; id: string }
  | { kind: "dispute"; id: string }
  | { kind: "group"; id: string } // a GeoEPR group in one country (gwgroupid)
  | { kind: "people"; id: string } // an EPR-TEK cross-border link, e.g. tek-405
  | { kind: "event"; id: string } // content/events/<id>.md
  | { kind: "bloc"; id: string } // a regional bloc as the Factbook abbreviates it, e.g. ECOWAS
  | { kind: "water"; id: string } // a shared river or lake id from connections.json, e.g. lake-victoria
  | null;

const SEL_KINDS = ["country", "dispute", "group", "people", "event", "bloc", "water"] as const;
const isSelKind = (k: string): k is (typeof SEL_KINDS)[number] => (SEL_KINDS as readonly string[]).includes(k);

export type MapState = { lens: Lens; year: number; sel: Selection };

export function parseMapState(search: string): MapState {
  const q = new URLSearchParams(search);
  const lensParam = q.get("lens") as Lens | null;
  const lens = lensParam && ENABLED_LENSES.includes(lensParam) ? lensParam : "nations";

  const yearParam = Number(q.get("year"));
  const year = Number.isInteger(yearParam) && yearParam >= YEAR_MIN && yearParam <= SNAPSHOT_YEAR
    ? yearParam
    : SNAPSHOT_YEAR;

  let sel: Selection = null;
  const [kind, id] = (q.get("sel") ?? "").split(":");
  if (isSelKind(kind) && id) {
    sel = { kind, id: kind === "country" || kind === "bloc" ? id.toUpperCase() : id.toLowerCase() };
  }
  // Groups and peoples only exist on the peoples lens.
  if ((sel?.kind === "group" || sel?.kind === "people") && lens !== "peoples") return { lens: "peoples", year, sel };
  // Blocs and waters only exist on the connections lens.
  if ((sel?.kind === "bloc" || sel?.kind === "water") && lens !== "connections") return { lens: "connections", year, sel };
  return { lens, year, sel };
}

export function serializeMapState(s: MapState): string {
  const q = new URLSearchParams();
  if (s.lens !== "nations") q.set("lens", s.lens);
  if (s.year !== SNAPSHOT_YEAR) q.set("year", String(s.year));
  if (s.sel) q.set("sel", `${s.sel.kind}:${s.sel.id}`);
  const str = q.toString().replace(/%3A/gi, ":");
  return str ? `?${str}` : "";
}

export function useMapState(): [MapState, (next: Partial<MapState>) => void] {
  const [state, setState] = useState(() => parseMapState(window.location.search));

  useEffect(() => {
    const onPop = () => setState(parseMapState(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // The URL is the source of truth; history is written outside the state
  // updater (StrictMode runs updaters twice).
  const update = useCallback((next: Partial<MapState>) => {
    const prev = parseMapState(window.location.search);
    const merged = { ...prev, ...next };
    const search = serializeMapState(merged);
    if (search === serializeMapState(prev)) return;
    const url = `${window.location.pathname}${search}${window.location.hash}`;
    // Selections get their own history entry (Back closes the panel); other changes replace.
    if ("sel" in next) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    setState(merged);
  }, []);

  return [state, update];
}
