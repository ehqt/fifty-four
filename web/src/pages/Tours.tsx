import { useEffect, useState } from "react";
import { loadTours, type Tour } from "../data";
import { href, onLinkClick } from "../router";
import { Reading } from "./Reading";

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

