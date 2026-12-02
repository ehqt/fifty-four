"""Build "how it connects": blocs, shared waters, languages -> web/public/data/connections.json.

Source: the CIA World Factbook, final edition (January 2026), for all three, so
the section is as of the same date throughout. Run after build_independence.py
(it reads the ISO3 -> FIPS map from independence.json). Standard library only.

- Blocs: the African Union and the eight regional economic communities the AU
  recognises, as listed in each country's "International organization
  participation". Qualifiers such as "(suspended)" are kept.
- Shared waters: "Major rivers" and "Major lakes" entries that say "shared with".
  A country shares a water if its own entry lists it or another country's entry
  names it ("listed_by" records which entries did). Countries outside the 54
  stay as text.
- Languages: the Factbook's "Languages" text, verbatim apart from markup.
"""

import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # runs with python3 -I
from build_independence import norm  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "cia-factbook-2026" / "africa"
DATA = ROOT / "web" / "public" / "data"
SOURCE = "cia-factbook-2026"

# Factbook abbreviation -> name. AU plus the eight AU-recognised RECs.
BLOCS = {
    "AU": "African Union",
    "AMU": "Arab Maghreb Union",
    "CEN-SAD": "Community of Sahel-Saharan States",
    "COMESA": "Common Market for Eastern and Southern Africa",
    "EAC": "East African Community",
    "ECCAS": "Economic Community of Central African States",
    "ECOWAS": "Economic Community of West African States",
    "IGAD": "Intergovernmental Authority on Development",
    "SADC": "Southern African Development Community",
}
# Factbook short names that differ from Natural Earth's.
ALIASES = {
    "drc": "COD", "democraticrepublicofthecongo": "COD", "democraticrepublicofcongo": "COD", "congodemocraticrepublicofthe": "COD",
    "republicofthecongo": "COG", "republicofcongo": "COG", "congorepublicofthe": "COG",
    "cotedivoire": "CIV", "gambia": "GMB", "eswatini": "SWZ", "swaziland": "SWZ",
    "centralafricanrepublic": "CAF", "southsudan": "SSD", "equatorialguinea": "GNQ", "guineabissau": "GNB",
}


def clean(text: str) -> str:
    text = re.sub(r"<br\s*/?>", "\n", text)
    return html.unescape(re.sub(r"<[^>]+>", "", text)).replace("\xa0", " ").strip()


def blocs(doc: dict) -> list:
    text = doc.get("Government", {}).get("International organization participation", {}).get("text", "")
    out = []
    for item in (s.strip() for s in clean(text).split(",")):
        m = re.match(r"^([A-Z-]+)(?:\s*\(([^)]*)\))?$", item)
        if m and m.group(1) in BLOCS:
            out.append({"id": m.group(1), "name": BLOCS[m.group(1)], "qualifier": m.group(2)})
    return out


def waters(doc: dict, by_name: dict) -> list:
    geo = doc.get("Geography", {})
    entries = []
    for key, kind in (("Major rivers (by length in km)", "river"), ("Major lakes (area sq km)", "lake")):
        field = geo.get(key)
        if not field:
            continue
        texts = [field["text"]] if "text" in field else [v.get("text", "") for v in field.values() if isinstance(v, dict)]
        for t in texts:
            for line in re.split(r"[;\n]", clean(t)):
                line = line.strip()
                m = re.match(r"^(.*?)\s*\((?:[^()]*?)shared with ([^)]*)\)\s*-\s*(.+)$", line)
                if not m:
                    continue
                names = [re.sub(r"\[[sm]\]", "", n).strip() for n in re.split(r",\s*|\s+and\s+", m.group(2))]
                names = [re.sub(r"^and\s+", "", n) for n in names if n]
                isos = [by_name.get(norm(n)) or ALIASES.get(norm(n)) for n in names]
                entries.append({
                    "name": re.sub(r"\s+(river mouth|river source)$", "", m.group(1)).strip(),
                    "kind": kind,
                    "size": with_unit(re.split(r"\s*note\b", m.group(3))[0].strip(), kind),
                    "shared_with": [{"name": n, "iso3": i} for n, i in zip(names, isos)],
                })
    return entries


