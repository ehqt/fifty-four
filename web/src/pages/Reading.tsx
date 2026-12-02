import { useEffect, useState, type ReactNode } from "react";
import registry from "../../../pipeline/sources.json";
import { loadMapData, type Dispute } from "../data";
import { SourceList } from "../components/SidePanel";
import { href, onLinkClick } from "../router";
import { SNAPSHOT_YEAR } from "../state/url";

type Source = (typeof registry.sources)[number];
const SOURCES: Record<string, Source> = Object.fromEntries(registry.sources.map((s) => [s.id, s]));

export function Reading({ children }: { children: ReactNode }) {
  return (
    <main className="reading">
      <div className="reading-inner">{children}</div>
    </main>
  );
}

function useJson<T>(file: string): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/${file}`).then((r) => r.json()).then(setValue, () => setValue(null));
  }, [file]);
  return value;
}

export function AboutPage() {
  const manifest = useJson<Record<string, { sources: string[] }>>("manifest.json");
  const used = [...new Set(Object.values(manifest ?? {}).flatMap((m) => m.sources))];
  return (
    <Reading>
      <h1>About Fifty-Four</h1>
      <p>Fifty-Four is a yearly snapshot. Figures and events are as of {SNAPSHOT_YEAR}.</p>

      <h2>Sources used on this site</h2>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Source</th><th>License</th><th>Credit</th></tr></thead>
          <tbody>
            {used.map((id) => {
              const s = SOURCES[id];
              return s ? (
                <tr key={id}>
                  <td><a href={s.homepage}>{s.title}</a></td>
                  <td><a href={s.license_url}>{s.license}</a></td>
                  <td>{s.attribution}</td>
                </tr>
              ) : null;
            })}
          </tbody>
        </table>
      </div>

      <h2>Contested places</h2>
      <p>
        Disputed borders are drawn dashed, and each contested area has a short note on who claims what.
        The map does not take a side. <a href={href("/disputes")} onClick={onLinkClick("/disputes")}>See all contested areas</a>.
      </p>

      <h2>Methods</h2>
      <p>
        Every figure and sentence on the site cites a source. Data comes from the datasets above and is rebuilt by a
        small open pipeline. Written texts (events, country summaries, tours and contested-area notes) cite pinned
        revisions of Wikipedia articles (CC BY-SA 4.0) or the CIA World Factbook, and each text lists its sources.
        Every text is drafted, then checked sentence by sentence against its sources by a separate reviewer, then
        approved by the editor before it is published. The build refuses any text that is unsourced or unapproved.
      </p>

      <h3>Independence slider</h3>
      <p>
        Dates come from the final edition of the CIA World Factbook (January 2026), which is in the public domain.
        The slider uses the first date in each country's Factbook entry; the country panel quotes the whole entry,
        so where the Factbook gives several dates you can see them all. Ethiopia's entry has no colonial
        independence date, so it is shown as independent throughout.
      </p>

      <h3>Country snapshot</h3>
      <p>
        Each country page shows figures as of {SNAPSHOT_YEAR}. Population, urban share, GDP per person and internet
        use come from the World Bank's World Development Indicators (CC BY 4.0); capitals and median age from the
        final CIA World Factbook. Where a {SNAPSHOT_YEAR} figure is missing we show the latest from 2020 on, with its
        year in brackets; anything older is left as a placeholder. The "how it connects" section (regional blocs,
        shared rivers and lakes, languages) is as the final Factbook lists it.
      </p>

      <h3>Connections</h3>
      <p>
        The Connections lens shows the African Union and the eight regional economic communities it recognises, and
        the major rivers and lakes that countries share, as the final CIA World Factbook (January 2026) lists them.
        The Factbook's bloc lists are not always complete: for example, it leaves Guinea out of the African Union and
        ECOWAS altogether rather than listing it as suspended. Rivers and lakes are drawn from Natural Earth.
      </p>

      <h3>Peoples vs borders</h3>
      <p>
        Group areas come from GeoEPR 2021 and cross-border links from EPR-TEK 2021, both from ETH Zurich's Ethnic
        Power Relations project. For each country we take each group's latest period; the data runs to 2021, so this
        lens is as of 2021, not {SNAPSHOT_YEAR}. Areas are simplified and trimmed to the Natural Earth borders drawn
        on the map. A group is marked as linked across a border when EPR-TEK joins it to a group in another of the
        54 countries. Groups that GeoEPR codes as statewide, dispersed or otherwise without a regional area are listed
        but not drawn. These datasets cover politically relevant ethnic groups, not every people, and names are kept
        as the source spells them. Derived files are published under CC BY-NC-SA 4.0.{" "}
        <a href={href("/people")} onClick={onLinkClick("/people")}>All linked groups</a>.
      </p>

      <h2>Corrections and takedowns</h2>
      <p>
        To report an error, or to ask for something to be removed, open an issue at{" "}
        <a href="https://github.com/ehqt/fifty-four/issues">github.com/ehqt/fifty-four/issues</a>. Corrections and
        takedown requests are handled within days, and corrected texts go through the same checks as new ones.
      </p>
    </Reading>
  );
}

export function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  useEffect(() => {
    loadMapData().then((d) => setDisputes(d.disputeInfo), () => setDisputes([]));
  }, []);
  return (
    <Reading>
      <h1>Contested places</h1>
      <p>Each area below is drawn with a dashed border on the map. Notes state who claims what, without taking a side.</p>
      {(disputes ?? []).map((d) => (
        <section key={d.id}>
          <h2>
            <a href={href(`/?sel=dispute:${d.id}`)} onClick={onLinkClick(`/?sel=dispute:${d.id}`)}>{d.name}</a>
          </h2>
          <p><strong>Who claims what:</strong> {d.claimants}</p>
          <p>{d.note}</p>
          {d.status && d.status !== "approved" && <p><span className="draft-badge">{d.status}: not yet reviewed</span></p>}
          {d.sources.length > 0 && <SourceList ids={d.sources} citations={d.citations ?? []} />}
        </section>
      ))}
    </Reading>
  );
}

export function NotFoundPage() {
  return (
    <Reading>
      <h1>Page not found</h1>
      <p><a href={href("/")} onClick={onLinkClick("/")}>Back to the map</a></p>
    </Reading>
  );
}
