"""Build the 2025 country snapshot -> web/public/data/snapshot.json.

Run after build_independence.py (it reads the ISO3 -> Factbook FIPS map from
independence.json). Standard library only.

- Capital: CIA World Factbook, final edition (Government > Capital > name), with
  any "note - ..." tail dropped.
- Indicators: World Bank WDI, the value for the snapshot year (2025) or, if that
  is missing, the latest year from 2020 on. The year shown is the data's year.
- Median age: CIA World Factbook (People and Society > Median age > total), its
  2025 estimate. UN WPP 2024 states no data license, so it is not used.

Each figure is one record in "facts", so the build gate can check that every
figure cites a source.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"
DATA = ROOT / "web" / "public" / "data"
SNAPSHOT_YEAR = 2025
OLDEST = 2020

# key, WDI indicator, label, unit
INDICATORS = [
    ("population", "SP.POP.TOTL", "Population", "people"),
    ("urban", "SP.URB.TOTL.IN.ZS", "Urban population", "% of total"),
    ("gdp_per_person", "NY.GDP.PCAP.CD", "GDP per person", "current US$"),
    ("internet", "IT.NET.USER.ZS", "Internet use", "% of population"),
]
FIELDS = [
    {"key": "capital", "label": "Capital", "unit": None},
    *({"key": k, "label": label, "unit": unit, "indicator": ind} for k, ind, label, unit in INDICATORS),
    {"key": "median_age", "label": "Median age", "unit": "years"},
]


def capital(fips: str) -> str:
    doc = json.loads((RAW / "cia-factbook-2026" / "africa" / f"{fips}.json").read_text())
    text = doc["Government"]["Capital"]["name"]["text"]
    text = re.split(r"[;,]?\s*note -", text)[0]
    return re.sub(r"<[^>]+>", "", text).strip()


def median_age(fips: str) -> tuple:
    """(value, year) from text like '21.5 years (2025 est.)', or (None, None)."""
    doc = json.loads((RAW / "cia-factbook-2026" / "africa" / f"{fips}.json").read_text())
    text = ((doc.get("People and Society", {}).get("Median age") or {}).get("total") or {}).get("text", "")
    m = re.match(r"^([\d.]+) years \((\d{4}) est\.\)", text)
    return (float(m.group(1)), int(m.group(2))) if m else (None, None)


def wdi(indicator: str) -> dict:
    """iso3 -> {year: value} for non-null values."""
    rows = json.loads((RAW / "wb-wdi" / indicator / f"{indicator}.json").read_text())[1]
    out: dict = {}
    for r in rows:
        if r["value"] is not None and r["countryiso3code"]:
            out.setdefault(r["countryiso3code"], {})[int(r["date"])] = r["value"]
    return out


def main() -> None:
    independence = json.loads((DATA / "independence.json").read_text())["countries"]
    series = {key: wdi(ind) for key, ind, _, _ in INDICATORS}

    facts, gaps = [], []
    for c in sorted(independence, key=lambda c: c["iso3"]):
        iso3 = c["iso3"]
        facts.append({"id": f"{iso3}/capital", "iso3": iso3, "field": "capital", "value": capital(c["fips"]),
                      "year": None, "sources": ["cia-factbook-2026"]})
        for key, ind, _, _ in INDICATORS:
            years = {y: v for y, v in series[key].get(iso3, {}).items() if OLDEST <= y <= SNAPSHOT_YEAR}
            if years:
                y = max(years)
                facts.append({"id": f"{iso3}/{key}", "iso3": iso3, "field": key, "value": years[y], "year": y,
                              "indicator": ind, "sources": ["wb-wdi"]})
            else:
                gaps.append(f"{iso3}/{key}")
                facts.append({"id": f"{iso3}/{key}", "iso3": iso3, "field": key, "value": "[placeholder]",
                              "year": None, "sources": []})
        age, age_year = median_age(c["fips"])
        if age is None:
            gaps.append(f"{iso3}/median_age")
            facts.append({"id": f"{iso3}/median_age", "iso3": iso3, "field": "median_age", "value": "[placeholder]",
                          "year": None, "sources": []})
        else:
            facts.append({"id": f"{iso3}/median_age", "iso3": iso3, "field": "median_age", "value": age,
                          "year": age_year, "sources": ["cia-factbook-2026"]})

    (DATA / "snapshot.json").write_text(json.dumps(
        {"snapshot_year": SNAPSHOT_YEAR, "fields": FIELDS, "facts": facts}, ensure_ascii=False, indent=1) + "\n")

    manifest_path = DATA / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["snapshot.json"] = {
        "sources": ["cia-factbook-2026", "wb-wdi"],
        "derived_from": ["raw/cia-factbook-2026/africa", *(f"raw/wb-wdi/{i}" for _, i, _, _ in INDICATORS)],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")

    older = sorted({f["id"] for f in facts if f["year"] and f["field"] != "capital" and f["year"] < SNAPSHOT_YEAR})
    print(f"ok: {len(independence)} countries, {len(facts)} facts; no data since {OLDEST}: {gaps or 'none'}")
    print(f"older than {SNAPSHOT_YEAR}: {len(older)} ({', '.join(older[:12])}{' ...' if len(older) > 12 else ''})")


if __name__ == "__main__":
    main()
