import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import build_snapshot  # noqa: E402


class MedianAgeTests(unittest.TestCase):
    def _with(self, doc: dict):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder = Path(tmp.name) / "cia-factbook-2026" / "africa"
        folder.mkdir(parents=True)
        (folder / "xx.json").write_text(json.dumps(doc))
        old = build_snapshot.RAW
        build_snapshot.RAW = Path(tmp.name)
        self.addCleanup(setattr, build_snapshot, "RAW", old)

    def test_parses_estimate(self):
        self._with({"People and Society": {"Median age": {"total": {"text": "21.5 years (2025 est.)"}}}})
        self.assertEqual(build_snapshot.median_age("xx"), (21.5, 2025))

    def test_missing_is_none(self):
        self._with({"People and Society": {}})
        self.assertEqual(build_snapshot.median_age("xx"), (None, None))

    def test_capital_drops_note(self):
        self._with({"Government": {"Capital": {"name": {"text": "Town A (seat); note - an aside"}}}})
        self.assertEqual(build_snapshot.capital("xx"), "Town A (seat)")


if __name__ == "__main__":
    unittest.main()
