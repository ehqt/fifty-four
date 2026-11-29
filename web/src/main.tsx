import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { TopBar } from "./components/Chrome";
import { MapPage } from "./pages/MapPage";
import { PeoplePage, PeoplesIndexPage } from "./pages/Peoples";
import { CountryPage } from "./pages/Country";
import { AboutPage, DisputesPage, NotFoundPage } from "./pages/Reading";
import { useRoute } from "./router";

function App() {
  const route = useRoute();
  return (
    <div className="app">
      <TopBar route={route} />
      {route.page === "map" && <MapPage />}
      {route.page === "about" && <AboutPage />}
      {route.page === "disputes" && <DisputesPage />}
      {route.page === "country" && <CountryPage iso3={route.iso3} />}
      {route.page === "peoples" && <PeoplesIndexPage />}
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
