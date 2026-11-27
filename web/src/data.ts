// Loads the static data the pipeline writes to web/public/data.

import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";

export type CountryProps = {
  iso3: string;
  name: string;
  name_long: string;
  label_x: number;
  label_y: number;
  labelrank: number;
};
export type AreaProps = { id: string; name: string };

export type Dispute = {
  id: string;
  name: string;
  claimants: string;
  note: string;
  sources: string[];
};

export type MapData = {
  countries: FeatureCollection<Polygon | MultiPolygon, CountryProps>;
  land: FeatureCollection<Polygon | MultiPolygon, AreaProps>;
  disputes: FeatureCollection<Polygon | MultiPolygon, AreaProps>;
  context: FeatureCollection<Polygon | MultiPolygon>;
  disputeInfo: Dispute[];
};

const url = (file: string) => `${import.meta.env.BASE_URL}data/${file}`;

let cache: Promise<MapData> | null = null;

export function loadMapData(): Promise<MapData> {
  cache ??= (async () => {
    const [topo, disputes] = await Promise.all([
      fetch(url("map.topojson")).then((r) => r.json() as Promise<Topology>),
      fetch(url("disputes.json")).then((r) => r.json() as Promise<{ disputes: Dispute[] }>),
    ]);
    const layer = <P,>(name: string) =>
      feature(topo, topo.objects[name]) as unknown as FeatureCollection<Polygon | MultiPolygon, P>;
    return {
      countries: layer<CountryProps>("countries"),
      land: layer<AreaProps>("land"),
      disputes: layer<AreaProps>("disputes"),
      context: layer<Record<string, never>>("context"),
      disputeInfo: disputes.disputes,
    };
  })();
  return cache;
}

export const isPlaceholder = (v: string) => v.includes("[placeholder");
