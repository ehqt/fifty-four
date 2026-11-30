"""Build events and country texts from content/:
   content/events/*.md    -> web/public/data/events.json
   content/countries/*.md -> web/public/data/countries.json (summary + five key events)
   content/tours/*.md     -> web/public/data/tours.json (guided tours: map steps + cited captions)
   content/peoples/*.md   -> web/public/data/peoples.json (a note on each cross-border link)
   content/disputes/*.md  -> web/public/data/disputes.json (who claims what + note, over
                             the areas in pipeline/config/disputes.json)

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
TOUR_DIR = ROOT / "content" / "tours"
TOUR_OUT = ROOT / "web" / "public" / "data" / "tours.json"
LENSES = {"nations", "peoples"}
PEOPLE_DIR = ROOT / "content" / "peoples"
PEOPLES_OUT = ROOT / "web" / "public" / "data" / "peoples.json"
DISPUTE_DIR = ROOT / "content" / "disputes"
DISPUTE_CONFIG = ROOT / "pipeline" / "config" / "disputes.json"
DISPUTE_OUT = ROOT / "web" / "public" / "data" / "disputes.json"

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


def parse_dispute(path: Path, citations: dict, registry: set, ids: set) -> tuple:
    """A contested area's text: a cited one-line 'who claims what' and cited note sentences."""
    errors = []
    meta, body = split(path)
    if meta is None:
        return None, [f"{path.name}: missing frontmatter"]
    did = meta.get("id")
    if did not in ids or did != path.stem:
        errors.append(f"{path.name}: id {did!r} must be an area in pipeline/config/disputes.json and match the file name")
    if meta.get("status") not in STATUSES:
        errors.append(f"{path.name}: status must be one of {sorted(STATUSES)}")
    claim = sentences_of(path, str(meta.get("claimants", "")), citations, registry, errors)
    note = sentences_of(path, body, citations, registry, errors)
    used = sorted({i for s in claim + note for i in s["sources"]})
    return {
        "id": did,
        "claimants": " ".join(s["text"] for s in claim),
        "note": " ".join(s["text"] for s in note),
        "sentences": note,
        "claimant_sources": sorted({i for s in claim for i in s["sources"]}),
        "sources": used,
        "citations": [citations[i] for i in used if i in citations],
        "status": meta.get("status"),
    }, errors


def parse_people(path: Path, citations: dict, registry: set, links: set) -> tuple:
    """A note on one EPR-TEK cross-border link: where the people live and how borders came to divide them."""
    errors = []
    meta, body = split(path)
    if meta is None:
        return None, [f"{path.name}: missing frontmatter"]
    lid = meta.get("id")
    if lid not in links or lid != path.stem:
        errors.append(f"{path.name}: id {lid!r} must be a link in peoples.json and match the file name")
    if meta.get("status") not in STATUSES:
        errors.append(f"{path.name}: status must be one of {sorted(STATUSES)}")
    sentences = sentences_of(path, body, citations, registry, errors)
    used = sorted({i for s in sentences for i in s["sources"]})
    return {"id": lid, "note": " ".join(s["text"] for s in sentences), "sentences": sentences, "sources": used,
            "citations": [citations[i] for i in used if i in citations], "status": meta.get("status")}, errors