def with_unit(size: str, kind: str) -> str:
    """The Factbook occasionally drops the unit (Lake Malawi: '22,490')."""
    return f"{size} {'sq km' if kind == 'lake' else 'km'}" if re.fullmatch(r"[\d,\-–]+", size) else size


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", norm_keep(name)).strip("-")


def norm_keep(s: str) -> str:
    import unicodedata
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def english(name: str) -> str:
    """'An Nīl (Nile)' -> 'Nile'; 'Oubangui (Ubangi) river [s]' -> 'Ubangi'; 'Lake Chad' unchanged."""
    name = re.sub(r"\s*\[[sm]\]", "", name).strip()
    name = re.sub(r"^Rio\s+|\s+river$", "", name).strip()
    m = re.search(r"\(([^)]+)\)\s*$", name)
    return m.group(1).strip() if m else name


def languages(doc: dict) -> str:
    field = doc.get("People and Society", {}).get("Languages", {})
    text = field.get("Languages", field).get("text", "") if isinstance(field, dict) else ""
    return re.sub(r"\s*\n\s*", " ", clean(text)) or "[placeholder]"


def main() -> None:
    topo = json.loads((DATA / "map.topojson").read_text())
    by_name = {}
    for g in topo["objects"]["countries"]["geometries"]:
        p = g["properties"]
        for n in (p["name"], p["name_long"]):
            by_name[norm(n)] = p["iso3"]
    independence = json.loads((DATA / "independence.json").read_text())["countries"]

    # Pass 1: every shared water each country's entry names, keyed by water name.
    docs, listed = {}, {}
    for c in independence:
        docs[c["iso3"]] = json.loads((RAW / f"{c['fips']}.json").read_text())
        for e in waters(docs[c["iso3"]], by_name):
            name = english(e["name"])
            key = (e["kind"], norm("/".join(sorted(name.split("/")))))  # "A/B" and "B/A" are one lake
            w = listed.setdefault(key, {"name": name, "kind": e["kind"], "size": e["size"],
                                        "listed_by": [], "members": {}})
            w["listed_by"].append(c["iso3"])
            w["members"][c["iso3"]] = None
            for s in e["shared_with"]:
                w["members"].setdefault(s["iso3"] or s["name"], s["name"])

    # Pass 2: a country shares a water if it lists it or another country's entry names it.
    records, unmatched = [], set()
    for c in sorted(independence, key=lambda c: c["iso3"]):
        iso3 = c["iso3"]
        mine = []
        for w in listed.values():
            if iso3 not in w["members"]:
                continue
            others = [k for k in w["members"] if k != iso3]
            unmatched |= {k for k in others if len(k) != 3 or not k.isupper()}
            mine.append({"id": slug(w["name"]), "name": w["name"], "kind": w["kind"], "size": w["size"], "listed_by": w["listed_by"],
                         "shared_with": [{"iso3": k, "name": None} if (len(k) == 3 and k.isupper()) else
                                         {"iso3": None, "name": k} for k in others]})
        mine.sort(key=lambda w: (w["kind"] != "river", w["name"]))
        records.append({
            "iso3": iso3,
            "blocs": blocs(docs[iso3]),
            "waters": mine,
            "languages": languages(docs[iso3]),
            "sources": [SOURCE],
        })

    (DATA / "connections.json").write_text(json.dumps(
        {"as_of": "CIA World Factbook, final edition (January 2026)", "blocs": BLOCS, "countries": records},
        ensure_ascii=False, indent=1) + "\n")
    manifest_path = DATA / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["connections.json"] = {"sources": [SOURCE], "derived_from": ["raw/cia-factbook-2026/africa"]}
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")

    n_w = sum(len(r["waters"]) for r in records)
    print(f"ok: {len(records)} countries, {sum(len(r['blocs']) for r in records)} bloc memberships, {n_w} shared waters")
    print(f"names not among the 54 (shown as text): {sorted(unmatched) or 'none'}")


if __name__ == "__main__":
    main()
