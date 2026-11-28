"""Build the M2 peoples layer: GeoEPR 2021 + EPR-TEK 2021 -> web/public/data.

Run after build_map.py (npm run data runs both).

Outputs (both CC BY-NC-SA 4.0, like their sources):
  peoples.topojson  layer "groups": one polygon per GeoEPR group per country,
                    latest period (to == 2021), clipped to the simplified
                    Natural Earth country outline so it sits on the map's borders.
  peoples.json      every group (with or without an area) and every EPR-TEK
                    link that touches one of the 54 countries. A group is
                    "split" when a link joins it to a group in another of the 54.
                    Each link has a border note, [placeholder] until sourced.

Groups GeoEPR codes as Statewide, Dispersed, Aggregate or Migrant have no
regional area: they are listed, not drawn.
"""

import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import geopandas as gpd
import pandas as pd
from shapely import make_valid
from shapely.geometry import MultiPolygon, Polygon

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
OUT = ROOT / "web" / "public" / "data"
GEOEPR = ROOT / "raw" / "geoepr-2021" / "geoepr_2021_geojson" / "GeoEPR-2021.geojson"
TEK = ROOT / "raw" / "epr-tek-2021" / "tek_2021_csv" / "TEK-2021.csv"

DATA_YEAR = 2021
DRAWN_TYPES = {"Regionally based", "Regional & urban", "Urban"}
# EPR state names that don't match a Natural Earth name once "(...)" is dropped.
EPR_TO_ISO3 = {
    "Congo": "COG",
    "Congo, Democratic Republic of": "COD",
    "Cote D'Ivoire": "CIV",
    "Central African Republic": "CAF",
    "Equatorial Guinea": "GNQ",
    "South Sudan": "SSD",
}
HISTORIC_STATES = {"Zanzibar"}  # merged into Tanzania in 1964
SIMPLIFY_DEG = 0.02


def base_name(statename: str) -> str:
    return re.sub(r"\s*\(.*\)$", "", statename).strip()


def iso3_lookup(countries: gpd.GeoDataFrame) -> dict:
    lookup = {}
    for _, c in countries.iterrows():
        for n in (c["name"], c["name_long"]):
            lookup[n] = c["iso3"]
    return lookup


def to_iso3(statename: str, lookup: dict) -> str | None:
    name = base_name(statename)
    return EPR_TO_ISO3.get(name) or lookup.get(name)


def polygonal(geom):
    if geom is None or geom.is_empty:
        return None
    if isinstance(geom, (Polygon, MultiPolygon)):
        return geom
    parts = [g for g in getattr(geom, "geoms", []) if isinstance(g, (Polygon, MultiPolygon))]
    polys = [p for g in parts for p in (g.geoms if isinstance(g, MultiPolygon) else [g])]
    return MultiPolygon(polys) if polys else None


def simplified_countries() -> gpd.GeoDataFrame:
    """Countries exactly as drawn (read back from map.topojson)."""
    path = BUILD / "countries_simplified.geojson"
    subprocess.run(
        ["npx", "--no-install", "mapshaper", "-i", str(OUT / "map.topojson"),
         "-target", "countries", "-o", "format=geojson", str(path), "force"],
        check=True, cwd=ROOT,
    )
    return gpd.read_file(path)


