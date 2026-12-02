import { useEffect, useState } from "react";
import {
  formatDate,
  formatEventDate,
  formatFact,
  linkTitle,
  loadConnections,
  loadCountryTexts,
  loadEvents,
  loadMapData,
  loadPeoples,
  loadSnapshot,
  type ConnectionsData,
  type CountryText,
  type EventsData,
  type MapData,
  type MapEvent,
  type PeoplesData,
  type SnapshotData,
} from "../data";
import { href, onLinkClick, useTitle } from "../router";
import { Reading } from "./Reading";

type Loaded = { map: MapData; snapshot: SnapshotData; events: EventsData; peoples: PeoplesData; connections: ConnectionsData; texts: Map<string, CountryText> };

function Link({ to, children }: { to: string; children: React.ReactNode }) {
  return <a href={href(to)} onClick={onLinkClick(to)}>{children}</a>;
}

export function CountryPage({ iso3 }: { iso3: string }) {
  const [d, setD] = useState<Loaded | null | "error">(null);
  useEffect(() => {
    Promise.all([loadMapData(), loadSnapshot(), loadEvents(), loadPeoples(), loadConnections(), loadCountryTexts()]).then(
      ([map, snapshot, events, peoples, connections, texts]) => setD({ map, snapshot, events, peoples, connections, texts }),
      () => setD("error"),
    );
  }, []);
  const pageName = d && d !== "error" ? d.map.countries.features.find((f) => f.properties.iso3 === iso3)?.properties.name_long ?? null : null;
  useTitle(pageName);
  if (d === "error") return <Reading><h1>Country</h1><p>The data failed to load.</p></Reading>;
  if (!d) return <Reading><p>Loading…</p></Reading>;

  const { map, snapshot, events, peoples, connections, texts } = d;
  const nameOf = (c: string) => map.countries.features.find((f) => f.properties.iso3 === c)?.properties.name_long ?? c;
  const country = map.countries.features.find((f) => f.properties.iso3 === iso3)?.properties;
  if (!country) {
    return <Reading><h1>Not found</h1><p>No country has this code. <Link to="/">Back to the map</Link></p></Reading>;
  }
  const ind = map.independence.get(iso3);
  const facts = snapshot.byCountry.get(iso3);
  const own = events.events.filter((e) => e.countries.includes(iso3) && e.year >= 1950);
  const text = texts.get(iso3);
  const key = (text?.key_events ?? []).map((id) => events.events.find((e) => e.id === id)).filter((e): e is MapEvent => !!e);
  const summarySources = text ? text.sources.map((id) => text.citations.find((c) => c.id === id)?.title ?? (id === "cia-factbook-2026" ? "CIA World Factbook, final edition (January 2026)" : id)) : [];
  const mapPath = `/?sel=country:${iso3}`;

  // Cross-border links touching this country's groups: one row per link.
  const groups = [...peoples.groups.values()].filter((g) => g.iso3 === iso3);
  const links = [...new Set(groups.flatMap((g) => g.links))]
    .map((lid) => peoples.links.get(lid)!)
    .filter(Boolean)
    .map((l) => {
      const members = l.members.map((m) => peoples.groups.get(m)!);
      return {
        link: l,
        here: members.filter((g) => g.iso3 === iso3).map((g) => g.name),
        abroad: [...new Set(members.filter((g) => g.iso3 !== iso3).map((g) => g.iso3))],
      };
    })
    .sort((a, b) => b.abroad.length - a.abroad.length || a.here[0].localeCompare(b.here[0]));

  return (
    <Reading>
      <div className="kicker country">Country</div>
      <h1>{country.name_long}</h1>
      {text && (
        <p className="lede">
          {text.summary.map((s) => s.text).join(" ")}
          {text.status !== "approved" && <span className="draft-badge"> {text.status}: not yet reviewed</span>}
          <span className="lede-source"> Source: {summarySources.join("; ")}.</span>
        </p>
      )}
      <p><Link to={mapPath}>See {country.name} on the map</Link></p>

      <section className="snapshot" aria-label="Snapshot">
        <dl className="snapshot-grid">
          <div>
            <dt>Independence</dt>
            <dd>{ind?.date ? formatDate(ind.date) : ind ? "No colonial independence date" : "[placeholder]"}</dd>
          </div>
          {snapshot.fields.map((f) => {
            const fact = facts?.get(f.key);
            const older = fact?.year && fact.year < snapshot.year;
            return (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>
                  {formatFact(fact)}
                  {older && <span className="fact-year"> ({fact!.year})</span>}
                </dd>
              </div>
            );
          })}
        </dl>
        <p className="snapshot-note">
          Snapshot as of {snapshot.year}. A year in brackets marks the latest figure available. Capital: CIA World
          Factbook, final edition (January 2026). Population, urban share, GDP per person (current US$) and internet
          use: World Bank, World Development Indicators (CC BY 4.0). Median age: CIA World Factbook, 2025 estimate. {ind && <>Independence, as the Factbook gives it: “{ind.text}”</>}
        </p>
      </section>

      {key.length > 0 && (
        <>
          <h2>Five events that shaped {country.name}</h2>
          <ol className="timeline">
            {key.map((e) => <EventItem key={e.id} ev={e} nameOf={nameOf} iso3={iso3} />)}
          </ol>
        </>
      )}

      <h2>Timeline, 1950 to today</h2>
      {own.length === 0 ? (
        <p>[placeholder] Events for this country have not been written yet.</p>
      ) : (
        <ul className="timeline-compact">
          {own.map((e) => (
            <li key={e.id}>
              <span>{formatEventDate(e.date)}</span>
              <Link to={`/?sel=event:${e.id}`}>{e.title}</Link>
            </li>
          ))}
        </ul>
      )}
      {own.length > 0 && (
        <p><Link to={`/?year=${own[0].year}`}>Watch {country.name} on the time slider</Link></p>
      )}

      <h2>Peoples across the border</h2>
      {links.length === 0 ? (
        <p>EPR-TEK links no group in {country.name} to a group in another African country.</p>
      ) : (
        <>
          <ul className="kin-list">
            {links.map(({ link, here, abroad }) => (
              <li key={link.id}>
                <Link to={`/people/${link.id}`}>{linkTitle(peoples, link)}</Link>
                <span>
                  {here.join(", ")} here; also in {abroad.map(nameOf).join(", ")}
                </span>
              </li>
            ))}
          </ul>
          <p className="snapshot-note">
            Groups and links: GeoEPR and EPR-TEK 2021 (ETH Zurich, CC BY-NC-SA 4.0), as of {peoples.dataYear}. Names
            are the source's; one name can bundle several peoples.
          </p>
        </>
      )}

      <h2>How {country.name} connects</h2>
      <Connects iso3={iso3} data={connections} nameOf={nameOf} />
    </Reading>
  );
}

