"""Build the M1 map data: raw Natural Earth -> web/public/data/map.topojson.

Run: npm run data   (uv run --project pipeline python pipeline/build_map.py)

Layers in the output TopoJSON:
  countries  the 54 states (UN members in Africa). Somaliland is merged into
             Somalia: shown neither as a country nor erased (it is a dispute).
  land       African land that is not one of the 54 (Western Sahara, Bir Tawil).
  disputes   contested areas from config/disputes.json, drawn dashed.
  context    neighbouring land outside Africa, for orientation only.
Also writes web/public/data/manifest.json naming every source id used, which
validate.py checks against the registry.
"""

import json
import subprocess
import sys
from pathlib import Path

import geopandas as gpd
from shapely import make_valid
from shapely.geometry import box

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "natural-earth"
BUILD = ROOT / "build"
OUT = ROOT / "web" / "public" / "data"
CONFIG = ROOT / "pipeline" / "config"

COUNTRIES = RAW / "ne_10m_admin_0_countries" / "ne_10m_admin_0_countries.shp"
DISPUTED = RAW / "ne_10m_admin_0_disputed_areas" / "ne_10m_admin_0_disputed_areas.shp"

# Natural Earth files these under CONTINENT == "Africa" but they are not UN members.
NOT_STATES = {"SAH": "Western Sahara", "SOL": "Somaliland", "BRT": "Bir Tawil"}
# UN members in Africa that Natural Earth files under "Seven seas (open ocean)".
OCEAN_STATES = {"MUS", "SYC"}
MERGE_INTO = {"SOL": "SOM"}  # Somaliland's polygon joins Somalia's outline.
CONTEXT_BBOX = box(-80, -70, 120, 75)


def load_countries() -> gpd.GeoDataFrame:
    c = gpd.read_file(COUNTRIES)
    c["geometry"] = c.geometry.apply(make_valid)
    return c


def build_countries(c: gpd.GeoDataFrame) -> tuple:
    african = c[(c.CONTINENT == "Africa") | c.ADM0_A3.isin(OCEAN_STATES)].copy()

    for src, dst in MERGE_INTO.items():
        merged = african.loc[african.ADM0_A3.isin([src, dst])].union_all()
        african.loc[african.ADM0_A3 == dst, "geometry"] = gpd.GeoSeries([merged], crs=african.crs).values

    states = african[~african.ADM0_A3.isin(NOT_STATES)].copy()
    if len(states) != 54:
        sys.exit(f"expected 54 states, got {len(states)}: {sorted(states.ADM0_A3)}")
    if (states.ISO_A3 == "-99").any():
        sys.exit(f"missing ISO3: {list(states[states.ISO_A3 == '-99'].NAME)}")

    countries = gpd.GeoDataFrame(
        {
            "iso3": states.ISO_A3,
            "name": states.NAME,
            "name_long": states.NAME_LONG,
            "label_x": states.LABEL_X.round(3),
            "label_y": states.LABEL_Y.round(3),
            "labelrank": states.LABELRANK.astype(int),
        },
        geometry=states.geometry,
        crs=states.crs,
    ).sort_values("iso3")

    other = african[african.ADM0_A3.isin(set(NOT_STATES) - set(MERGE_INTO))]
    land = gpd.GeoDataFrame(
        {"id": other.ADM0_A3.str.lower(), "name": other.ADM0_A3.map(NOT_STATES)},
        geometry=other.geometry,
        crs=other.crs,
    )

    rest = c[~c.ADM0_A3.isin(set(african.ADM0_A3))]
    rest = rest[rest.intersects(CONTEXT_BBOX)]
    context = gpd.GeoDataFrame(geometry=rest.geometry.intersection(CONTEXT_BBOX), crs=rest.crs)
    context = context[~context.is_empty]
    return countries, land, context


def build_disputes() -> gpd.GeoDataFrame:
    config = json.loads((CONFIG / "disputes.json").read_text())
    d = gpd.read_file(DISPUTED)
    d["geometry"] = d.geometry.apply(make_valid)
    parts = []
    for dispute in config["disputes"]:
        rows = d[d.BRK_NAME.isin(dispute["ne_brk_names"])]
        if len(rows) != dispute["ne_rows"]:
            sys.exit(f"{dispute['id']}: expected {dispute['ne_rows']} NE rows, found {len(rows)}")
        parts.append({"id": dispute["id"], "name": dispute["name"], "geometry": rows.union_all()})
    return gpd.GeoDataFrame(parts, geometry="geometry", crs=d.crs)


def main() -> None:
    BUILD.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    countries, land, context = build_countries(load_countries())
    disputes = build_disputes()

    layers = {"countries": countries, "land": land, "disputes": disputes, "context": context}
    paths = []
    for name, gdf in layers.items():
        p = BUILD / f"{name}.geojson"
        gdf.to_file(p, driver="GeoJSON")
        paths.append(str(p))

    subprocess.run(
        [
            "npx", "--no-install", "mapshaper",
            "-i", *paths, "combine-files", "snap",
            "-simplify", "weighted", "5%", "keep-shapes",
            "-clean",
            "-o", "format=topojson", "quantization=100000", str(OUT / "map.topojson"),
        ],
        check=True,
        cwd=ROOT,
    )

    manifest = {
        "map.topojson": {
            "sources": ["natural-earth"],
            "layers": list(layers),
            "derived_from": [str(p.relative_to(ROOT)) for p in (COUNTRIES, DISPUTED)],
        }
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    (OUT / "disputes.json").write_text((CONFIG / "disputes.json").read_text())
    size = (OUT / "map.topojson").stat().st_size
    print(f"ok: {len(countries)} countries, {len(disputes)} disputes, map.topojson {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
