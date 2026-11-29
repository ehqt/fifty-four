"""Build events and country texts from content/:
   content/events/*.md    -> web/public/data/events.json
   content/countries/*.md -> web/public/data/countries.json (summary + five key events)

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
COUNTRY_DIR = ROOT / "content" / "countries"
COUNTRY_OUT = ROOT / "web" / "public" / "data" / "countries.json"
KEY_EVENTS = 5

TYPES = {"independence", "coup", "war", "peace", "election", "other"}
STATUSES = {"draft", "verified", "approved", "rejected"}
DATE = re.compile(r"^\d{4}(-\d{2}(-\d{2})?)?$")
CITED = re.compile(r"^(.*\S)\s*\[([a-z0-9][a-z0-9, -]*)\]\s*$")


def load_ids() -> tuple:
    citations = json.loads(CITATIONS.read_text())["citations"]
    registry = {s["id"] for s in json.loads(REGISTRY.read_text())["sources"]}
    return {c["id"]: c for c in citations}, registry


def split(path: Path) -> tuple:
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", path.read_text(), re.S)
    return (yaml.safe_load(m.group(1)) or {}, m.group(2)) if m else (None, None)


def sentences_of(path: Path, body: str, citations: dict, registry: set, errors: list) -> list:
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
    return sentences


def parse(path: Path, citations: dict, registry: set, countries: set) -> tuple:
    errors = []
    meta, body = split(path)
    if meta is None:
        return None, [f"{path.name}: missing frontmatter"]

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

    sentences = sentences_of(path, body, citations, registry, errors)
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


def parse_country(path: Path, citations: dict, registry: set, countries: set, events: dict) -> tuple:
    """A country text: a cited summary plus exactly five key event ids of that country."""
    errors = []
    meta, body = split(path)
    if meta is None:
        return None, [f"{path.name}: missing frontmatter"]
    iso3 = meta.get("iso3")
    if iso3 not in countries or path.stem != str(iso3).lower():
        errors.append(f"{path.name}: iso3 {iso3!r} must be one of the 54 and match the file name")
    if meta.get("status") not in STATUSES:
        errors.append(f"{path.name}: status must be one of {sorted(STATUSES)}")
    keys = meta.get("key_events") or []
    if len(keys) != KEY_EVENTS or len(set(keys)) != KEY_EVENTS:
        errors.append(f"{path.name}: key_events must list {KEY_EVENTS} different event ids")
    for k in keys:
        if k not in events:
            errors.append(f"{path.name}: key event {k!r} has no file in content/events")
        elif iso3 not in events[k]["countries"]:
            errors.append(f"{path.name}: key event {k!r} is not tagged {iso3}")
    sentences = sentences_of(path, body, citations, registry, errors)
    used = sorted({i for s in sentences for i in s["sources"]})
    return {
        "iso3": iso3,
        "summary": sentences,
        "key_events": keys,
        "sources": used,
        "citations": [citations[i] for i in used if i in citations],
        "status": meta.get("status"),
    }, errors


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
    by_id = {e["id"]: e for e in events}

    texts = []
    for path in sorted(COUNTRY_DIR.glob("*.md")) if COUNTRY_DIR.exists() else []:
        text, errs = parse_country(path, citations, registry, countries, by_id)
        errors += errs
        if text:
            texts.append(text)
    out_texts = [t for t in texts if t["status"] in shown]
    for t in out_texts:  # a published country text may only point at published events
        hidden = [k for k in t["key_events"] if k in by_id and by_id[k]["status"] not in shown]
        if hidden:
            errors.append(f"{t['iso3']}: key events not published yet: {hidden}")
    for e in errors:
        print(f"FAIL {e}")
    if errors:
        sys.exit(1)

    OUT.write_text(json.dumps({"preview": preview, "events": published}, ensure_ascii=False, indent=1) + "\n")
    COUNTRY_OUT.write_text(json.dumps({"preview": preview, "countries": out_texts}, ensure_ascii=False, indent=1) + "\n")
    counts = {s: sum(e["status"] == s for e in events) for s in sorted(STATUSES)}
    ccounts = {s: sum(t["status"] == s for t in texts) for s in sorted(STATUSES)}
    print(f"ok: {len(published)} events, {len(out_texts)} country texts written{' (PREVIEW: do not commit)' if preview else ''}; "
          f"event files: {counts}; country files: {ccounts}")


if __name__ == "__main__":
    main(preview="--preview" in sys.argv)
