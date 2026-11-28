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
        <span title="Coming soon">Tours</span>
        <span title="Coming soon">Stories</span>
        <span title="Coming soon">Countries</span>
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

export function Legend({ lens, dataYear }: { lens: Lens; dataYear?: number }) {
  return (
    <div className="legend" aria-label="Legend">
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
      </div>
    </div>
  );
}

const TICKS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2025];

/** Docked slider. Shown in M1 but inactive; M3 wires independence dates and events. */
export function TimeBar({ year }: { year: number }) {
  return (
    <section className="timebar" aria-label="Time slider">
      <div className="year-wrap">
        <div className="year-label">Showing</div>
        <div className="year">{year}</div>
      </div>
      <div className="track">
        <input
          type="range"
          min={YEAR_MIN}
          max={SNAPSHOT_YEAR}
          value={year}
          disabled
          aria-label="Year (coming soon)"
          readOnly
        />
        <div className="ticks" aria-hidden="true">
          {TICKS.map((t) => <span key={t}>{t}</span>)}
        </div>
      </div>
      <div className="note">The independence slider arrives in a later release.</div>
      <button className="year-button" disabled aria-label={`Showing ${year}. Year picker coming soon`}>
        {year} <small>year</small>
      </button>
    </section>
  );
}
