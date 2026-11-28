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

export type Independence = {
  iso3: string;
  date: string | null; // ISO date; null = no colonial independence date (Ethiopia)
  year: number | null;
  text: string; // the Factbook's full "Independence" entry
  rule: string;
  sources: string[];
};

export type MapData = {
  countries: FeatureCollection<Polygon | MultiPolygon, CountryProps>;
  land: FeatureCollection<Polygon | MultiPolygon, AreaProps>;
  disputes: FeatureCollection<Polygon | MultiPolygon, AreaProps>;
  context: FeatureCollection<Polygon | MultiPolygon>;
  disputeInfo: Dispute[];
  independence: Map<string, Independence>;
};

const url = (file: string) => `${import.meta.env.BASE_URL}data/${file}`;

let cache: Promise<MapData> | null = null;

export function loadMapData(): Promise<MapData> {
  cache ??= (async () => {
    const [topo, disputes, independence] = await Promise.all([
      fetch(url("map.topojson")).then((r) => r.json() as Promise<Topology>),
      fetch(url("disputes.json")).then((r) => r.json() as Promise<{ disputes: Dispute[] }>),
      fetch(url("independence.json")).then((r) => r.json() as Promise<{ countries: Independence[] }>),
    ]);
    const layer = <P,>(name: string) =>
      feature(topo, topo.objects[name]) as unknown as FeatureCollection<Polygon | MultiPolygon, P>;
    return {
      countries: layer<CountryProps>("countries"),
      land: layer<AreaProps>("land"),
      disputes: layer<AreaProps>("disputes"),
      context: layer<Record<string, never>>("context"),
      disputeInfo: disputes.disputes,
      independence: new Map(independence.countries.map((c) => [c.iso3, c])),
    };
  })();
  return cache;
}

/** Independent by the end of `year`? Countries with no date (Ethiopia) always are. */
export const isIndependent = (ind: Independence | undefined, year: number) => !ind?.year || ind.year <= year;

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export const isPlaceholder = (v: string) => v.includes("[placeholder");

// Peoples layer (GeoEPR 2021 + EPR-TEK 2021, CC BY-NC-SA 4.0). Loaded only when needed.

export type GroupProps = { gid: string; name: string; iso3: string; split: boolean };

export type Group = {
  id: string;
  name: string;
  iso3: string;
  type: string | null;
  period: [number, number] | null;
  has_area: boolean;
  no_area_reason: string | null;
  links: string[];
  split: boolean;
};

export type KinLink = {
  id: string;
  tekid: number;
  members: string[];
  outside_africa: { state: string; group: string }[];
  note: string;
  sources: string[];
};

export type PeoplesData = {
  dataYear: number;
  shapes: FeatureCollection<Polygon | MultiPolygon, GroupProps>;
  groups: Map<string, Group>;
  links: Map<string, KinLink>;
};

let peoplesCache: Promise<PeoplesData> | null = null;

export function loadPeoples(): Promise<PeoplesData> {
  peoplesCache ??= (async () => {
    const [topo, info] = await Promise.all([
      fetch(url("peoples.topojson")).then((r) => r.json() as Promise<Topology>),
      fetch(url("peoples.json")).then(
        (r) => r.json() as Promise<{ data_year: number; groups: Group[]; links: KinLink[] }>,
      ),
    ]);
    return {
      dataYear: info.data_year,
      shapes: feature(topo, topo.objects.groups) as unknown as PeoplesData["shapes"],
      groups: new Map(info.groups.map((g) => [g.id, g])),
      links: new Map(info.links.map((l) => [l.id, l])),
    };
  })();
  return peoplesCache;
}

/** Every group joined to `groupIds` by a cross-border link, excluding themselves. */
export function kinOf(p: PeoplesData, groupIds: string[]): string[] {
  const own = new Set(groupIds);
  const kin = new Set<string>();
  for (const gid of groupIds) {
    for (const lid of p.groups.get(gid)?.links ?? []) {
      for (const m of p.links.get(lid)?.members ?? []) if (!own.has(m)) kin.add(m);
    }
  }
  return [...kin];
}

/** A link has no name in EPR-TEK; show its members' names as the source spells them. */
export function linkTitle(p: PeoplesData, link: KinLink): string {
  const names = [...new Set(link.members.map((m) => p.groups.get(m)?.name ?? m))];
  return names.length <= 3 ? names.join(" / ") : `${names.slice(0, 3).join(" / ")} and ${names.length - 3} more`;
}
