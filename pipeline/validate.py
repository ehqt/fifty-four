"""Build gate. Exits non-zero if any rule is broken.

Run: npm run validate   (python3 -I pipeline/validate.py)
Standard library only, so CI can run it without the geo stack.

Rules:
1. Registry: every source has an id (unique), a licence and a valid
   redistribute flag.
2. Published data: every file in web/public/data is listed in manifest.json,
   and every source it derives from is redistribute == "yes".
3. Claims: every claim field (dispute claimants/notes, peoples border
   notes, independence text, snapshot figures) is either a [placeholder] or cites at least one
   source id that exists in the registry.
4. Events: events.json holds approved events only (never a preview build),
   and every sentence cites a registry source or a content/citations.json id.
5. Country texts: countries.json likewise holds approved texts only, each
   summary sentence is cited, and every key event is a published event.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "pipeline" / "sources.json"
DATA = ROOT / "web" / "public" / "data"
CITATIONS = ROOT / "content" / "citations.json"

REDISTRIBUTE = {"yes", "no", "pending"}
PLACEHOLDER = "[placeholder"
# file name -> (list key, claim fields) for published claim files
CLAIM_FILES = {
    "disputes.json": ("disputes", ("claimants", "note")),
    "peoples.json": ("links", ("note",)),  # how the border came to cut through a people
    "independence.json": ("countries", ("text",)),  # Factbook independence text per country
    "snapshot.json": ("facts", ("value",)),
    "connections.json": ("countries", ("languages",)),  # Factbook blocs, shared waters, languages  # one record per snapshot figure (capital, WDI indicators)
}


def is_placeholder(value) -> bool:
    return isinstance(value, str) and PLACEHOLDER in value


def check_registry(registry: dict) -> list:
    errors, seen = [], set()
    for s in registry.get("sources", []):
        sid = s.get("id")
        if not sid:
            errors.append(f"registry: source without id: {s.get('title')}")
            continue
        if sid in seen:
            errors.append(f"registry: duplicate id {sid}")
        seen.add(sid)
        if not s.get("license"):
            errors.append(f"registry: {sid} has no license")
        if s.get("redistribute") not in REDISTRIBUTE:
            errors.append(f"registry: {sid} redistribute must be one of {sorted(REDISTRIBUTE)}")
    return errors


def check_published(manifest: dict, files: list, sources: dict) -> list:
    errors = []
    for name in files:
        if name not in ("manifest.json", "events.json", "countries.json", "tours.json") and name not in manifest and name not in CLAIM_FILES:
            errors.append(f"data/{name}: not listed in manifest.json")
    for name, entry in manifest.items():
        if name not in files:
            errors.append(f"manifest: {name} listed but missing")
        if not entry.get("sources"):
            errors.append(f"manifest: {name} has no sources")
        for sid in entry.get("sources", []):
            if sid not in sources:
                errors.append(f"manifest: {name} cites unknown source {sid}")
            elif sources[sid]["redistribute"] != "yes":
                errors.append(f"manifest: {name} derives from {sid} (redistribute={sources[sid]['redistribute']})")
    return errors


def check_claims(label: str, records: list, fields: tuple, sources) -> list:
    """`sources` is every known id: registry sources plus content/citations.json."""
    errors = []
    for r in records:
        rid = r.get("id") or r.get("iso3", "?")
        cited = r.get("sources", [])
        for sid in cited:
            if sid not in sources:
                errors.append(f"{label}/{rid}: unknown source id {sid}")
        has_text = any(r.get(f) not in (None, "", []) and not is_placeholder(r.get(f)) for f in fields)
        if "status" in r and has_text and r["status"] != "approved":
            errors.append(f"{label}/{rid}: status {r['status']!r}, only approved text may be published")
        for f in fields:
            value = r.get(f)
            if value in (None, "", []):
                errors.append(f"{label}/{rid}: {f} is empty (use [placeholder])")
            elif not is_placeholder(value) and not cited:
                errors.append(f"{label}/{rid}: {f} has text but no source id")
    return errors


def check_events(doc: dict, known: set) -> list:
    """Published events: approved only, never a preview build, every sentence cited."""
    errors = []
    if doc.get("preview"):
        errors.append("events.json is a preview build (drafts included): run npm run events")
    for e in doc.get("events", []):
        eid = e.get("id", "?")
        if e.get("status") != "approved":
            errors.append(f"events.json/{eid}: status {e.get('status')!r}, only approved events may be published")
        if not str(e.get("title", "")).strip():
            errors.append(f"events.json/{eid}: title is empty")
        if not e.get("sentences"):
            errors.append(f"events.json/{eid}: no sentences")
        for sent in e.get("sentences", []):
            if not sent.get("sources"):
                errors.append(f"events.json/{eid}: sentence has no source id: {sent.get('text', '')[:60]!r}")
            for sid in sent.get("sources", []):
                if sid not in known:
                    errors.append(f"events.json/{eid}: unknown source id {sid}")
    return errors


def check_country_texts(doc: dict, known: set, published_events: set) -> list:
    errors = []
    if doc.get("preview"):
        errors.append("countries.json is a preview build (drafts included): run npm run events")
    for t in doc.get("countries", []):
        cid = t.get("iso3", "?")
        if t.get("status") != "approved":
            errors.append(f"countries.json/{cid}: status {t.get('status')!r}, only approved texts may be published")
        if not t.get("summary"):
            errors.append(f"countries.json/{cid}: no summary")
        for sent in t.get("summary", []):
            if not sent.get("sources"):
                errors.append(f"countries.json/{cid}: sentence has no source id: {sent.get('text', '')[:60]!r}")
            for sid in sent.get("sources", []):
                if sid not in known:
                    errors.append(f"countries.json/{cid}: unknown source id {sid}")
        for k in t.get("key_events", []):
            if k not in published_events:
                errors.append(f"countries.json/{cid}: key event {k} is not in events.json")
    return errors


def check_tours(doc: dict, known: set, published_events: set) -> list:
    errors = []
    if doc.get("preview"):
        errors.append("tours.json is a preview build (drafts included): run npm run events")
    for t in doc.get("tours", []):
        tid = t.get("slug", "?")
        if t.get("status") != "approved":
            errors.append(f"tours.json/{tid}: status {t.get('status')!r}, only approved tours may be published")
        for n, st in enumerate(t.get("steps", []), start=1):
            if not st.get("caption"):
                errors.append(f"tours.json/{tid} step {n}: no caption")
            for sent in st.get("caption", []):
                if not sent.get("sources"):
                    errors.append(f"tours.json/{tid} step {n}: caption sentence has no source id")
                for sid in sent.get("sources", []):
                    if sid not in known:
                        errors.append(f"tours.json/{tid} step {n}: unknown source id {sid}")
            sel = str(st.get("sel") or "")
            if sel.startswith("event:") and sel[6:] not in published_events:
                errors.append(f"tours.json/{tid} step {n}: event {sel[6:]} is not in events.json")
    return errors


def main() -> int:
    registry = json.loads(REGISTRY.read_text())
    sources = {s["id"]: s for s in registry.get("sources", []) if s.get("id")}
    errors = check_registry(registry)

    manifest_path = DATA / "manifest.json"
    if not manifest_path.exists():
        errors.append("web/public/data/manifest.json missing: run npm run data")
    else:
        files = sorted(p.name for p in DATA.iterdir() if p.is_file())
        errors += check_published(json.loads(manifest_path.read_text()), files, sources)
        events_path = DATA / "events.json"
        cited = {c["id"] for c in json.loads(CITATIONS.read_text())["citations"]} if CITATIONS.exists() else set()
        published = set()
        if events_path.exists():
            events_doc = json.loads(events_path.read_text())
            published = {e.get("id") for e in events_doc.get("events", [])}
            errors += check_events(events_doc, set(sources) | cited)
        tours_path = DATA / "tours.json"
        if tours_path.exists():
            errors += check_tours(json.loads(tours_path.read_text()), set(sources) | cited, published)
        texts_path = DATA / "countries.json"
        if texts_path.exists():
            errors += check_country_texts(json.loads(texts_path.read_text()), set(sources) | cited, published)
        for name, (key, fields) in CLAIM_FILES.items():
            path = DATA / name
            if path.exists():
                doc = json.loads(path.read_text())
                if doc.get("preview"):
                    errors.append(f"{name} is a preview build (drafts included): run npm run events")
                errors += check_claims(name, doc[key], fields, set(sources) | cited)

    for e in errors:
        print(f"FAIL {e}")
    print(f"validate: {len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
