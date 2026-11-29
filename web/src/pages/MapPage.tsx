import { useEffect, useState } from "react";
import { LensBar, Legend, TimeBar } from "../components/Chrome";
import { SidePanel } from "../components/SidePanel";
import { isIndependent, loadEvents, loadMapData, loadPeoples, loadSnapshot, type EventsData, type MapData, type PeoplesData, type SnapshotData } from "../data";
import { MapView } from "../map/MapView";
import { useMapState, type Lens } from "../state/url";

const HOOK: Record<string, { title: string; body: string }> = {
  nations: { title: "Fifty-four countries, one map.", body: "Tap a country to open it. Dashed lines mark contested places. Drag the slider to watch independence spread." },
  peoples: {
    title: "Peoples vs borders.",
    body: "Saffron groups are linked to a group across a border. Tap one to see every country it lives in.",
  },
};

export function MapPage() {
  const [data, setData] = useState<MapData | null>(null);
  const [peoples, setPeoples] = useState<PeoplesData | null>(null);
  const [events, setEvents] = useState<EventsData | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, update] = useMapState();

  useEffect(() => {
    loadMapData().then(setData, (e: unknown) => setError(String(e)));
    loadSnapshot().then(setSnapshot, () => setSnapshot(null));
    loadEvents().then((ev) => {
      setEvents(ev);
      // An event link (?sel=event:id) opens on that event's year.
      const sel = new URLSearchParams(window.location.search).get("sel") ?? "";
      const linked = sel.startsWith("event:") ? ev.events.find((e) => e.id === sel.slice(6)) : undefined;
      if (linked && !new URLSearchParams(window.location.search).has("year")) update({ year: linked.year });
    });
  }, [update]);

  useEffect(() => {
    if (state.lens !== "peoples" || peoples) return;
    loadPeoples().then(setPeoples, (e: unknown) => setError(String(e)));
  }, [state.lens, peoples]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && update({ sel: null });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [update]);

  const setLens = (lens: Lens) => {
    const peopleSel = state.sel?.kind === "group" || state.sel?.kind === "people";
    update(lens !== "peoples" && peopleSel ? { lens, sel: null } : { lens });
  };
  const hook = HOOK[state.lens] ?? HOOK.nations;

  const countries = data?.countries.features.map((f) => f.properties) ?? [];
  const independent = countries.filter((c) => isIndependent(data!.independence.get(c.iso3), state.year)).length;
  const newThisYear = countries
    .filter((c) => data!.independence.get(c.iso3)?.year === state.year)
    .map((c) => c.name)
    .sort();
  // Markers show on the Nations lens for the slider year (none at the snapshot year unless one happened then).
  const yearEvents = state.lens === "nations" ? (events?.events ?? []).filter((e) => e.year === state.year) : [];

  return (
    <>
      <div className="stage">
        <div className="map-wrap">
          {data && (
            <MapView data={data} peoples={peoples} lens={state.lens} year={state.year} events={yearEvents} selection={state.sel} onSelect={(sel) => update({ sel })} />
          )}
          {error && <p className="empty" style={{ padding: 32 }}>The map data failed to load.</p>}
          <div className="overlay-top">
            <LensBar lens={state.lens} onChange={setLens} />
            {!state.sel && (
              <div className="hook">
                <h1>{hook.title}</h1>
                <p>{hook.body}</p>
              </div>
            )}
          </div>
          <Legend lens={state.lens} dataYear={peoples?.dataYear} year={state.year} />
        </div>
        {data && (
          <SidePanel
            data={data}
            peoples={peoples}
            events={events}
            snapshot={snapshot}
            lens={state.lens}
            selection={state.sel}
            onSelect={(sel) => update({ sel })}
            onClose={() => update({ sel: null })}
          />
        )}
      </div>
      <TimeBar
        year={state.year}
        enabled={state.lens === "nations"}
        independent={independent}
        total={countries.length || 54}
        newThisYear={newThisYear}
        eventYears={[...new Set((events?.events ?? []).map((e) => e.year))]}
        eventsThisYear={yearEvents.length}
        disabledNote={`The peoples lens shows GeoEPR as of ${peoples?.dataYear ?? 2021}. Switch to Nations now to use the slider.`}
        onChange={(year) => update({ year })}
      />
    </>
  );
}
