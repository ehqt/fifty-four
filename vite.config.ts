import { copyFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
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
  plugins: [react(), maplibreWorker(), spaFallback()],
  build: { outDir: resolve(__dirname, "dist"), emptyOutDir: true },
});
