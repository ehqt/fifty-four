import type { Citation, ConnectionsData, EventsData, KinLink, MapData, MapEvent, PeoplesData, SnapshotData } from "../data";
import { blocMembers, formatDate, formatEventDate, formatFact, isPlaceholder, linkTitle, waterInfo } from "../data";
import { href, onLinkClick } from "../router";
import { SNAPSHOT_YEAR, type Lens, type Selection } from "../state/url";

type Props = {
  data: MapData;
  peoples: PeoplesData | null;
  events: EventsData | null;
  snapshot: SnapshotData | null;
  connections?: ConnectionsData | null;
  lens: Lens;
  selection: Selection;
  onSelect: (sel: Selection) => void;
  onClose: () => void;
};

export function SidePanel({ data, peoples, events, snapshot, connections = null, lens, selection, onSelect, onClose }: Props) {
  if (!selection) return null;
  const countryName = (iso3: string) =>
    data.countries.features.find((f) => f.properties.iso3 === iso3)?.properties.name ?? iso3;

  if (selection.kind === "event") {
    if (!events) return <aside className="panel" aria-busy="true"><p className="empty">Loading…</p></aside>;
    const ev = events.events.find((e) => e.id === selection.id);
    if (!ev) return <Missing onClose={onClose} />;
    return <EventPanel ev={ev} countryName={countryName} onSelect={onSelect} onClose={onClose} />;
  }

  if (selection.kind === "bloc" || selection.kind === "water") {
    if (!connections) return <aside className="panel" aria-busy="true"><p className="empty">Loading…</p></aside>;
    return selection.kind === "bloc" ? (
      <BlocPanel id={selection.id} c={connections} countryName={countryName} onSelect={onSelect} onClose={onClose} />
    ) : (
      <WaterPanel id={selection.id} c={connections} countryName={countryName} onSelect={onSelect} onClose={onClose} />
    );
  }

  if (selection.kind === "group" || selection.kind === "people") {
    if (!peoples) return <aside className="panel" aria-busy="true"><p className="empty">Loading…</p></aside>;
    return selection.kind === "group" ? (
      <GroupPanel id={selection.id} peoples={peoples} countryName={countryName} onSelect={onSelect} onClose={onClose} />
    ) : (
      <PeoplePanel id={selection.id} peoples={peoples} countryName={countryName} onSelect={onSelect} onClose={onClose} />
    );
  }

  if (selection.kind === "country") {
    const c = data.countries.features.find((f) => f.properties.iso3 === selection.id)?.properties;
    if (!c) return <Missing onClose={onClose} />;
    const ind = data.independence.get(c.iso3);
    const links = lens === "connections" && connections ? connections.byCountry.get(c.iso3) : null;
    const groups = lens === "peoples" && peoples
      ? [...peoples.groups.values()].filter((g) => g.iso3 === c.iso3)
      : null;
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
            <dt>Capital</dt><dd>{formatFact(snapshot?.byCountry.get(c.iso3)?.get("capital"))}</dd>
            <dt>Population</dt><dd>{formatFact(snapshot?.byCountry.get(c.iso3)?.get("population"))}</dd>
            <dt>Independence</dt><dd>{ind?.date ? formatDate(ind.date) : ind ? "No colonial independence date" : "[placeholder]"}</dd>
          </dl>
          {ind && (
            <p className="as-of" style={{ marginTop: 10 }}>
              Independence, as the CIA World Factbook gives it: “{ind.text}”
            </p>
          )}
          <p className="as-of" style={{ marginTop: 10 }}>
            As of {SNAPSHOT_YEAR}. Capital: CIA World Factbook. Population: World Bank WDI.
          </p>
        </div>
        {links && (
          <div>
            <div className="section-label">BLOCS</div>
            {links.blocs.length === 0 ? (
              <p className="empty">The Factbook lists no African regional bloc here.</p>
            ) : (
              <ul className="member-list">
                {links.blocs.map((b) => (
                  <li key={b.id}>
                    <button onClick={() => onSelect({ kind: "bloc", id: b.id })}>
                      <span>{b.name}</span><span className="country-name">{b.qualifier ?? b.id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="section-label" style={{ marginTop: 14 }}>SHARED RIVERS AND LAKES</div>
            {links.waters.length === 0 ? (
              <p className="empty">The Factbook lists no major river or lake shared with a neighbour.</p>
            ) : (
              <ul className="member-list">
                {links.waters.map((w) => (
                  <li key={w.id}>
                    <button onClick={() => onSelect({ kind: "water", id: w.id })}>
                      <span>{w.name}</span><span className="country-name">{w.kind}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="as-of" style={{ marginTop: 10 }}>Source: {connections!.asOf}.</p>
          </div>
        )}
        {groups && (
          <div>
            <div className="section-label">GROUPS IN GEOEPR ({peoples!.dataYear})</div>
            {groups.length === 0 ? (
              <p className="empty">GeoEPR lists no politically relevant ethnic groups with a map area here.</p>
            ) : (
              <ul className="member-list">
                {groups.map((g) => (
                  <li key={g.id}>
                    <button onClick={() => onSelect({ kind: "group", id: g.id })}>
                      <span>{g.name}</span>
                      <span className="country-name">{g.split ? "linked across a border" : ""}</span>
                    </button>
                    {!g.has_area && <span className="no-area">Not on the map: {g.no_area_reason}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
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
      {area.status && area.status !== "approved" && <p><span className="draft-badge">{area.status}: not yet reviewed</span></p>}
      {!isPlaceholder(area.note) && area.sources.length > 0 && <SourceList ids={area.sources} citations={area.citations ?? []} />}
      <a className="button-link" href={href("/disputes")} onClick={onLinkClick("/disputes")}>
        <span>All contested areas</span><span aria-hidden="true">→</span>
      </a>
    </aside>
  );
}

type PeopleProps = {
  id: string;
  peoples: PeoplesData;
  countryName: (iso3: string) => string;
  onSelect: (sel: Selection) => void;
  onClose: () => void;
};

function GroupPanel({ id, peoples, countryName, onSelect, onClose }: PeopleProps) {
  const g = peoples.groups.get(id);
  if (!g) return <Missing onClose={onClose} />;
  const links = g.links.map((l) => peoples.links.get(l)).filter((l): l is KinLink => !!l);
  return (
    <aside className="panel" aria-label={`Group: ${g.name} in ${countryName(g.iso3)}`}>
      <div className="panel-head">
        <div>
          <div className="kicker peoples">Group · as of {peoples.dataYear}</div>
          <h2>{g.name}</h2>
          <p className="sub">in {countryName(g.iso3)}</p>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      {!g.has_area && <p className="empty">Not on the map: {g.no_area_reason}.</p>}
      {links.length === 0 ? (
        <p className="empty">EPR-TEK links this group to no group in another African country.</p>
      ) : (
        links.map((l) => (
          <LinkBlock key={l.id} link={l} peoples={peoples} current={id} countryName={countryName} onSelect={onSelect} />
        ))
      )}
      <p className="as-of">
        Group names and areas are GeoEPR's, as of {peoples.dataYear}; cross-border links are EPR-TEK's. Both list
        politically relevant groups, so names can bundle several peoples.
      </p>
    </aside>
  );
}

function PeoplePanel({ id, peoples, countryName, onSelect, onClose }: PeopleProps) {
  const link = peoples.links.get(id);
  if (!link) return <Missing onClose={onClose} />;
  return (
    <aside className="panel" aria-label={`Linked groups: ${linkTitle(peoples, link)}`}>
      <div className="panel-head">
        <div>
          <div className="kicker peoples">Linked across borders · as of {peoples.dataYear}</div>
          <h2>{linkTitle(peoples, link)}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <LinkBlock link={link} peoples={peoples} countryName={countryName} onSelect={onSelect} />
    </aside>
  );
}

function LinkBlock({
  link, peoples, current, countryName, onSelect,
}: {
  link: KinLink;
  peoples: PeoplesData;
  current?: string;
  countryName: (iso3: string) => string;
  onSelect: (sel: Selection) => void;
}) {
  const countries = new Set(link.members.map((m) => peoples.groups.get(m)?.iso3));
  const path = `/people/${link.id}`;
  return (
    <section className="link-block" aria-label="Linked groups">
      <div className="section-label">LIVES IN {countries.size} COUNTRIES</div>
      <ul className="member-list">
        {link.members.map((m) => {
          const g = peoples.groups.get(m);
          if (!g) return null;
          return (
            <li key={m}>
              <button aria-current={m === current} onClick={() => onSelect({ kind: "group", id: m })}>
                <span>{g.name}</span>
                <span className="country-name">{countryName(g.iso3)}</span>
              </button>
              {!g.has_area && <span className="no-area">Not on the map: {g.no_area_reason}</span>}
            </li>
          );
        })}
      </ul>
      {link.outside_africa.length > 0 && (
        <p className="as-of">EPR-TEK also links {link.outside_africa.length} group{link.outside_africa.length > 1 ? "s" : ""} outside Africa.</p>
      )}
      <div>
        <div className="section-label">ACROSS THE BORDER</div>
        <p>{link.note}</p>
        {link.status && link.status !== "approved" && <p><span className="draft-badge">{link.status}: not yet reviewed</span></p>}
        {!isPlaceholder(link.note) && link.sources.length > 0 && <SourceList ids={link.sources} citations={link.citations ?? []} />}
      </div>
      <a className="button-link" href={href(path)} onClick={onLinkClick(path)}>
        <span>People page</span><span aria-hidden="true">→</span>
      </a>
    </section>
  );
}

const EVENT_TYPE: Record<MapEvent["type"], string> = {
  independence: "Independence",
  coup: "Coup",
  war: "Conflict",
  peace: "Peace deal",
  election: "Vote",
  other: "Event",
};

function EventPanel({
  ev, countryName, onSelect, onClose,
}: {
  ev: MapEvent;
  countryName: (iso3: string) => string;
  onSelect: (sel: Selection) => void;
  onClose: () => void;
}) {
  const number = (id: string) => ev.sources.indexOf(id) + 1;
  const dataset = ev.sources.filter((id) => !ev.citations.some((c) => c.id === id));
  return (
    <aside className="panel" aria-label={`Event: ${ev.title}`}>
      <div className="panel-head">
        <div>
          <div className="kicker peoples">{EVENT_TYPE[ev.type]} · {formatEventDate(ev.date)}</div>
          <h2>{ev.title}</h2>
          {ev.status !== "approved" && (
            <p style={{ marginTop: 10 }}><span className="draft-badge">{ev.status}: not yet reviewed</span></p>
          )}
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <ul className="sentences">
        {ev.sentences.map((s, i) => (
          <li key={i}>
            {s.text}
            <sup>{s.sources.map((id) => <a key={id} href={`#cite-${ev.id}-${number(id)}`}>[{number(id)}]</a>)}</sup>
          </li>
        ))}
      </ul>
      <div>
        <div className="section-label">SOURCES</div>
        <ol className="citations">
          {ev.sources.map((id) => {
            const c = ev.citations.find((x) => x.id === id);
            return (
              <li key={id} id={`cite-${ev.id}-${number(id)}`}>
                {c ? (
                  <><a href={c.url} target="_blank" rel="noreferrer">{c.title}</a> ({c.publisher}{c.revision_date ? `, revision of ${formatDate(c.revision_date)}` : ""})</>
                ) : dataset.includes(id) && id === "cia-factbook-2026" ? (
                  "CIA World Factbook, final edition (January 2026)"
                ) : (
                  id
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <ul className="member-list">
        {ev.countries.map((iso3) => (
          <li key={iso3}>
            <button onClick={() => onSelect({ kind: "country", id: iso3 })}>
              <span>{countryName(iso3)}</span><span className="country-name">country →</span>
            </button>
          </li>
        ))}
      </ul>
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

/** Numbered source list for a text: pinned citations by title, registry datasets by name. */
export function SourceList({ ids, citations }: { ids: string[]; citations: Citation[] }) {
  return (
    <div>
      <div className="section-label">SOURCES</div>
      <ol className="citations">
        {ids.map((id) => {
          const c = citations.find((x) => x.id === id);
          return (
            <li key={id}>
              {c ? (
                <>
                  <a href={c.url} target="_blank" rel="noreferrer">{c.title}</a> ({c.publisher}
                  {c.revision_date ? `, revision of ${formatDate(c.revision_date)}` : ""})
                </>
              ) : id === "cia-factbook-2026" ? "CIA World Factbook, final edition (January 2026)" : id}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type ConnectProps = {
  id: string;
  c: ConnectionsData;
  countryName: (iso3: string) => string;
  onSelect: (sel: Selection) => void;
  onClose: () => void;
};

function BlocPanel({ id, c, countryName, onSelect, onClose }: ConnectProps) {
  const name = c.blocNames[id];
  if (!name) return <Missing onClose={onClose} />;
  const members = blocMembers(c, id).sort((a, b) => countryName(a.iso3).localeCompare(countryName(b.iso3)));
  return (
    <aside className="panel" aria-label={`Bloc: ${name}`}>
      <div className="panel-head">
        <div>
          <div className="kicker water">Regional bloc · {id}</div>
          <h2>{name}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <div>
        <div className="section-label">MEMBERS LISTED IN THE FACTBOOK ({members.length})</div>
        <ul className="member-list">
          {members.map((m) => (
            <li key={m.iso3}>
              <button onClick={() => onSelect({ kind: "country", id: m.iso3 })}>
                <span>{countryName(m.iso3)}</span><span className="country-name">{m.qualifier ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="as-of">
        Source: {c.asOf}, "International organization participation" for each country. The Factbook's lists are not
        always complete, so a missing country is not proof it is not a member.
      </p>
    </aside>
  );
}

function WaterPanel({ id, c, countryName, onSelect, onClose }: ConnectProps) {
  const w = waterInfo(c, id);
  if (!w) return <Missing onClose={onClose} />;
  return (
    <aside className="panel" aria-label={`Shared ${w.kind}: ${w.name}`}>
      <div className="panel-head">
        <div>
          <div className="kicker water">Shared {w.kind} · {w.size}</div>
          <h2>{w.name}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <div>
        <div className="section-label">SHARED BY {w.countries.length} COUNTRIES</div>
        <ul className="member-list">
          {w.countries.map((iso3) => (
            <li key={iso3}>
              <button onClick={() => onSelect({ kind: "country", id: iso3 })}>
                <span>{countryName(iso3)}</span><span className="country-name">country →</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="as-of">
        Source: {c.asOf}, "Major rivers" and "Major lakes". A country is listed when its own Factbook entry, or a
        neighbour's, names it as sharing this {w.kind}. Drawn from Natural Earth.
      </p>
    </aside>
  );
}
