"""Download raw sources listed in sources.json.

Usage: python3 -I pipeline/fetch.py <source-id> [<source-id> ...]

Each download lands in raw/<source-id>/<name>/ (a fresh, empty folder) and its
sha256 + access date are written to pipeline/sources.lock.json. Archives are
extracted with path checks; nothing inside them is ever executed.
Standard library only, so it runs before the uv environment exists.
"""

import datetime
import hashlib
import json
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "pipeline" / "sources.json"
LOCK = ROOT / "pipeline" / "sources.lock.json"
RAW = ROOT / "raw"


def safe_extract(zip_path: Path, dest: Path) -> None:
    with zipfile.ZipFile(zip_path) as zf:
        for member in zf.infolist():
            target = (dest / member.filename).resolve()
            if not str(target).startswith(str(dest.resolve()) + "/") and target != dest.resolve():
                raise RuntimeError(f"unsafe path in archive: {member.filename}")
        zf.extractall(dest)


def download(url: str, path: Path) -> Path:
    req = urllib.request.Request(url, headers={"User-Agent": "fifty-four-pipeline/0.1"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(path, "wb") as out:
        shutil.copyfileobj(resp, out)
    return path


def fetch(source: dict, lock: dict) -> None:
    if source["redistribute"] == "pending" and not source["downloads"]:
        print(f"skip {source['id']}: license pending, nothing to download")
        return
    for dl in source["downloads"]:
        dest = RAW / source["id"] / dl["name"]
        if dest.exists():
            shutil.rmtree(dest)
        dest.mkdir(parents=True)
        if "files" in dl:
            # Several files under one base URL; the lock digest covers each file's digest.
            parts = []
            for name in dl["files"]:
                path = download(dl["url"] + name, dest / name)
                parts.append(f"{name} {hashlib.sha256(path.read_bytes()).hexdigest()}")
            digest = hashlib.sha256("\n".join(parts).encode()).hexdigest()
            size = sum((dest / n).stat().st_size for n in dl["files"])
        else:
            archive = download(dl["url"], dest / dl.get("filename", Path(dl["url"]).name))
            digest = hashlib.sha256(archive.read_bytes()).hexdigest()
            size = archive.stat().st_size
            if archive.suffix == ".zip":
                safe_extract(archive, dest)
        lock[f"{source['id']}/{dl['name']}"] = {
            "url": dl["url"],
            "sha256": digest,
            "bytes": size,
            "accessed": datetime.date.today().isoformat(),
        }
        print(f"ok {source['id']}/{dl['name']} {digest[:12]}")


def main(ids: list) -> None:
    registry = {s["id"]: s for s in json.loads(REGISTRY.read_text())["sources"]}
    lock = json.loads(LOCK.read_text()) if LOCK.exists() else {}
    for sid in ids:
        if sid not in registry:
            sys.exit(f"unknown source id: {sid}")
        if registry[sid]["redistribute"] != "yes":
            print(f"note: {sid} is redistribute={registry[sid]['redistribute']}: local use only, the build must not publish it")
        fetch(registry[sid], lock)
    LOCK.write_text(json.dumps(lock, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    main(sys.argv[1:])
