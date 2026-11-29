import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./styles.css";

import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { TopBar } from "./components/Chrome";
import { CountriesIndexPage, CountryPage } from "./pages/Country";
import { PeoplePage, PeoplesIndexPage } from "./pages/Peoples";
import { AboutPage, DisputesPage, NotFoundPage } from "./pages/Reading";
import { ToursIndexPage } from "./pages/Tours";
import { useRoute, useTitle } from "./router";

// The map pages carry MapLibre; load them only when a map is shown.
const MapPage = lazy(() => import("./pages/MapPage").then((m) => ({ default: m.MapPage })));
const TourPage = lazy(() => import("./pages/Tour").then((m) => ({ default: m.TourPage })));

function App() {
  const route = useRoute();
  // Pages with a data-driven name (country, tour, people) set their own title.
  const titles: Partial<Record<string, string>> = {
    map: "Fifty-Four", about: "About", disputes: "Contested places", countries: "Countries",
    peoples: "Peoples split by borders", tours: "Guided tours", "not-found": "Page not found",
  };
  useTitle(titles[route.page] ?? null);
  return (
    <div className="app">
      <TopBar route={route} />
      {route.page === "map" && <Suspense fallback={<div className="stage" />}><MapPage /></Suspense>}
      {route.page === "about" && <AboutPage />}
      {route.page === "disputes" && <DisputesPage />}
      {route.page === "country" && <CountryPage iso3={route.iso3} />}
      {route.page === "peoples" && <PeoplesIndexPage />}
      {route.page === "countries" && <CountriesIndexPage />}
      {route.page === "tours" && <ToursIndexPage />}
      {route.page === "tour" && <Suspense fallback={<div className="stage" />}><TourPage slug={route.slug} /></Suspense>}
      {route.page === "people" && <PeoplePage id={route.id} />}
      {route.page === "not-found" && <NotFoundPage />}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
