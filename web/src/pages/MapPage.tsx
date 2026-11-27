import { useEffect, useState } from "react";
import { LensBar, Legend, TimeBar } from "../components/Chrome";
import { SidePanel } from "../components/SidePanel";
import { loadMapData, type MapData } from "../data";
import { MapView } from "../map/MapView";
import { useMapState } from "../state/url";

export function MapPage() {
  const [data, setData] = useState<MapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, update] = useMapState();

  useEffect(() => {
    loadMapData().then(setData, (e: unknown) => setError(String(e)));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && update({ sel: null });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [update]);

  return (
    <>
      <div className="stage">
        <div className="map-wrap">
          {data && <MapView data={data} selection={state.sel} onSelect={(sel) => update({ sel })} />}
          {error && <p className="empty" style={{ padding: 32 }}>The map data failed to load.</p>}
          <div className="overlay-top">
            <LensBar lens={state.lens} onChange={(lens) => update({ lens })} />
            {!state.sel && (
              <div className="hook">
                <h1>Fifty-four countries, one map.</h1>
                <p>Tap a country to open it. Dashed lines mark contested places.</p>
              </div>
            )}
          </div>
          <Legend />
        </div>
        {data && <SidePanel data={data} selection={state.sel} onClose={() => update({ sel: null })} />}
      </div>
      <TimeBar year={state.year} />
    </>
  );
}
