"""Build events: content/events/*.md -> web/public/data/events.json.

Run: npm run events            (approved events only: what the site publishes)
     npm run events:preview    (drafts and verified too, for local review; the
                                build gate rejects this file, so it can't deploy)

See content/README.md for the file format.
"""

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
EVENTS = ROOT / "content" / "events"
CITATIONS = ROOT / "content" / "citations.json"
REGISTRY = ROOT / "pipeline" / "sources.json"
OUT = ROOT / "web" / "public" / "data" / "events.json"

TYPES = {"independence", "coup", "war", "peace", "election", "other"}
STATUSES = {"draft", "verified", "approved", "rejected"}
DATE = re.compile(r"^\d{4}(-\d{2}(-\d{2})?)?$")
CITED = re.compile(r"^(.*\S)\s*\[([a-z0-9][a-z0-9, -]*)\]\s*$")


def load_ids() -> tuple:
    citations = json.loads(CITATIONS.read_text())["citations"]
    registry = {s["id"] for s in json.loads(REGISTRY.read_text())["sources"]}
    return {c["id"]: c for c in citations}, registry


def parse(path: Path, citations: dict, registry: set, countries: set) -> tuple:
    errors = []
    raw = path.read_text()
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S)
    if not m:
        return None, [f"{path.name}: missing frontmatter"]
    meta, body = yaml.safe_load(m.group(1)) or {}, m.group(2)

    eid = meta.get("id")
    if eid != path.stem:
        errors.append(f"{path.name}: id {eid!r} must match the file name")
    date = str(meta.get("date", ""))
    if not DATE.match(date):
        errors.append(f"{path.name}: date {date!r} must be YYYY, YYYY-MM or YYYY-MM-DD")
    if meta.get("type") not in TYPES:
        errors.append(f"{path.name}: type must be one of {sorted(TYPES)}")
    if meta.get("status") not in STATUSES:
        errors.append(f"{path.name}: status must be one of {sorted(STATUSES)}")
    cs = meta.get("countries") or []
    if not cs or any(c not in countries for c in cs):
        errors.append(f"{path.name}: countries {cs} must be ISO3 codes of the 54")
    if not str(meta.get("title", "")).strip():
        errors.append(f"{path.name}: title is empty")

    sentences = []
    for line in (l.strip() for l in body.splitlines()):
        if not line:
            continue
        cm = CITED.match(line)
        if not cm:
            errors.append(f"{path.name}: sentence without citation: {line[:70]!r}")
            continue
        ids = [i.strip() for i in cm.group(2).split(",") if i.strip()]
        unknown = [i for i in ids if i not in citations and i not in registry]
        if unknown:
            errors.append(f"{path.name}: unknown citation ids {unknown}")
        sentences.append({"text": cm.group(1), "sources": ids})
    if not sentences:
        errors.append(f"{path.name}: no sentences")

    used = sorted({i for s in sentences for i in s["sources"]})
    event = {
        "id": eid,
        "date": date,
        "year": int(date[:4]) if DATE.match(date) else None,
        "type": meta.get("type"),
        "countries": cs,
        "title": str(meta.get("title", "")).strip(),
        "sentences": sentences,
        "sources": used,
        "citations": [citations[i] for i in used if i in citations],
        "status": meta.get("status"),
    }
    return event, errors


def main(preview: bool) -> None:
    citations, registry = load_ids()
    topo = json.loads((ROOT / "web" / "public" / "data" / "map.topojson").read_text())
    countries = {g["properties"]["iso3"] for g in topo["objects"]["countries"]["geometries"]}

    events, errors = [], []
    for path in sorted(EVENTS.glob("*.md")):
        event, errs = parse(path, citations, registry, countries)
        errors += errs
        if event:
            events.append(event)
    for e in errors:
        print(f"FAIL {e}")
    if errors:
        sys.exit(1)

    shown = {"approved"} | ({"draft", "verified"} if preview else set())
    published = sorted((e for e in events if e["status"] in shown), key=lambda e: (e["date"], e["id"]))
    OUT.write_text(json.dumps({"preview": preview, "events": published}, ensure_ascii=False, indent=1) + "\n")
    counts = {s: sum(e["status"] == s for e in events) for s in sorted(STATUSES)}
    print(f"ok: {len(published)} events written{' (PREVIEW: do not commit)' if preview else ''}; all files: {counts}")


if __name__ == "__main__":
    main(preview="--preview" in sys.argv)
