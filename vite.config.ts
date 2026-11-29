import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages serves 404.html for unknown paths; a copy of index.html lets
// client-side routes like /country/ken load directly.
const spaFallback = () => ({
  name: "spa-404-fallback",
  closeBundle() {
    const dist = resolve(__dirname, "dist");
    copyFileSync(resolve(dist, "index.html"), resolve(dist, "404.html"));
  },
});

// Every known page gets its own index.html with its own title, description and
// share card, so links open with HTTP 200 and previews show the right page.
// The app still renders client-side; only <head> differs.
const ORIGIN = process.env.SITE_ORIGIN ?? "https://ehqt.github.io";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const json = (file: string) => JSON.parse(readFileSync(resolve(__dirname, "web/public/data", file), "utf8"));

function routes(): { path: string; title: string; description: string }[] {
  const site = "A map-centred guide to modern Africa: its 54 nations, the peoples who span their borders, and how they connect.";
  const topo = json("map.topojson");
  const countries: { iso3: string; name_long: string }[] = topo.objects.countries.geometries.map((g: { properties: unknown }) => g.properties);
  const texts = new Map<string, string>(json("countries.json").countries.map((c: { iso3: string; summary: { text: string }[] }) => [c.iso3, c.summary.map((s) => s.text).join(" ")]));
  const tours: { slug: string; title: string; intro: { text: string }[] }[] = json("tours.json").tours;
  const peoples = json("peoples.json");
  const groups = new Map<string, { name: string }>(peoples.groups.map((g: { id: string; name: string }) => [g.id, g]));
  const out = [
    { path: "/", title: "Fifty-Four · Modern Africa, mapped", description: site },
    { path: "/about", title: "About · Fifty-Four", description: "Sources, methods and the snapshot year behind Fifty-Four." },
    { path: "/disputes", title: "Contested places · Fifty-Four", description: "Every contested area on the map and who claims what, without taking a side." },
    { path: "/countries", title: "Countries · Fifty-Four", description: "All 54 African countries, each with a sourced 2025 snapshot." },
    { path: "/people", title: "Peoples split by borders · Fifty-Four", description: "Ethnic groups linked across Africa's borders, from GeoEPR and EPR-TEK 2021." },
    { path: "/tours", title: "Guided tours · Fifty-Four", description: "Short guided walks across the map of Africa." },
  ];
  for (const c of countries) {
    out.push({ path: `/country/${c.iso3.toLowerCase()}`, title: `${c.name_long} · Fifty-Four`, description: texts.get(c.iso3) ?? `${c.name_long}: a 2025 snapshot, timeline, peoples across the border and how it connects.` });
  }
  for (const t of tours) out.push({ path: `/tour/${t.slug}`, title: `${t.title} · Fifty-Four`, description: t.intro.map((s) => s.text).join(" ") });
  for (const l of peoples.links as { id: string; members: string[] }[]) {
    const names = [...new Set(l.members.map((m) => groups.get(m)?.name ?? m))].slice(0, 3).join(" / ");
    out.push({ path: `/people/${l.id}`, title: `${names} · Fifty-Four`, description: `Groups linked across borders in EPR-TEK 2021: ${names}.` });
  }
  return out;
}

const pages = (base: string) => ({
  name: "static-pages",
  closeBundle() {
    const dist = resolve(__dirname, "dist");
    const template = readFileSync(resolve(dist, "index.html"), "utf8");
    const image = `${ORIGIN}${base}og.png`;
    for (const r of routes()) {
      const url = `${ORIGIN}${base}${r.path.slice(1)}`;
      const head = [
        `<title>${esc(r.title)}</title>`,
        `<meta name="description" content="${esc(r.description)}" />`,
        `<link rel="canonical" href="${url}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="Fifty-Four" />`,
        `<meta property="og:title" content="${esc(r.title)}" />`,
        `<meta property="og:description" content="${esc(r.description)}" />`,
        `<meta property="og:url" content="${url}" />`,
        `<meta property="og:image" content="${image}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
      ].join("\n    ");
      const html = template
        .replace(/<title>[\s\S]*?<\/title>/, "")
        .replace(/<meta name="description"[^>]*>/, "")
        .replace("</head>", `  ${head}\n  </head>`);
      const file = resolve(dist, r.path === "/" ? "index.html" : `${r.path.slice(1)}/index.html`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, html);
    }
  },
});

// MapLibre 6 derives its worker URL at runtime from its own module URL, so no
// bundler picks the worker up. Serve it in dev and emit it in the build; the
// app points MapLibre at it with setWorkerUrl (see map/MapView.tsx).
const WORKER = resolve(__dirname, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const maplibreWorker = () => ({
  name: "maplibre-worker",
  configureServer(server: { middlewares: { use: (path: string, fn: (req: unknown, res: { setHeader: (k: string, v: string) => void; end: (b: Buffer) => void }) => void) => void } }) {
    server.middlewares.use("/vendor/maplibre-gl-worker.mjs", (_req, res) => {
      res.setHeader("Content-Type", "text/javascript");
      res.end(readFileSync(WORKER));
    });
  },
  generateBundle(this: { emitFile: (f: { type: "asset"; fileName: string; source: Buffer }) => void }) {
    this.emitFile({ type: "asset", fileName: "vendor/maplibre-gl-worker.mjs", source: readFileSync(WORKER) });
  },
});

export default defineConfig({
  root: "web",
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), maplibreWorker(), spaFallback(), pages(process.env.BASE_PATH ?? "/")],
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: true,
    // The one big chunk is MapLibre GL (~1.1 MB), split off and loaded only on map pages.
    chunkSizeWarningLimit: 1200,
  },
});
