"""Draw the shared rivers and lakes for the Connections lens -> web/public/data/waters.topojson.

Run after build_connections.py (npm run data runs it). Which waters exist, and
which countries share them, comes from connections.json (CIA World Factbook).
This script only draws them, from Natural Earth (public domain), using the
stretch names in pipeline/config/waters.json.

Layers: rivers (lines) and lakes (polygons), each feature tagged with the
water id from connections.json. The build fails if a water has no geometry or
the config names a water the Factbook doesn't list.
"""

import json
import subprocess
import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd
from shapely.geometry import box

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "natural-earth"
BUILD = ROOT / "build"
OUT = ROOT / "web" / "public" / "data"
CONFIG = ROOT / "pipeline" / "config" / "waters.json"
RIVERS = RAW / "ne_10m_rivers_lake_centerlines" / "ne_10m_rivers_lake_centerlines.shp"
LAKES = RAW / "ne_10m_lakes" / "ne_10m_lakes.shp"
AFRICA = box(-26, -36, 58, 38)


def main() -> None:
    config = json.loads(CONFIG.read_text())["waters"]
    connections = json.loads((OUT / "connections.json").read_text())["countries"]
    listed = {w["id"]: w for c in connections for w in c["waters"]}
    missing = sorted(set(listed) - set(config))
    extra = sorted(set(config) - set(listed))
    if missing or extra:
        sys.exit(f"waters.json out of step with connections.json: missing {missing}, not in Factbook {extra}")

    rivers = gpd.read_file(RIVERS)
    lakes = gpd.read_file(LAKES)
    rivers = rivers[rivers.intersects(AFRICA)]
    lakes = lakes[lakes.intersects(AFRICA)]

    line_parts, poly_parts = [], []
    for wid, spec in config.items():
        names = set(spec["ne"])
        r = rivers[rivers.name.isin(names)]
        lk = lakes[lakes.name.isin(names)]
        if r.empty and lk.empty:
            sys.exit(f"{wid}: no Natural Earth feature named {sorted(names)}")
        found = set(r.name) | set(lk.name)
        if found != names:
            sys.exit(f"{wid}: Natural Earth has no feature named {sorted(names - found)}")
        if not r.empty:
            line_parts.append(gpd.GeoDataFrame({"id": [wid], "name": [listed[wid]["name"]]},
                                               geometry=[r.union_all()], crs=rivers.crs))
        if not lk.empty:
            poly_parts.append(gpd.GeoDataFrame({"id": [wid], "name": [listed[wid]["name"]]},
                                               geometry=[lk.union_all()], crs=lakes.crs))

    BUILD.mkdir(exist_ok=True)
    paths = []
    for layer, parts in (("rivers", line_parts), ("lakes", poly_parts)):
        gdf = gpd.GeoDataFrame(pd.concat(parts, ignore_index=True), crs=parts[0].crs)
        p = BUILD / f"{layer}.geojson"
        gdf.to_file(p, driver="GeoJSON")
        paths.append(str(p))
    subprocess.run(
        ["npx", "--no-install", "mapshaper", "-i", *paths, "combine-files",
         "-simplify", "weighted", "8%", "keep-shapes",
         "-o", "format=topojson", "quantization=100000", str(OUT / "waters.topojson")],
        check=True, cwd=ROOT,
    )

    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["waters.topojson"] = {
        "sources": ["natural-earth"],
        "layers": ["rivers", "lakes"],
        "derived_from": [str(RIVERS.relative_to(ROOT)), str(LAKES.relative_to(ROOT))],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    size = (OUT / "waters.topojson").stat().st_size
    print(f"ok: {len(line_parts)} rivers, {len(poly_parts)} lakes, waters.topojson {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
