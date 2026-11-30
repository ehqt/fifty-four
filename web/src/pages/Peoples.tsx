import { useEffect, useState } from "react";
import { isPlaceholder, loadMapData, loadPeoples, linkTitle, type MapData, type PeoplesData } from "../data";
import { href, onLinkClick, useTitle } from "../router";
import { SourceList } from "../components/SidePanel";
import { Reading } from "./Reading";

function useData(): { map: MapData; peoples: PeoplesData } | null | "error" {
  const [value, setValue] = useState<{ map: MapData; peoples: PeoplesData } | null | "error">(null);
  useEffect(() => {
    Promise.all([loadMapData(), loadPeoples()]).then(([map, peoples]) => setValue({ map, peoples }), () => setValue("error"));
  }, []);
  return value;
}

const nameOf = (map: MapData, iso3: string) =>
  map.countries.features.find((f) => f.properties.iso3 === iso3)?.properties.name_long ?? iso3;

function Link({ to, children }: { to: string; children: React.ReactNode }) {
  return <a href={href(to)} onClick={onLinkClick(to)}>{children}</a>;
}

function Credit({ year }: { year: number }) {
  return (
    <p>
      Groups and areas: GeoEPR 2021; cross-border links: EPR-TEK 2021 (ETH Zurich, CC BY-NC-SA 4.0), as of {year}.
      These datasets list politically relevant ethnic groups, so one name can bundle several peoples, and the same
      people can carry different names in different countries. Names are shown as the source spells them.{" "}
      <Link to="/about">Sources</Link>
    </p>
  );
}

export function PeoplesIndexPage() {
  const d = useData();
  if (d === "error") return <Reading><h1>Peoples</h1><p>The data failed to load.</p></Reading>;
  if (!d) return <Reading><h1>Peoples</h1><p>Loading…</p></Reading>;
  const { map, peoples } = d;
  const links = [...peoples.links.values()]
    .map((l) => ({ l, countries: new Set(l.members.map((m) => peoples.groups.get(m)!.iso3)) }))
    .sort((a, b) => b.countries.size - a.countries.size || linkTitle(peoples, a.l).localeCompare(linkTitle(peoples, b.l)));
  return (
    <Reading>
      <h1>Peoples split by borders</h1>
      <p>
        {links.length} cross-border links between groups in Africa's 54 countries. Each joins groups that EPR-TEK
        treats as ethnic kin living on different sides of a border.
      </p>
      <Credit year={peoples.dataYear} />
      <div className="table-scroll">
        <table>
          <thead><tr><th>Linked groups</th><th>Countries</th></tr></thead>
          <tbody>
            {links.map(({ l, countries }) => (
              <tr key={l.id}>
                <td><Link to={`/people/${l.id}`}>{linkTitle(peoples, l)}</Link></td>
                <td>{[...countries].map((c) => nameOf(map, c)).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Reading>
  );
}

export function PeoplePage({ id }: { id: string }) {
  const d = useData();
  const found = d && d !== "error" ? d.peoples.links.get(id) : undefined;
  useTitle(d && d !== "error" && found ? linkTitle(d.peoples, found) : null);
  if (d === "error") return <Reading><h1>People</h1><p>The data failed to load.</p></Reading>;
  if (!d) return <Reading><h1>People</h1><p>Loading…</p></Reading>;
  const { map, peoples } = d;
  const link = peoples.links.get(id);
  if (!link) {
    return (
      <Reading>
        <h1>Not found</h1>
        <p>No cross-border link has this id. <Link to="/people">All peoples</Link></p>
      </Reading>
    );
  }
  const members = link.members.map((m) => peoples.groups.get(m)!);
  const countries = new Set(members.map((g) => g.iso3));
  return (
    <Reading>
      <p><Link to="/people">All peoples</Link></p>
      <h1>{linkTitle(peoples, link)}</h1>
      <p>Lives in {countries.size} countries: {[...countries].map((c) => nameOf(map, c)).join(", ")}.</p>
      <p><Link to={`/?lens=peoples&sel=people:${link.id}`}>See on the map</Link></p>

      <h2>Where they live</h2>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Country</th><th>Group (as named in GeoEPR)</th><th>On the map</th></tr></thead>
          <tbody>
            {members.map((g) => (
              <tr key={g.id}>
                <td>{nameOf(map, g.iso3)}</td>
                <td><Link to={`/?lens=peoples&sel=group:${g.id}`}>{g.name}</Link></td>
                <td>{g.has_area ? "Yes" : `No: ${g.no_area_reason}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {link.outside_africa.length > 0 && (
        <>
          <h3>Linked groups outside Africa</h3>
          <p>{link.outside_africa.map((o) => `${o.group} (${o.state})`).join("; ")}</p>
        </>
      )}

      <h2>Across the border</h2>
      <p>{link.note}</p>
      {link.status && link.status !== "approved" && <p><span className="draft-badge">{link.status}: not yet reviewed</span></p>}
      {!isPlaceholder(link.note) && link.sources.length > 0 && <SourceList ids={link.sources} citations={link.citations ?? []} />}

      <h2>Related stories</h2>
      <p>[placeholder]</p>

      <h2>About this data</h2>
      <Credit year={peoples.dataYear} />
    </Reading>
  );
}