def main() -> None:
    countries = simplified_countries()
    if len(countries) != 54:
        sys.exit(f"expected 54 countries in map.topojson, got {len(countries)}")
    lookup = iso3_lookup(countries)
    names = dict(zip(countries.iso3, countries.name))
    shapes = dict(zip(countries.iso3, countries.geometry))

    g = gpd.read_file(GEOEPR)
    g["base"] = g.statename.map(base_name)
    g["iso3"] = g.statename.map(lambda s: to_iso3(s, lookup))
    african = g[g.iso3.notna()].copy()
    unmatched = sorted(set(g[(g.gwid >= 400) & (g.gwid < 627) & g.iso3.isna()].base) - HISTORIC_STATES)
    if unmatched:
        sys.exit(f"GeoEPR states in Africa with no ISO3 match: {unmatched}")

    tek = pd.read_csv(TEK)
    tek["iso3"] = tek.statename.map(lambda s: to_iso3(s, lookup))
    tek.loc[tek.statename.map(base_name).isin(HISTORIC_STATES), "iso3"] = None

    # Groups: each gwgroupid in one of the 54, from its latest GeoEPR period.
    latest = african.sort_values("to").groupby("gwgroupid").tail(1)
    groups = {}
    features = []
    for _, r in latest.iterrows():
        gid = str(int(r.gwgroupid))
        current = int(r.to) == DATA_YEAR
        drawn = current and r.type in DRAWN_TYPES
        area = None
        if drawn:
            geom = make_valid(r.geometry).simplify(SIMPLIFY_DEG, preserve_topology=True)
            area = polygonal(make_valid(geom).intersection(shapes[r.iso3]))
        if not current:
            why = f"GeoEPR's latest entry for this group covers {int(r['from'])}–{int(r.to)}"
        elif not drawn:
            why = f"GeoEPR codes this group as {r.type.lower()}, with no regional area"
        elif area is None:
            why = "GeoEPR's area falls outside the map's outline of this country"
        else:
            why = None
        groups[gid] = {
            "id": gid,
            "name": r.group,
            "iso3": r.iso3,
            "type": r.type,
            "period": [int(r["from"]), int(r.to)],
            "has_area": area is not None,
            "no_area_reason": why,
            "links": [],
        }
        if area is not None:
            features.append({"gid": gid, "name": r.group, "iso3": r.iso3, "sqkm": float(r.sqkm), "geometry": area})

    # Groups listed in TEK for one of the 54 but absent from GeoEPR's African rows.
    for _, t in tek[tek.iso3.notna()].iterrows():
        gid = str(int(t.gwgroupid))
        groups.setdefault(gid, {
            "id": gid, "name": t.groupname, "iso3": t.iso3, "type": None, "period": None,
            "has_area": False, "no_area_reason": "Listed in EPR-TEK; no GeoEPR area", "links": [],
        })

    # Links: EPR-TEK kin networks with members in two or more of the 54.
    links = []
    for tekid, rows in tek.groupby("tekid"):
        inside = rows[rows.iso3.notna()]
        if inside.iso3.nunique() < 2:
            continue
        lid = f"tek-{int(tekid)}"
        members = sorted({str(int(x)) for x in inside.gwgroupid}, key=lambda m: (names[groups[m]["iso3"]], groups[m]["name"]))
        outside = rows[rows.iso3.isna()]
        links.append({
            "id": lid,
            "tekid": int(tekid),
            "members": members,
            "outside_africa": [{"state": s, "group": n} for s, n in zip(outside.statename, outside.groupname)],
            "note": "[placeholder]",
            "sources": [],
        })
        for m in members:
            groups[m]["links"].append(lid)
    # Keep a group from an older period only when a link names it (e.g. Somalia's Somali).
    groups = {k: v for k, v in groups.items() if v["links"] or v["period"] is None or v["period"][1] == DATA_YEAR}
    for gr in groups.values():
        gr["split"] = bool(gr["links"])

    gdf = gpd.GeoDataFrame(features, geometry="geometry", crs="EPSG:4326")
    gdf["split"] = gdf.gid.map(lambda x: groups[x]["split"])
    gdf = gdf.sort_values("sqkm", ascending=False).drop(columns="sqkm")  # small groups draw on top
    tmp = BUILD / "groups.geojson"
    gdf.to_file(tmp, driver="GeoJSON")
    subprocess.run(
        ["npx", "--no-install", "mapshaper", "-i", str(tmp), "name=groups",
         "-o", "format=topojson", "quantization=100000", str(OUT / "peoples.topojson")],
        check=True, cwd=ROOT,
    )

    payload = {
        "data_year": DATA_YEAR,
        "license": "CC BY-NC-SA 4.0",
        "groups": sorted(groups.values(), key=lambda x: (names[x["iso3"]], x["name"])),
        "links": sorted(links, key=lambda x: x["tekid"]),
    }
    (OUT / "peoples.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n")

    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["peoples.topojson"] = {
        "sources": ["geoepr-2021", "natural-earth"],
        "license": "CC BY-NC-SA 4.0",
        "layers": ["groups"],
        "derived_from": [str(GEOEPR.relative_to(ROOT))],
    }
    manifest["peoples.json"] = {
        "sources": ["geoepr-2021", "epr-tek-2021"],
        "license": "CC BY-NC-SA 4.0",
        "derived_from": [str(GEOEPR.relative_to(ROOT)), str(TEK.relative_to(ROOT))],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")

    split = sum(g["split"] for g in groups.values())
    size = (OUT / "peoples.topojson").stat().st_size
    print(f"ok: {len(groups)} groups ({len(gdf)} drawn, {split} split), {len(links)} links, peoples.topojson {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
