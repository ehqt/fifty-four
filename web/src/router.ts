// Minimal path router (no dependency). Paths are relative to Vite's BASE_URL
// so the same build works at / and at /<repo>/ on GitHub Pages.

import { useEffect, useState } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export type Route =
  | { page: "map" }
  | { page: "about" }
  | { page: "disputes" }
  | { page: "country"; iso3: string }
  | { page: "peoples" }
  | { page: "people"; id: string }
  | { page: "countries" }
  | { page: "tours" }
  | { page: "tour"; slug: string }
  | { page: "not-found" };

export function matchRoute(pathname: string): Route {
  const path = (pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname).replace(/\/+$/, "") || "/";
  if (path === "/") return { page: "map" };
  if (path === "/about") return { page: "about" };
  if (path === "/disputes") return { page: "disputes" };
  if (path === "/people") return { page: "peoples" };
  if (path === "/countries") return { page: "countries" };
  if (path === "/tours") return { page: "tours" };
  const tour = path.match(/^\/tour\/([a-z0-9-]+)$/i);
  if (tour) return { page: "tour", slug: tour[1].toLowerCase() };
  const people = path.match(/^\/people\/([a-z0-9-]+)$/i);
  if (people) return { page: "people", id: people[1].toLowerCase() };
  const country = path.match(/^\/country\/([a-z]{3})$/i);
  if (country) return { page: "country", iso3: country[1].toUpperCase() };
  return { page: "not-found" };
}

export function href(path: string): string {
  return `${BASE}${path}`;
}

export function navigate(path: string): void {
  window.history.pushState(null, "", href(path));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => matchRoute(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(matchRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return route;
}

/** Internal link that navigates without a full page load. */
export function onLinkClick(path: string) {
  return (e: { preventDefault: () => void; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; button: number }) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(path);
  };
}

/** Keep the tab title in step with client-side navigation (static pages set it on first load). */
export function useTitle(title: string | null): void {
  useEffect(() => {
    if (title) document.title = title === "Fifty-Four" ? "Fifty-Four · Modern Africa, mapped" : `${title} · Fifty-Four`;
  }, [title]);
}
