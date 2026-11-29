import { useEffect, useMemo, useState } from "react";
import { SourceList } from "../components/SidePanel";
import {
  loadEvents,
  loadMapData,
  loadPeoples,
  loadTours,
  type EventsData,
  type MapData,
  type PeoplesData,
  type Tour,
} from "../data";
import { MapView } from "../map/MapView";
import { href, onLinkClick } from "../router";
import type { Selection } from "../state/url";
import { Reading } from "./Reading";

function toSelection(sel: string | null): Selection {
  if (!sel) return null;
  const [kind, id] = sel.split(":");
  if (kind === "country") return { kind, id: id.toUpperCase() };
  if (kind === "event" || kind === "dispute" || kind === "group" || kind === "people") return { kind, id };
  return null;
}

function Link({ to, children }: { to: string; children: React.ReactNode }) {
  return <a href={href(to)} onClick={onLinkClick(to)}>{children}</a>;
}

export function ToursIndexPage() {
  const [tours, setTours] = useState<Tour[] | null>(null);
  useEffect(() => {
    loadTours().then(setTours, () => setTours([]));
  }, []);
  return (
    <Reading>
      <h1>Guided tours</h1>
      <p>Short walks across the map. Each step moves the map and shows one sourced caption.</p>
      {tours === null ? (
        <p>Loading…</p>
      ) : tours.length === 0 ? (
        <p>[placeholder] Tours are being written.</p>
      ) : (
        <ul className="kin-list">
          {tours.map((t) => (
            <li key={t.slug}>
              <Link to={`/tour/${t.slug}`}>{t.title}</Link>
              <span>
                {t.steps.length} steps{t.status !== "approved" ? ` · ${t.status}: not yet reviewed` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Reading>
  );
}

const readStep = () => Math.max(0, (Number(new URLSearchParams(window.location.search).get("step")) || 1) - 1);

export function TourPage({ slug }: { slug: string }) {
  const [data, setData] = useState<MapData | null>(null);
  const [tour, setTour] = useState<Tour | null | "missing">(null);
  const [events, setEvents] = useState<EventsData | null>(null);
  const [peoples, setPeoples] = useState<PeoplesData | null>(null);
  const [step, setStep] = useState(readStep);

  useEffect(() => {
    loadMapData().then(setData);
    loadEvents().then(setEvents);
    loadTours().then((ts) => setTour(ts.find((t) => t.slug === slug) ?? "missing"));
  }, [slug]);

  const t = tour && tour !== "missing" ? tour : null;
  const usesPeoples = !!t?.steps.some((s) => s.lens === "peoples");
  useEffect(() => {
    if (usesPeoples && !peoples) loadPeoples().then(setPeoples);
  }, [usesPeoples, peoples]);

  const last = (t?.steps.length ?? 1) - 1;
  const index = Math.min(step, last);
  const go = (n: number) => {
    const next = Math.max(0, Math.min(last, n));
    setStep(next);
    const q = new URLSearchParams(window.location.search);
    q.set("step", String(next + 1));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const s = t?.steps[index];
  const selection = useMemo(() => toSelection(s?.sel ?? null), [s?.sel]);
  if (tour === "missing") {
    return <Reading><h1>Tour not found</h1><p><Link to="/tours">All tours</Link></p></Reading>;
  }
  if (!data || !t || !s) return <Reading><p>Loading…</p></Reading>;

  const stepEvents = s.lens === "nations" ? (events?.events ?? []).filter((e) => e.year === s.year) : [];
  const ids = [...new Set(s.caption.flatMap((c) => c.sources))];
  return (
    <div className="stage">
      <div className="map-wrap">
        <MapView
          data={data}
          peoples={s.lens === "peoples" ? peoples : null}
          lens={s.lens}
          year={s.year}
          events={stepEvents}
          selection={selection}
          onSelect={() => {}}
          camera={{ center: s.center, zoom: s.zoom }}
          hash={false}
        />
        <section className="tour-card" aria-live="polite" aria-label={`Tour: ${t.title}`}>
          <div className="kicker peoples">
            Tour · {index + 1} of {t.steps.length}
            {s.lens === "nations" ? ` · ${s.year}` : " · peoples as of 2021"}
          </div>
          <h2>{t.title}</h2>
          {index === 0 && <p className="tour-intro">{t.intro.map((x) => x.text).join(" ")}</p>}
          {t.status !== "approved" && <p><span className="draft-badge">{t.status}: not yet reviewed</span></p>}
          {s.caption.map((c, i) => <p key={i}>{c.text}</p>)}
          <details className="tour-sources">
            <summary>Sources</summary>
            <SourceList ids={ids} citations={t.citations} />
          </details>
          <div className="tour-nav">
            <button onClick={() => go(index - 1)} disabled={index === 0}>← Back</button>
            {index < last ? (
              <button className="primary" onClick={() => go(index + 1)}>Next →</button>
            ) : (
              <a className="primary" href={href("/tours")} onClick={onLinkClick("/tours")}>All tours</a>
            )}
          </div>
          <a className="tour-exit" href={href("/")} onClick={onLinkClick("/")}>Leave the tour</a>
        </section>
      </div>
    </div>
  );
}
