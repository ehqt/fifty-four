import { useEffect, useState } from "react";
import {
  formatDate,
  formatEventDate,
  formatFact,
  linkTitle,
  loadEvents,
  loadMapData,
  loadPeoples,
  loadSnapshot,
  type EventsData,
  type MapData,
  type MapEvent,
  type PeoplesData,
  type SnapshotData,
} from "../data";
import { href, onLinkClick } from "../router";
import { Reading } from "./Reading";

type Loaded = { map: MapData; snapshot: SnapshotData; events: EventsData; peoples: PeoplesData };

function Link({ to, children }: { to: string; children: React.ReactNode }) {
  return <a href={href(to)} onClick={onLinkClick(to)}>{children}</a>;
}

export function CountryPage({ iso3 }: { iso3: string }) {
  const [d, setD] = useState<Loaded | null | "error">(null);
  useEffect(() => {
    Promise.all([loadMapData(), loadSnapshot(), loadEvents(), loadPeoples()]).then(
      ([map, snapshot, events, peoples]) => setD({ map, snapshot, events, peoples }),
      () => setD("error"),
    );
  }, []);
  if (d === "error") return <Reading><h1>Country</h1><p>The data failed to load.</p></Reading>;
  if (!d) return <Reading><p>Loading…</p></Reading>;

  const { map, snapshot, events, peoples } = d;
  const nameOf = (c: string) => map.countries.features.find((f) => f.properties.iso3 === c)?.properties.name ?? c;
  const country = map.countries.features.find((f) => f.properties.iso3 === iso3)?.properties;
  if (!country) {
    return <Reading><h1>Not found</h1><p>No country has this code. <Link to="/">Back to the map</Link></p></Reading>;
  }
  const ind = map.independence.get(iso3);
  const facts = snapshot.byCountry.get(iso3);
  const own = events.events.filter((e) => e.countries.includes(iso3) && e.year >= 1950);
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

      <h2>Events, 1950 to today</h2>
      {own.length === 0 ? (
        <p>[placeholder] Events for this country have not been written yet.</p>
      ) : (
        <ol className="timeline">
          {own.map((e) => <EventItem key={e.id} ev={e} nameOf={nameOf} iso3={iso3} />)}
        </ol>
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
      <p>[placeholder] Blocs, shared rivers and lakes, and languages are being sourced.</p>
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