function EventItem({ ev, nameOf, iso3 }: { ev: MapEvent; nameOf: (c: string) => string; iso3: string }) {
  const others = ev.countries.filter((c) => c !== iso3);
  const n = (id: string) => ev.sources.indexOf(id) + 1;
  return (
    <li id={ev.id}>
      <div className="timeline-date">{formatEventDate(ev.date)}</div>
      <h3>
        <Link to={`/?sel=event:${ev.id}`}>{ev.title}</Link>
      </h3>
      {others.length > 0 && <p className="snapshot-note">Also {others.map(nameOf).join(", ")}</p>}
      <p>
        {ev.sentences.map((s, i) => (
          <span key={i}>
            {s.text}
            <sup>{s.sources.map((id) => `[${n(id)}]`).join("")}</sup>{" "}
          </span>
        ))}
      </p>
      <ol className="citations">
        {ev.sources.map((id) => {
          const c = ev.citations.find((x) => x.id === id);
          return (
            <li key={id}>
              {c ? (
                <>
                  <a href={c.url} target="_blank" rel="noreferrer">{c.title}</a> ({c.publisher}
                  {c.revision_date ? `, revision of ${formatDate(c.revision_date)}` : ""})
                </>
              ) : id === "cia-factbook-2026" ? (
                "CIA World Factbook, final edition (January 2026)"
              ) : (
                id
              )}
            </li>
          );
        })}
      </ol>
    </li>
  );
}

function Connects({ iso3, data, nameOf }: { iso3: string; data: ConnectionsData; nameOf: (c: string) => string }) {
  const c = data.byCountry.get(iso3);
  if (!c) return <p>[placeholder]</p>;
  return (
    <div className="connects">
      <section>
        <div className="section-label">BLOCS</div>
        {c.blocs.length === 0 ? (
          <p>The Factbook lists no African regional bloc for {nameOf(iso3)}.</p>
        ) : (
          <ul className="chips">
            {c.blocs.map((b) => (
              <li key={b.id}>
                <strong><Link to={`/?lens=connections&sel=bloc:${b.id}`}>{b.name}</Link></strong>
                {b.qualifier && <span>{b.qualifier}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <div className="section-label">SHARED RIVERS AND LAKES</div>
        {c.waters.length === 0 ? (
          <p>The Factbook lists no major river or lake that {nameOf(iso3)} shares.</p>
        ) : (
          <ul className="chips">
            {c.waters.map((w) => (
              <li key={w.name}>
                <strong><Link to={`/?lens=connections&sel=water:${w.id}`}>{w.name}</Link></strong>
                <span>
                  {w.size} · with {w.shared_with.map((s) => (s.iso3 ? nameOf(s.iso3) : s.name)).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <div className="section-label">LANGUAGES</div>
        <p>{c.languages}</p>
      </section>
      <p className="snapshot-note">
        Source: {data.asOf}. Blocs are the African Union and the eight regional economic communities it recognises,
        as the Factbook lists them. A river or lake appears when the Factbook entry of any country sharing it lists it.
      </p>
    </div>
  );
}

export function CountriesIndexPage() {
  const [d, setD] = useState<{ map: MapData; texts: Map<string, CountryText> } | null>(null);
  useEffect(() => {
    Promise.all([loadMapData(), loadCountryTexts()]).then(([map, texts]) => setD({ map, texts }));
  }, []);
  if (!d) return <Reading><h1>Countries</h1><p>Loading…</p></Reading>;
  const all = d.map.countries.features.map((f) => f.properties).sort((a, b) => a.name.localeCompare(b.name));
  const featured = all.filter((c) => d.texts.has(c.iso3));
  return (
    <Reading>
      <h1>Countries</h1>
      <p>Every one of the 54 has a page with a 2025 snapshot. These {featured.length} also have a summary and five key events.</p>
      <ul className="chips">
        {featured.map((c) => (
          <li key={c.iso3}><Link to={`/country/${c.iso3.toLowerCase()}`}>{c.name_long}</Link></li>
        ))}
      </ul>
      <h2>All 54</h2>
      <ul className="country-grid">
        {all.map((c) => (
          <li key={c.iso3}><Link to={`/country/${c.iso3.toLowerCase()}`}>{c.name_long}</Link></li>
        ))}
      </ul>
    </Reading>
  );
}