def parse_tour(path: Path, citations: dict, registry: set, events: dict, disputes: set) -> tuple:
    """A guided tour: intro sentences, then steps that each set the map and show one cited caption."""
    errors = []
    meta, body = split(path)
    if meta is None:
        return None, [f"{path.name}: missing frontmatter"]
    slug = meta.get("slug")
    if slug != path.stem:
        errors.append(f"{path.name}: slug {slug!r} must match the file name")
    if meta.get("status") not in STATUSES:
        errors.append(f"{path.name}: status must be one of {sorted(STATUSES)}")
    if not str(meta.get("title", "")).strip():
        errors.append(f"{path.name}: title is empty")
    intro = sentences_of(path, body, citations, registry, errors)
    steps = []
    for n, s in enumerate(meta.get("steps") or [], start=1):
        where = f"{path.name} step {n}"
        if s.get("lens", "nations") not in LENSES:
            errors.append(f"{where}: lens must be one of {sorted(LENSES)}")
        year = s.get("year", 2025)
        if not isinstance(year, int) or not 1950 <= year <= 2025:
            errors.append(f"{where}: year must be 1950-2025")
        center, zoom = s.get("center"), s.get("zoom")
        if not (isinstance(center, list) and len(center) == 2 and isinstance(zoom, (int, float))):
            errors.append(f"{where}: needs center [lon, lat] and zoom")
        sel = s.get("sel")
        if sel:
            kind, _, sid = str(sel).partition(":")
            if kind == "event" and sid not in events:
                errors.append(f"{where}: unknown event {sid!r}")
            elif kind == "dispute" and sid not in disputes:
                errors.append(f"{where}: unknown dispute {sid!r}")
            elif kind not in {"event", "dispute", "country", "group", "people"}:
                errors.append(f"{where}: sel {sel!r} has an unknown kind")
        caption = sentences_of(path, "\n".join(s.get("caption") or []), citations, registry, errors)
        steps.append({"lens": s.get("lens", "nations"), "year": year, "center": center, "zoom": zoom,
                      "sel": sel, "caption": caption})
    if len(steps) < 3:
        errors.append(f"{path.name}: a tour needs at least 3 steps")
    used = sorted({i for s in intro + [c for st in steps for c in st["caption"]] for i in s["sources"]})
    return {
        "slug": slug,
        "title": str(meta.get("title", "")).strip(),
        "intro": intro,
        "steps": steps,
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
    config = json.loads(DISPUTE_CONFIG.read_text())
    areas = {a["id"]: a for a in config["disputes"]}
    dtexts = []
    for path in sorted(DISPUTE_DIR.glob("*.md")) if DISPUTE_DIR.exists() else []:
        text, errs = parse_dispute(path, citations, registry, set(areas))
        errors += errs
        if text:
            dtexts.append(text)

    peoples = json.loads(PEOPLES_OUT.read_text())
    ptexts = []
    for path in sorted(PEOPLE_DIR.glob("*.md")) if PEOPLE_DIR.exists() else []:
        text, errs = parse_people(path, citations, registry, {l["id"] for l in peoples["links"]})
        errors += errs
        if text:
            ptexts.append(text)

    tours = []
    for path in sorted(TOUR_DIR.glob("*.md")) if TOUR_DIR.exists() else []:
        tour, errs = parse_tour(path, citations, registry, by_id, set(areas))
        errors += errs
        if tour:
            tours.append(tour)
    out_tours = [t for t in tours if t["status"] in shown]
    for t in out_tours:
        hidden = [st["sel"] for st in t["steps"] if str(st["sel"] or "").startswith("event:")
                  and by_id[st["sel"][6:]]["status"] not in shown]
        if hidden:
            errors.append(f"tour {t['slug']}: steps point at unpublished events {hidden}")

    for e in errors:
        print(f"FAIL {e}")
    if errors:
        sys.exit(1)

    # Links without a published note go back to [placeholder] (the file is rewritten in place).
    shown_notes = {t["id"]: t for t in ptexts if t["status"] in shown}
    for link in peoples["links"]:
        t = shown_notes.get(link["id"])
        if t:
            link.update({k: t[k] for k in ("note", "sentences", "sources", "citations", "status")})
        else:
            for k in ("sentences", "citations", "status"):
                link.pop(k, None)
            link.update({"note": "[placeholder]", "sources": []})
    peoples["preview"] = preview
    PEOPLES_OUT.write_text(json.dumps(peoples, ensure_ascii=False, indent=1) + "\n")
    TOUR_OUT.write_text(json.dumps({"preview": preview, "tours": out_tours}, ensure_ascii=False, indent=1) + "\n")
    # Areas without a published text keep the config's [placeholder] fields.
    for t in dtexts:
        if t["status"] in shown:
            areas[t["id"]].update({k: t[k] for k in ("claimants", "note", "sentences", "sources", "citations", "status")})
    DISPUTE_OUT.write_text(json.dumps({"preview": preview, "disputes": list(areas.values())}, ensure_ascii=False, indent=1) + "\n")
    OUT.write_text(json.dumps({"preview": preview, "events": published}, ensure_ascii=False, indent=1) + "\n")
    COUNTRY_OUT.write_text(json.dumps({"preview": preview, "countries": out_texts}, ensure_ascii=False, indent=1) + "\n")
    counts = {s: sum(e["status"] == s for e in events) for s in sorted(STATUSES)}
    ccounts = {s: sum(t["status"] == s for t in texts) for s in sorted(STATUSES)}
    dcounts = {s: sum(t["status"] == s for t in dtexts) for s in sorted(STATUSES)}
    tcounts = {s: sum(t["status"] == s for t in tours) for s in sorted(STATUSES)}
    pcounts = {s: sum(t["status"] == s for t in ptexts) for s in sorted(STATUSES)}
    print(f"ok: {len(published)} events, {len(out_texts)} country texts written{' (PREVIEW: do not commit)' if preview else ''}; "
          f"event files: {counts}; country files: {ccounts}; dispute files: {dcounts}; tour files: {tcounts}; people files: {pcounts}")


if __name__ == "__main__":
    main(preview="--preview" in sys.argv)
