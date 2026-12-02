// Loads the static data the pipeline writes to web/public/data.

import type { FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon } from "geojson";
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
  citations?: Citation[];
  status?: "draft" | "verified" | "approved";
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
  citations?: Citation[];
  status?: "draft" | "verified" | "approved";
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

// Events (content lane). The published file holds approved events only; a local
// preview build (npm run events:preview) also holds drafts, flagged by `preview`.

export type Citation = { id: string; title: string; publisher: string; url: string; revision?: number; revision_date?: string; accessed: string };

export type MapEvent = {
  id: string;
  date: string;
  year: number;
  type: "independence" | "coup" | "war" | "peace" | "election" | "other";
  countries: string[];
  title: string;
  sentences: { text: string; sources: string[] }[];
  sources: string[];
  citations: Citation[];
  status: "draft" | "verified" | "approved";
};

export type EventsData = { preview: boolean; events: MapEvent[] };

let eventsCache: Promise<EventsData> | null = null;

export function loadEvents(): Promise<EventsData> {
  eventsCache ??= fetch(url("events.json"))
    .then((r) => (r.ok ? (r.json() as Promise<EventsData>) : { preview: false, events: [] }))
    .catch(() => ({ preview: false, events: [] }));
  return eventsCache;
}

/** "24 February 1966", "1991", "August 1982" depending on the date's precision. */
export function formatEventDate(date: string): string {
  const parts = date.split("-");
  if (parts.length === 3) return formatDate(date);
  if (parts.length === 2) {
    const [y, m] = parts.map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  return date;
}

// Country snapshot (as of the snapshot year): capital from the CIA Factbook,
// indicators from World Bank WDI. One record per figure; "[placeholder]" when unsourced.

export type SnapshotField = { key: string; label: string; unit: string | null; indicator?: string };
export type SnapshotFact = {
  id: string;
  iso3: string;
  field: string;
  value: number | string;
  year: number | null;
  indicator?: string;
  sources: string[];
};
export type SnapshotData = { year: number; fields: SnapshotField[]; byCountry: Map<string, Map<string, SnapshotFact>> };

let snapshotCache: Promise<SnapshotData> | null = null;

export function loadSnapshot(): Promise<SnapshotData> {
  snapshotCache ??= fetch(url("snapshot.json"))
    .then((r) => r.json() as Promise<{ snapshot_year: number; fields: SnapshotField[]; facts: SnapshotFact[] }>)
    .then((d) => {
      const byCountry = new Map<string, Map<string, SnapshotFact>>();
      for (const f of d.facts) {
        if (!byCountry.has(f.iso3)) byCountry.set(f.iso3, new Map());
        byCountry.get(f.iso3)!.set(f.field, f);
      }
      return { year: d.snapshot_year, fields: d.fields, byCountry };
    });
  return snapshotCache;
}

/** "57.5 million", "32%", "US$2,363"; placeholders pass through. */
export function formatFact(fact: SnapshotFact | undefined): string {
  if (!fact) return "[placeholder]";
  const v = fact.value;
  if (typeof v === "string") return v;
  switch (fact.field) {
    case "population":
      return v >= 1e6 ? `${(v / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 1 })} million` : v.toLocaleString("en-GB");
    case "gdp_per_person":
      return `US$${Math.round(v).toLocaleString("en-GB")}`;
    case "median_age":
      return `${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })} years`;
    case "urban":
    case "internet":
      return `${Math.round(v)}%`;
    default:
      return v.toLocaleString("en-GB");
  }
}

// How a country connects (CIA World Factbook, final edition): blocs, shared waters, languages.

export type Connections = {
  iso3: string;
  blocs: { id: string; name: string; qualifier: string | null }[];
  waters: { id: string; name: string; kind: "river" | "lake"; size: string; listed_by: string[]; shared_with: { iso3: string | null; name: string | null }[] }[];
  languages: string;
  sources: string[];
};
export type ConnectionsData = { asOf: string; blocNames: Record<string, string>; byCountry: Map<string, Connections> };

let connectionsCache: Promise<ConnectionsData> | null = null;

export function loadConnections(): Promise<ConnectionsData> {
  connectionsCache ??= fetch(url("connections.json"))
    .then((r) => r.json() as Promise<{ as_of: string; blocs: Record<string, string>; countries: Connections[] }>)
    .then((d) => ({ asOf: d.as_of, blocNames: d.blocs, byCountry: new Map(d.countries.map((c) => [c.iso3, c])) }));
  return connectionsCache;
}

// Country texts (content lane): a cited summary line and five key events. Approved only,
// unless a local preview build (npm run events:preview).

export type CountryText = {
  iso3: string;
  summary: { text: string; sources: string[] }[];
  key_events: string[];
  sources: string[];
  citations: Citation[];
  status: "draft" | "verified" | "approved";
};

let textsCache: Promise<Map<string, CountryText>> | null = null;

export function loadCountryTexts(): Promise<Map<string, CountryText>> {
  textsCache ??= fetch(url("countries.json"))
    .then((r) => (r.ok ? (r.json() as Promise<{ countries: CountryText[] }>) : { countries: [] }))
    .then((d) => new Map(d.countries.map((c) => [c.iso3, c])))
    .catch(() => new Map());
  return textsCache;
}

// Guided tours (content lane): map steps with cited captions.

export type TourStep = {
  lens: "nations" | "peoples";
  year: number;
  center: [number, number];
  zoom: number;
  sel: string | null;
  caption: { text: string; sources: string[] }[];
};
export type Tour = {
  slug: string;
  title: string;
  intro: { text: string; sources: string[] }[];
  steps: TourStep[];
  sources: string[];
  citations: Citation[];
  status: "draft" | "verified" | "approved";
};

let toursCache: Promise<Tour[]> | null = null;

export function loadTours(): Promise<Tour[]> {
  toursCache ??= fetch(url("tours.json"))
    .then((r) => (r.ok ? (r.json() as Promise<{ tours: Tour[] }>) : { tours: [] }))
    .then((d) => d.tours)
    .catch(() => []);
  return toursCache;
}

// Shared rivers and lakes drawn on the Connections lens (Natural Earth geometry; which
// countries share each comes from connections.json).

export type WaterProps = { id: string; name: string };
export type WatersData = {
  rivers: FeatureCollection<LineString | MultiLineString, WaterProps>;
  lakes: FeatureCollection<Polygon | MultiPolygon, WaterProps>;
};

let watersCache: Promise<WatersData> | null = null;

export function loadWaters(): Promise<WatersData> {
  watersCache ??= fetch(url("waters.topojson"))
    .then((r) => r.json() as Promise<Topology>)
    .then((topo) => ({
      rivers: feature(topo, topo.objects.rivers) as unknown as WatersData["rivers"],
      lakes: feature(topo, topo.objects.lakes) as unknown as WatersData["lakes"],
    }));
  return watersCache;
}

/** Every country listed in a bloc, with its qualifier (e.g. "suspended"). */
export function blocMembers(c: ConnectionsData, id: string): { iso3: string; qualifier: string | null }[] {
  return [...c.byCountry.values()].flatMap((x) => x.blocs.filter((b) => b.id === id).map((b) => ({ iso3: x.iso3, qualifier: b.qualifier })));
}

/** A shared water and every country whose Factbook entry puts it there. */
export function waterInfo(c: ConnectionsData, id: string): { name: string; kind: string; size: string; countries: string[] } | null {
  let found: Connections["waters"][number] | null = null;
  const countries: string[] = [];
  for (const x of c.byCountry.values()) {
    const w = x.waters.find((y) => y.id === id);
    if (w) {
      found ??= w;
      countries.push(x.iso3);
    }
  }
  return found ? { name: found.name, kind: found.kind, size: found.size, countries: countries.sort() } : null;
}
