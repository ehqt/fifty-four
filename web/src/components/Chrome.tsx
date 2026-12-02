import { useEffect, useRef, useState } from "react";
import { href, onLinkClick, type Route } from "../router";
import { ENABLED_LENSES, LENSES, SNAPSHOT_YEAR, YEAR_MIN, type Lens } from "../state/url";

export function TopBar({ route }: { route: Route }) {
  const current = (page: Route["page"]) => (route.page === page ? "page" : undefined);
  return (
    <header className="topbar">
      <a className="wordmark" href={href("/")} onClick={onLinkClick("/")}>
        <b>Fifty-Four</b>
        <span>Modern Africa, mapped</span>
      </a>
      <nav className="nav" aria-label="Main">
        <a href={href("/")} onClick={onLinkClick("/")} aria-current={current("map")}>Map</a>
        <a href={href("/tours")} onClick={onLinkClick("/tours")} aria-current={current("tours") ?? current("tour")}>Tours</a>
        <span title="Coming soon">Stories</span>
        <a href={href("/countries")} onClick={onLinkClick("/countries")} aria-current={current("countries") ?? current("country")}>Countries</a>
        <a href={href("/people")} onClick={onLinkClick("/people")} aria-current={current("people") ?? current("peoples")}>Peoples</a>
        <a href={href("/about")} onClick={onLinkClick("/about")} aria-current={current("about")}>About</a>
      </nav>
    </header>
  );
}

const LENS_LABEL: Record<Lens, string> = {
  nations: "Nations now",
  peoples: "Peoples vs borders",
  languages: "Languages",
  connections: "Connections",
};

export function LensBar({ lens, onChange }: { lens: Lens; onChange: (l: Lens) => void }) {
  return (
    <div className="lenses" role="group" aria-label="Map lens">
      {LENSES.map((l) => {
        const enabled = ENABLED_LENSES.includes(l);
        return (
          <button
            key={l}
            className="lens"
            aria-pressed={l === lens}
            disabled={!enabled}
            title={enabled ? undefined : "Coming soon"}
            onClick={() => onChange(l)}
          >
            {LENS_LABEL[l]}
          </button>
        );
      })}
    </div>
  );
}

export function Legend({ lens, dataYear, year }: { lens: Lens; dataYear?: number; year: number }) {
  return (
    <div className="legend" aria-label="Legend">
      {lens === "nations" && year !== SNAPSHOT_YEAR && (
        <>
          <div><span className="swatch independent" aria-hidden="true" />Independent</div>
          <div><span className="swatch new" aria-hidden="true" />Independent in {year}</div>
          <div><span className="swatch not-yet" aria-hidden="true" />Not yet independent</div>
        </>
      )}
      {lens === "connections" && (
        <>
          <div><span className="swatch member" aria-hidden="true" />Member of the chosen bloc</div>
          <div><span className="swatch suspended" aria-hidden="true" />Member, suspended</div>
          <div><span className="swatch water" aria-hidden="true" />Shared river or lake</div>
        </>
      )}
      {lens === "peoples" && (
        <>
          <div><span className="swatch split" aria-hidden="true" />Group linked across a border</div>
          <div><span className="swatch unsplit" aria-hidden="true" />Group in one country</div>
        </>
      )}
      <div><span className="dash" aria-hidden="true" />Contested area</div>
      <div className="credit">
        Borders: Natural Earth
        {lens === "peoples" && <><br />Groups: GeoEPR / EPR-TEK, as of {dataYear ?? "…"}</>}
        {lens === "nations" && year !== SNAPSHOT_YEAR && <><br />Dates: CIA World Factbook</>}
        {lens === "connections" && <><br />Blocs and shared waters: CIA World Factbook (Jan 2026)<br />Rivers and lakes drawn from Natural Earth</>}
      </div>
    </div>
  );
}

const TICKS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2025];

type TimeBarProps = {
  year: number;
  enabled: boolean;
  /** Computed from independence.json for `year`. */
  independent: number;
  total: number;
  newThisYear: string[];
  eventYears: number[];
  eventsThisYear: number;
  disabledNote: string;
  onChange: (year: number) => void;
};

/** Docked independence slider. On phones it collapses to a year button that opens it. */
export function TimeBar({ year, enabled, independent, total, newThisYear, eventYears, eventsThisYear, disabledNote, onChange }: TimeBarProps) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const yearRef = useRef(year);
  yearRef.current = year;

  useEffect(() => {
    if (!playing) return;
    if (yearRef.current >= SNAPSHOT_YEAR) onChange(YEAR_MIN);
    const t = window.setInterval(() => {
      const next = yearRef.current + 1;
      if (next > SNAPSHOT_YEAR) return setPlaying(false);
      onChange(next);
    }, 450);
    return () => window.clearInterval(t);
    // onChange is stable (useMapState's update)
  }, [playing]);

  useEffect(() => {
    if (!enabled) setPlaying(false);
  }, [enabled]);

  const status = enabled
    ? `${independent} of ${total} independent by the end of ${year}.` +
      (newThisYear.length ? ` New in ${year}: ${newThisYear.join(", ")}.` : "") +
      (eventsThisYear ? ` ${eventsThisYear} event${eventsThisYear > 1 ? "s" : ""} on the map.` : "")
    : disabledNote;

  return (
    <section className={`timebar${open ? " is-open" : ""}`} aria-label="Time slider">
      <div className="year-wrap">
        <div className="year-label">Showing</div>
        <div className="year">{year}</div>
      </div>
      <button
        className="play"
        onClick={() => setPlaying((p) => !p)}
        disabled={!enabled}
        aria-label={playing ? "Pause" : "Play through the years"}
        title={playing ? "Pause" : "Play"}
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <div className="track">
        <div className="event-ticks" aria-hidden="true">
          {enabled && eventYears.map((y) => (
            <span key={y} style={{ left: `${((y - YEAR_MIN) / (SNAPSHOT_YEAR - YEAR_MIN)) * 100}%` }} />
          ))}
        </div>
        <input
          type="range"
          min={YEAR_MIN}
          max={SNAPSHOT_YEAR}
          step={1}
          value={year}
          disabled={!enabled}
          aria-label="Year"
          aria-valuetext={`${year}: ${independent} of ${total} countries independent`}
          onChange={(e) => {
            setPlaying(false);
            onChange(Number(e.target.value));
          }}
        />
        <div className="ticks" aria-hidden="true">
          {TICKS.map((t) => (
            <button key={t} tabIndex={-1} disabled={!enabled} onClick={() => onChange(t)}>{t}</button>
          ))}
        </div>
      </div>
      <div className="note" aria-live="polite">{status}</div>
      <button className="year-button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Showing ${year}. Change year`}>
        {year} <small>{open ? "close" : "year"}</small>
      </button>
    </section>
  );
}

/** Connections lens: pick a bloc to shade its members. */
export function BlocPicker({ names, selected, onPick }: { names: Record<string, string>; selected: string | null; onPick: (id: string | null) => void }) {
  return (
    <div className="bloc-picker" role="group" aria-label="Regional blocs">
      {Object.keys(names).map((id) => (
        <button key={id} aria-pressed={selected === id} title={names[id]} onClick={() => onPick(selected === id ? null : id)}>
          {id}
        </button>
      ))}
    </div>
  );
}
