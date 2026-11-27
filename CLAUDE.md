# Fifty-Four

Map-centred static site about modern Africa for curious adults. Full spec: `SPEC.md` — read it before any work.

## Reference material in this repo

- `mockups/` — visual reference for the home map (Main), a country page (Kenya) and a story page. They were made in a design tool, so the markup (`<x-dc>`, `<helmet>`) is not production code; match the layout, type (Space Grotesk headings, Inter body) and colours, not the markup.
  - Colours: map ground `#0E131A`, land `#28323F`, panel `#141A22`, peoples accent `#F2A93B`, country accent `#1F6F68`, reading pages `#F4F5F2`.
- `assets/*.svg` — static maps for the mockups only.
- `scripts/gen-mockup-maps.js` — how those SVGs were made (world-atlas + d3-geo). The homeland shapes in it are hand-drawn and ILLUSTRATIVE; never ship them as data.

## Rules

- Stack: Python + DuckDB data pipeline → static JSON/TopoJSON; React + Vite + MapLibre GL front end; GitHub Pages.
- No invented facts or people. Missing figures stay as `[placeholder]` until sourced.
- Every event, snapshot figure and dispute note carries a source id; the build fails without one.
- Content files go through draft → verifier agent → Eric review before merge (see SPEC.md).
- Contested places: dashed borders and a neutral "who claims what" note; never pick a side.
- Snapshot year is 2025.

## Where to start

Milestone M0 (sources) then M1 (map shell). Ask before choosing the ethnic layer (Murdock vs GREG).
