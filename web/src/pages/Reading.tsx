import { useEffect, useState, type ReactNode } from "react";
import registry from "../../../pipeline/sources.json";
import { loadMapData, type Dispute } from "../data";
import { href, onLinkClick } from "../router";
import { SNAPSHOT_YEAR } from "../state/url";

type Source = (typeof registry.sources)[number];
const SOURCES: Record<string, Source> = Object.fromEntries(registry.sources.map((s) => [s.id, s]));

function Reading({ children }: { children: ReactNode }) {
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
      <p>[placeholder]</p>

      <h2>Corrections and takedowns</h2>
      <p>[placeholder]</p>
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
        </section>
      ))}
    </Reading>
  );
}

export function CountryPage({ iso3 }: { iso3: string }) {
  return (
    <Reading>
      <h1>{iso3}</h1>
      <p>Country pages are in progress. [placeholder]</p>
      <p><a href={href(`/?sel=country:${iso3}`)} onClick={onLinkClick(`/?sel=country:${iso3}`)}>See it on the map</a></p>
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
