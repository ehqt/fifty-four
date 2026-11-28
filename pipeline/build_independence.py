"""Build independence dates: CIA World Factbook (final edition) -> web/public/data.

Run after build_map.py (npm run data runs it).

Rule: a country's slider date is the FIRST full date in the Factbook's
"Independence" text. The full text is published alongside, so where the
Factbook lists several dates (Tanzania, South Africa, Senegal, ...) readers
see all of them. Ethiopia's text has no date; it is marked "no colonial
independence date" and shown as independent throughout. Choices that
override the rule go in config/independence_overrides.json with a reason;
each override must still quote a date that appears in the Factbook text.
"""

import html
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "cia-factbook-2026" / "africa"
OUT = ROOT / "web" / "public" / "data"
OVERRIDES = ROOT / "pipeline" / "config" / "independence_overrides.json"
SOURCE = "cia-factbook-2026"
NOT_STATES = {"wi", "sh"}  # Western Sahara; Saint Helena (UK territory)

MONTHS = {m: i for i, m in enumerate(
    ["January", "February", "March", "April", "May", "June", "July", "August",
     "September", "October", "November", "December"], start=1)}
DATE = re.compile(r"\b(\d{1,2}) (" + "|".join(MONTHS) + r") (\d{4})\b")


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", html.unescape(s)).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"^the ", "", s)
    return re.sub(r"[^a-z]", "", s)


def parse_dates(text: str) -> list:
    return [f"{int(y):04d}-{MONTHS[m]:02d}-{int(d):02d}" for d, m, y in DATE.findall(text)]


def main() -> None:
    topo = json.loads((OUT / "map.topojson").read_text())
    countries = [g["properties"] for g in topo["objects"]["countries"]["geometries"]]
    by_name = {}
    for c in countries:
        for n in (c["name"], c["name_long"]):
            by_name[norm(n)] = c["iso3"]

    overrides = json.loads(OVERRIDES.read_text())["overrides"] if OVERRIDES.exists() else {}
    records, unmatched = {}, []
    for f in sorted(RAW.glob("*.json")):
        if f.stem in NOT_STATES:
            continue
        gov = json.loads(f.read_text()).get("Government", {})
        names = gov.get("Country name", {})
        forms = [names.get(k, {}).get("text", "") for k in ("conventional short form", "conventional long form")]
        iso3 = next((by_name[norm(x)] for x in forms if norm(x) in by_name), None)
        if not iso3:
            unmatched.append((f.stem, forms))
            continue
        text = html.unescape(gov.get("Independence", {}).get("text", "")).strip()
        if not text:
            sys.exit(f"{iso3}: Factbook has no Independence text")
        dates = parse_dates(text)
        date, rule = (dates[0], "first date in Factbook text") if dates else (None, "no date in Factbook text")
        if iso3 in overrides:
            o = overrides[iso3]
            if o["date"] not in dates:
                sys.exit(f"{iso3}: override {o['date']} is not a date in the Factbook text")
            date, rule = o["date"], f"override: {o['reason']}"
        records[iso3] = {
            "iso3": iso3,
            "date": date,
            "year": int(date[:4]) if date else None,
            "text": text,
            "rule": rule,
            "fips": f.stem,
            "sources": [SOURCE],
        }
    if unmatched:
        sys.exit(f"Factbook files with no matching country: {unmatched}")
    missing = sorted({c["iso3"] for c in countries} - set(records))
    if missing:
        sys.exit(f"countries with no Factbook record: {missing}")

    out = {"source": SOURCE, "countries": sorted(records.values(), key=lambda r: r["iso3"])}
    (OUT / "independence.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")

    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["independence.json"] = {"sources": [SOURCE], "derived_from": [str(RAW.relative_to(ROOT))]}
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")

    multi = [r["iso3"] for r in records.values() if len(parse_dates(r["text"])) > 1]
    print(f"ok: {len(records)} countries, {sum(r['date'] is None for r in records.values())} without a date, "
          f"several dates in text: {', '.join(sorted(multi))}")


if __name__ == "__main__":
    main()
