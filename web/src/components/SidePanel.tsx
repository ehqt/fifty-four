import type { MapData } from "../data";
import { isPlaceholder } from "../data";
import { href, onLinkClick } from "../router";
import { SNAPSHOT_YEAR, type Selection } from "../state/url";

type Props = { data: MapData; selection: Selection; onClose: () => void };

export function SidePanel({ data, selection, onClose }: Props) {
  if (!selection) return null;

  if (selection.kind === "country") {
    const c = data.countries.features.find((f) => f.properties.iso3 === selection.id)?.properties;
    if (!c) return <Missing onClose={onClose} />;
    return (
      <aside className="panel" aria-label={`Country: ${c.name_long}`}>
        <div className="panel-head">
          <div>
            <div className="kicker country">Country</div>
            <h2>{c.name_long}</h2>
          </div>
          <CloseButton onClose={onClose} />
        </div>
        <div>
          <div className="section-label">SNAPSHOT</div>
          <dl className="facts">
            <dt>Capital</dt><dd>[placeholder]</dd>
            <dt>Population</dt><dd>[placeholder]</dd>
            <dt>Independence</dt><dd>[placeholder]</dd>
          </dl>
          <p className="as-of" style={{ marginTop: 10 }}>As of {SNAPSHOT_YEAR}</p>
        </div>
        <a className="button-link" href={href(`/country/${c.iso3.toLowerCase()}`)} onClick={onLinkClick(`/country/${c.iso3.toLowerCase()}`)}>
          <span>Country page</span><span aria-hidden="true">→</span>
        </a>
      </aside>
    );
  }

  const area = data.disputeInfo.find((d) => d.id === selection.id);
  if (!area) return <Missing onClose={onClose} />;
  return (
    <aside className="panel" aria-label={`Contested area: ${area.name}`}>
      <div className="panel-head">
        <div>
          <div className="kicker dispute">Contested area</div>
          <h2>{area.name}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <div>
        <div className="section-label">WHO CLAIMS WHAT</div>
        <p>{area.claimants}</p>
      </div>
      <p>{area.note}</p>
      {!isPlaceholder(area.note) && area.sources.length > 0 && (
        <p className="as-of">Sources: {area.sources.join(", ")}</p>
      )}
      <a className="button-link" href={href("/disputes")} onClick={onLinkClick("/disputes")}>
        <span>All contested areas</span><span aria-hidden="true">→</span>
      </a>
    </aside>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button className="close" onClick={onClose} aria-label="Close panel">
      ×
    </button>
  );
}

function Missing({ onClose }: { onClose: () => void }) {
  return (
    <aside className="panel" aria-label="Not found">
      <div className="panel-head">
        <p className="empty">Nothing on the map matches this link.</p>
        <CloseButton onClose={onClose} />
      </div>
    </aside>
  );
}
